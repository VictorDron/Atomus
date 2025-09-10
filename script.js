// ======= Cena, câmera, render =======
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth/window.innerHeight, 0.1, 2000);
camera.position.z = 12;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// ======= Luzes =======
const ambient = new THREE.AmbientLight(0xffffff, 0.3);
scene.add(ambient);

const pointLight = new THREE.PointLight(0xffffff, 2, 200);
pointLight.position.set(0, 0, 10);
scene.add(pointLight);

// ======= Núcleo brilhante =======
const nucleusGeometry = new THREE.SphereGeometry(1, 64, 64);
const nucleusMaterial = new THREE.MeshPhongMaterial({
  color: 0x44ccff,
  emissive: 0x2299ff,
  shininess: 200,
  transparent: true,
  opacity: 0.9
});
const nucleus = new THREE.Mesh(nucleusGeometry, nucleusMaterial);
scene.add(nucleus);

// Aura do núcleo (glow)
const auraGeometry = new THREE.SphereGeometry(1.5, 64, 64);
const auraMaterial = new THREE.MeshBasicMaterial({
  color: 0x44ccff,
  transparent: true,
  opacity: 0.3,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const aura = new THREE.Mesh(auraGeometry, auraMaterial);
scene.add(aura);

// ======= Partículas (sprites + camadas) =======
const loader = new THREE.TextureLoader();
const texCircle = loader.load('https://threejs.org/examples/textures/sprites/circle.png');
const texSpark  = loader.load('https://threejs.org/examples/textures/sprites/spark1.png');

function createParticleLayer({ count, radius, size, texture, color, opacity = 0.75, twist = 0.002 }) {
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  const baseR = radius;

  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const r = baseR * (0.65 + Math.random() * 0.35);
    positions[i*3]     = r * Math.sin(phi) * Math.cos(theta);
    positions[i*3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i*3 + 2] = r * Math.cos(phi);

    phases[i] = Math.random() * Math.PI * 2;
    speeds[i] = 0.5 + Math.random() * 1.5;
  }

  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  geom.setAttribute('speed', new THREE.BufferAttribute(speeds, 1));

  const mat = new THREE.PointsMaterial({
    map: texture,
    color,
    size,
    transparent: true,
    opacity,
    depthWrite: false,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending
  });

  const points = new THREE.Points(geom, mat);
  points.userData = { twist, baseR };
  scene.add(points);
  return points;
}

const particlesFar  = createParticleLayer({ count: 1200, radius: 28, size: 0.45, texture: texCircle, color: 0x8ecbff, opacity: 0.35, twist: 0.0006 });
const particlesMid  = createParticleLayer({ count: 1600, radius: 18, size: 0.55, texture: texSpark,  color: 0xaad4ff, opacity: 0.55, twist: 0.0010 });
const particlesNear = createParticleLayer({ count: 1000, radius: 11, size: 0.75, texture: texSpark,  color: 0xffffff, opacity: 0.85, twist: 0.0016 });
const particleLayers = [particlesFar, particlesMid, particlesNear];

// ======= Elétrons + trilhas =======
const electrons = [];
const trails = [];
const electronCount = 6;

for (let i = 0; i < electronCount; i++) {
  const electronGeometry = new THREE.SphereGeometry(0.15, 16, 16);
  const electronMaterial = new THREE.MeshBasicMaterial({ color: 0xff44aa });
  const electron = new THREE.Mesh(electronGeometry, electronMaterial);
  scene.add(electron);

  const trailGeometry = new THREE.TorusGeometry(2.5 + i*0.3, 0.02, 16, 200);
  const trailMaterial = new THREE.MeshBasicMaterial({
    color: 0xff44aa,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const trail = new THREE.Mesh(trailGeometry, trailMaterial);
  trail.rotation.x = Math.random() * Math.PI;
  trail.rotation.y = Math.random() * Math.PI;
  scene.add(trail);

  electrons.push({
    mesh: electron,
    radius: 2.5 + i * 0.3,
    speed: 0.01 + Math.random() * 0.02,
    angle: Math.random() * Math.PI * 2,
    axis: new THREE.Vector3(Math.random(), Math.random(), Math.random()).normalize()
  });
  trails.push(trail);
}

// ======= Filamentos de energia (linhas dinâmicas) =======
function createEnergyFilament(pointsCount, radius, colorHex, thickness=1.5) {
  const positions = new Float32Array(pointsCount * 3);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    linewidth: thickness,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const line = new THREE.Line(geom, mat);
  line.userData = { radius, seed: Math.random() * 1000 };
  scene.add(line);
  return line;
}

const filaments = [
  createEnergyFilament(400, 2.2, 0x66e0ff),
  createEnergyFilament(400, 2.8, 0xff66cc),
  createEnergyFilament(400, 3.4, 0xaaffcc)
];

function updateFilament(line, t, tiltX, tiltY, wobble=0.25) {
  const pos = line.geometry.attributes.position.array;
  const N = pos.length / 3;
  const R = line.userData.radius;
  const seed = line.userData.seed;

  for (let i = 0; i < N; i++) {
    const a = (i / (N - 1)) * Math.PI * 2;
    const rr = R * (1 + wobble * 0.15 * Math.sin(a * 3 + t * 2 + seed));
    let x = rr * Math.cos(a);
    let y = rr * Math.sin(a);
    let z = Math.sin(a * 2 + t * 1.5 + seed) * (R * 0.35);

    // tilt
    const rx = tiltX, ry = tiltY;
    let y1 = y * Math.cos(rx) - z * Math.sin(rx);
    let z1 = y * Math.sin(rx) + z * Math.cos(rx);
    let x2 = x * Math.cos(ry) + z1 * Math.sin(ry);
    let z2 = -x * Math.sin(ry) + z1 * Math.cos(ry);

    pos[i*3]     = x2;
    pos[i*3 + 1] = y1;
    pos[i*3 + 2] = z2;
  }
  line.geometry.attributes.position.needsUpdate = true;
}

// ======= Interação com mouse =======
const mouse = new THREE.Vector2(0, 0);
window.addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
});

// ======= Pós-processamento =======
const composer = new THREE.EffectComposer(renderer);
const renderPass = new THREE.RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new THREE.UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.25, 0.85, 0.2
);
composer.addPass(bloomPass);

