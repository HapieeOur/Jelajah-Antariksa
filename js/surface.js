import * as THREE from 'three';
import { SURFACE } from './config.js';
import { createTerrain } from './terrain.js';

const SKY_RADIUS = 7000;
const SEA_SIZE = 16000;
const CLOUD_PLANE_SIZE = 8000;
const CLOUD_TEXTURE_SIZE = 256;
const CLOUD_SPRITE_TEXTURE_SIZE = 128;
const CLOUD_SPRITE_COUNT = 10;
const CLOUD_DRIFT = 0.004;
const CLOUD_SPRITE_SPEED = 6;
const CLOUD_WRAP_X = 1800;
const CLOUD_PLANE_SEED = 20261226;
const CLOUD_SPRITE_SEED = 20261227;

function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function alphaWhite(alpha) {
  return `rgba(255,255,255,${alpha.toFixed(3)})`;
}

function createCloudPlaneTexture() {
  const size = CLOUD_TEXTURE_SIZE;
  const rng = createRng(CLOUD_PLANE_SEED);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const blobCount = 42;
  for (let i = 0; i < blobCount; i += 1) {
    const cx = rng() * size;
    const cy = rng() * size;
    const radius = size * (0.08 + rng() * 0.16);
    const strength = 0.22 + rng() * 0.34;
    for (let oy = -1; oy <= 1; oy += 1) {
      for (let ox = -1; ox <= 1; ox += 1) {
        const x = cx + ox * size;
        const y = cy + oy * size;
        if (x + radius < 0 || x - radius > size || y + radius < 0 || y - radius > size) {
          continue;
        }
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, alphaWhite(strength));
        gradient.addColorStop(0.55, alphaWhite(strength * 0.45));
        gradient.addColorStop(1, alphaWhite(0));
        ctx.fillStyle = gradient;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

function createCloudSpriteTexture() {
  const size = CLOUD_SPRITE_TEXTURE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    [0.5, 0.52, 0.34, 0.9],
    [0.34, 0.55, 0.24, 0.7],
    [0.66, 0.54, 0.25, 0.7],
    [0.5, 0.42, 0.21, 0.55],
  ];
  for (const [cx, cy, radius, strength] of puffs) {
    const x = cx * size;
    const y = cy * size;
    const r = radius * size;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, alphaWhite(strength));
    gradient.addColorStop(0.45, alphaWhite(strength * 0.55));
    gradient.addColorStop(1, alphaWhite(0));
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSky() {
  const geometry = new THREE.SphereGeometry(SKY_RADIUS, 48, 32);
  const position = geometry.getAttribute('position');
  const count = position.count;
  const colors = new Float32Array(count * 3);
  const horizon = new THREE.Color(SURFACE.skyHorizon);
  const zenith = new THREE.Color(SURFACE.skyZenith);
  const color = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const y = position.getY(i) / SKY_RADIUS;
    const t = y < 0 ? 0 : y > 1 ? 1 : y;
    color.copy(horizon).lerp(zenith, t);
    const offset = i * 3;
    colors[offset] = color.r;
    colors[offset + 1] = color.g;
    colors[offset + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const sky = new THREE.Mesh(geometry, material);
  sky.name = 'sky';
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}

function createTerrainMesh(terrain) {
  const { size, segments } = terrain;
  const cols = segments + 1;
  const step = size / segments;
  const half = size / 2;
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const position = geometry.getAttribute('position');
  const count = position.count;
  const heights = terrain.heights;
  const tolerance = step * 0.25;
  let orderMatches = Boolean(heights) && heights.length >= count && count === cols * cols;

  if (orderMatches) {
    const checks = [
      [0, 0, 0],
      [1, 0, 1],
      [0, 1, cols],
      [segments, segments, count - 1],
    ];
    for (const [ix, iz, index] of checks) {
      const expectedX = -half + ix * step;
      const expectedZ = -half + iz * step;
      if (
        Math.abs(position.getX(index) - expectedX) > tolerance ||
        Math.abs(position.getZ(index) - expectedZ) > tolerance
      ) {
        orderMatches = false;
        break;
      }
    }
  }

  for (let i = 0; i < count; i += 1) {
    const height = orderMatches
      ? heights[i]
      : terrain.heightAt(position.getX(i), position.getZ(i));
    position.setY(i, Number.isFinite(height) ? height : 0);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const colorCount = count * 3;
  const colors = new Float32Array(colorCount);
  if (terrain.colors) {
    const limit = Math.min(terrain.colors.length, colorCount);
    for (let i = 0; i < limit; i += 1) {
      const value = terrain.colors[i];
      colors[i] = Number.isFinite(value) ? value : 0;
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'terrain';
  return mesh;
}

function createCloudSprites() {
  const rng = createRng(CLOUD_SPRITE_SEED);
  const texture = createCloudSpriteTexture();
  const sprites = [];
  for (let i = 0; i < CLOUD_SPRITE_COUNT; i += 1) {
    const size = 300 + rng() * 400;
    const opacity = 0.45 + rng() * 0.15;
    const x = (rng() * 2 - 1) * CLOUD_WRAP_X;
    const y = 420 + rng() * 300;
    const z = (rng() * 2 - 1) * CLOUD_WRAP_X;
    const material = new THREE.SpriteMaterial({
      map: texture,
      color: 0xffffff,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = `cloud-${i}`;
    sprite.position.set(x, y, z);
    sprite.scale.set(size, size, 1);
    sprites.push(sprite);
  }
  return sprites;
}

export function createSurface(scene) {
  const group = new THREE.Group();
  group.name = 'surface';
  group.visible = false;

  const terrain = createTerrain();

  const sky = createSky();
  group.add(sky);

  const seaGeometry = new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE);
  seaGeometry.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(
    seaGeometry,
    new THREE.MeshStandardMaterial({ color: 0x2c7d8a, roughness: 0.38, metalness: 0.08 }),
  );
  sea.name = 'sea';
  sea.position.y = SURFACE.seaLevel;
  group.add(sea);

  const terrainMesh = createTerrainMesh(terrain);
  group.add(terrainMesh);

  const hemisphere = new THREE.HemisphereLight(0xbfe0f5, 0x3a5b2e, 1.1);
  group.add(hemisphere);

  const sunlight = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sunlight.position.set(1500, 2400, 1200);
  group.add(sunlight);
  group.add(sunlight.target);

  const ambient = new THREE.AmbientLight(0xffffff, 0.25);
  group.add(ambient);

  const cloudTexture = createCloudPlaneTexture();
  const cloudGeometry = new THREE.PlaneGeometry(CLOUD_PLANE_SIZE, CLOUD_PLANE_SIZE);
  cloudGeometry.rotateX(-Math.PI / 2);
  const cloudLayer = new THREE.Mesh(
    cloudGeometry,
    new THREE.MeshBasicMaterial({
      map: cloudTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    }),
  );
  cloudLayer.name = 'cloud-layer';
  cloudLayer.position.y = SURFACE.cloudHeight;
  group.add(cloudLayer);

  const cloudSprites = createCloudSprites();
  for (const sprite of cloudSprites) {
    group.add(sprite);
  }

  let reducedMotion = false;
  let motionQuery = null;
  const handleMotionChange = (event) => {
    reducedMotion = Boolean(event.matches);
  };
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = Boolean(motionQuery.matches);
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', handleMotionChange);
    }
  }

  const update = (dt, camera) => {
    if (camera && camera.position) {
      sky.position.copy(camera.position);
    }
    if (reducedMotion) return;
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (step === 0) return;

    cloudTexture.offset.x += step * CLOUD_DRIFT;
    for (const sprite of cloudSprites) {
      sprite.position.x += step * CLOUD_SPRITE_SPEED;
      if (sprite.position.x > CLOUD_WRAP_X) {
        sprite.position.x -= CLOUD_WRAP_X * 2;
      } else if (sprite.position.x < -CLOUD_WRAP_X) {
        sprite.position.x += CLOUD_WRAP_X * 2;
      }
    }
  };

  scene.add(group);

  return { group, terrain, update };
}
