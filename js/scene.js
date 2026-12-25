import * as THREE from 'three';
import { SUN, SURFACE, WORLD } from './config.js';

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createRadialTexture(size, stops) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createBackground() {
  const group = new THREE.Group();
  const rng = createRng(20261224);
  const palette = [
    [1, 1, 1],
    [0.78, 0.86, 1],
    [1, 0.93, 0.82],
  ];

  const makeStars = (count, size) => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const radius = 30000 + rng() * 20000;
      positions[i * 3] = Math.cos(theta) * s * radius;
      positions[i * 3 + 1] = u * radius;
      positions[i * 3 + 2] = Math.sin(theta) * s * radius;
      const roll = rng();
      const color = roll < 0.7 ? palette[0] : roll < 0.88 ? palette[1] : palette[2];
      const brightness = 0.65 + rng() * 0.35;
      colors[i * 3] = color[0] * brightness;
      colors[i * 3 + 1] = color[1] * brightness;
      colors[i * 3 + 2] = color[2] * brightness;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    return new THREE.Points(geometry, material);
  };

  group.add(makeStars(3200, 1.6));
  group.add(makeStars(1800, 2.8));

  const nebulaTexture = createRadialTexture(256, [
    [0, 'rgba(255,255,255,0.9)'],
    [0.35, 'rgba(255,255,255,0.38)'],
    [0.7, 'rgba(255,255,255,0.08)'],
    [1, 'rgba(255,255,255,0)'],
  ]);

  const nebulae = [
    { color: 0x2f6f8f, opacity: 0.14, radius: 44000, dir: [-0.7, 0.35, -0.62], scale: 32000 },
    { color: 0x2a8f86, opacity: 0.1, radius: 47000, dir: [0.62, -0.3, -0.72], scale: 28000 },
    { color: 0x9a6430, opacity: 0.08, radius: 52000, dir: [0.25, 0.8, 0.55], scale: 24000 },
  ];

  for (const nebula of nebulae) {
    const dir = new THREE.Vector3(...nebula.dir).normalize().multiplyScalar(nebula.radius);
    const material = new THREE.SpriteMaterial({
      map: nebulaTexture,
      color: nebula.color,
      opacity: nebula.opacity,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.copy(dir);
    sprite.scale.setScalar(nebula.scale);
    sprite.renderOrder = -1;
    group.add(sprite);
  }

  return group;
}

function createSun(textures) {
  const texture = textures.get(SUN.texture) ?? null;
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(SUN.radius, 64, 48),
    new THREE.MeshBasicMaterial({
      map: texture,
      color: texture ? 0xffffff : SUN.color,
      toneMapped: false,
    }),
  );
  sun.position.set(SUN.position.x, SUN.position.y, SUN.position.z);

  const glowTexture = createRadialTexture(256, [
    [0, 'rgba(255,244,214,1)'],
    [0.22, 'rgba(255,214,140,0.72)'],
    [0.5, 'rgba(255,178,92,0.24)'],
    [0.8, 'rgba(255,150,70,0.05)'],
    [1, 'rgba(255,140,60,0)'],
  ]);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffd48a,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  glow.scale.setScalar(SUN.radius * 2 * 3.2);
  sun.add(glow);

  return sun;
}

export function createScene(canvas, textures = new Map()) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050a);
  scene.fog = null;

  const orbit = new THREE.Group();
  scene.add(orbit);

  const camera = new THREE.PerspectiveCamera(
    WORLD.fov,
    1,
    WORLD.cameraNear,
    WORLD.cameraFar,
  );

  const ambient = new THREE.AmbientLight(0x7086aa, 0.55);
  orbit.add(ambient);

  const light = new THREE.DirectionalLight(0xfff0d8, 3.4);
  orbit.add(light);
  orbit.add(light.target);

  const sun = createSun(textures);
  orbit.add(sun);

  const background = createBackground();
  orbit.add(background);

  const setEnvironment = (environment) => {
    if (environment === 'surface') {
      orbit.visible = false;
      scene.background = new THREE.Color(SURFACE.skyHorizon);
      scene.fog = new THREE.Fog(SURFACE.skyHorizon, SURFACE.fogNear, SURFACE.fogFar);
    } else {
      orbit.visible = true;
      scene.background = new THREE.Color(0x03050a);
      scene.fog = null;
    }
  };

  let width = 0;
  let height = 0;

  const resize = () => {
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    if (nextWidth === 0 || nextHeight === 0) return;
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  window.addEventListener('resize', resize);

  const sunPosition = new THREE.Vector3(SUN.position.x, SUN.position.y, SUN.position.z);
  const camMinusSun = new THREE.Vector3();

  const render = () => {
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize();
    if (orbit.visible) {
      background.position.copy(camera.position);
      camMinusSun.copy(camera.position).sub(sunPosition).normalize();
      light.position.copy(camera.position).addScaledVector(camMinusSun, 1000);
      light.target.position.copy(camera.position);
      light.target.updateMatrixWorld();
    }
    renderer.render(scene, camera);
  };

  const dispose = () => {
    window.removeEventListener('resize', resize);
    renderer.dispose();
  };

  return { renderer, scene, camera, sun, resize, render, dispose, setEnvironment };
}