const afterimagePass = new THREE.AfterimagePass(0.92);
composer.addPass(afterimagePass);

const filmPass = new THREE.FilmPass(0.12, 0.025, 648, false);
composer.addPass(filmPass);

// ======= Animação =======
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Núcleo e aura
  const parallax = 1 + mouse.x * 0.03;
  nucleus.scale.setScalar(parallax * (1 + Math.sin(t * 3) * 0.05));
  aura.scale.setScalar(1.5 + Math.sin(t * 2) * 0.1);
  aura.material.color.setHSL((t * 0.12) % 1, 1, 0.55);

  // Partículas
  [particlesFar, particlesMid, particlesNear].forEach((layer, idx) => {
    const geom = layer.geometry;
    const pos = geom.attributes.position.array;
    const phase = geom.attributes.phase.array;
    const speed = geom.attributes.speed.array;
    const twist = layer.userData.twist;
    const baseR = layer.userData.baseR;

    layer.rotation.y += (idx + 1) * 0.00035;
    layer.rotation.x += (idx + 1) * 0.00020;

    for (let i = 0; i < pos.length; i += 3) {
      const px = pos[i], py = pos[i+1], pz = pos[i+2];
      const r = Math.sqrt(px*px + py*py + pz*pz) || 1.0;
      const nx = px / r, ny = py / r, nz = pz / r;

      const amp = 0.12 + 0.06 * Math.sin(t * (0.8 + speed[i/3]) + phase[i/3]);
      const targetR = baseR + amp;

      const tw = twist * t;
      const tx = px * Math.cos(tw) - pz * Math.sin(tw);
      const tz = px * Math.sin(tw) + pz * Math.cos(tw);

      pos[i]   = nx * targetR + (tx - px) * 0.02;
      pos[i+1] = ny * targetR;
      pos[i+2] = nz * targetR + (tz - pz) * 0.02;
    }
    geom.attributes.position.needsUpdate = true;

    const h = (0.55 + 0.05 * Math.sin(t * 0.15 + idx)) % 1;
    layer.material.color.setHSL(h, 0.8, 0.6 + idx*0.05);
  });

  // Elétrons + trilhas
  electrons.forEach((e, i) => {
    e.angle += e.speed;
    const orbit = new THREE.Vector3(
      Math.cos(e.angle) * e.radius,
      Math.sin(e.angle) * e.radius,
      0
    );
    orbit.applyAxisAngle(e.axis, e.angle * 0.5);
    e.mesh.position.copy(orbit);
    trails[i].rotation.z += e.speed * 0.5;
  });

  // Filamentos
  const tiltX = 0.5 + Math.sin(t * 0.8) * 0.4;
  const tiltY = 0.2 + Math.cos(t * 0.6) * 0.3;
  filaments.forEach((f, k) => {
    updateFilament(f, t + k * 0.75, tiltX + k*0.1, tiltY - k*0.1, 0.22 + k*0.03);
    const hue = (0.58 + 0.08 * Math.sin(t * 0.2 + k)) % 1;
    f.material.color.setHSL(hue, 1, 0.6);
    f.material.opacity = 0.65 + 0.2 * Math.sin(t * 0.9 + k);
  });

  controls.update();
  composer.render();
}
animate();

// Resize
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);
});
