import * as THREE from 'three';
import { EARTH_APPROACH, LIMITS, PLANETS } from './config.js';

const EARTH_BUMP_SCALE = 0.12;

export const TEXTURE_FILES = [
  'sun.jpg',
  'mercury.jpg',
  'venus.jpg',
  'earth.jpg',
  'mars.jpg',
  'jupiter.jpg',
  'saturn.jpg',
  'saturn-ring.png',
  'uranus.jpg',
  'neptune.jpg',
];

export async function loadPlanetTextures({
  onProgress = () => {},
  timeoutMs = LIMITS.loadingTimeoutMs,
} = {}) {
  const loader = new THREE.TextureLoader();
  const textures = new Map();
  let settled = 0;
  let timedOut = false;

  const all = Promise.all(
    TEXTURE_FILES.map(async (file) => {
      try {
        const texture = await loader.loadAsync(
          new URL(`../assets/textures/${file}`, import.meta.url).href,
        );
        if (timedOut) {
          texture.dispose?.();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        textures.set(file, texture);
      } catch {
        // Tekstur yang gagal dimuat memakai material fallback berwarna.
      }
      if (timedOut) return;
      settled += 1;
      try {
        onProgress(settled / TEXTURE_FILES.length);
      } catch {
        // Kegagalan callback progres tidak boleh membatalkan pemuatan.
      }
    }),
  );

  let timerId;
  const timeout = new Promise((resolve) => {
    timerId = setTimeout(resolve, timeoutMs);
  });

  await Promise.race([all, timeout]);
  clearTimeout(timerId);
  // Tandai timeout setelah race: hasil yang tiba terlambat dibuang dan dibuang sumber dayanya.
  if (settled < TEXTURE_FILES.length) timedOut = true;
  return textures;
}

const ATMOSPHERE_VERTEX = `
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const ATMOSPHERE_FRAGMENT = `
uniform vec3 uColor;
uniform float uIntensity;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float rim = 1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0);
  float fresnel = pow(rim, 3.0);
  gl_FragColor = vec4(uColor * fresnel * uIntensity, 1.0);
}
`;

function createAtmosphere(planet) {
  const { color, intensity } = planet.atmosphere;
  const geometry = new THREE.SphereGeometry(planet.radius * 1.035, 48, 32);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
    },
    vertexShader: ATMOSPHERE_VERTEX,
    fragmentShader: ATMOSPHERE_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  return new THREE.Mesh(geometry, material);
}

function createRing(planet, texture) {
  const { innerRadius, outerRadius } = planet.ring;
  const geometry = new THREE.RingGeometry(innerRadius, outerRadius, 128, 1);
  const positions = geometry.attributes.position;
  const uvs = geometry.attributes.uv;
  for (let i = 0; i < positions.count; i += 1) {
    const radius = Math.hypot(positions.getX(i), positions.getY(i));
    const u = (radius - innerRadius) / (outerRadius - innerRadius);
    uvs.setXY(i, u, 0.5);
  }
  uvs.needsUpdate = true;

  const material = new THREE.MeshBasicMaterial({
    map: texture ?? null,
    color: texture ? 0xffffff : 0xd9c9a3,
    transparent: true,
    alphaTest: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(geometry, material);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

export function createPlanets(scene, textures = new Map()) {
  const group = new THREE.Group();
  const planets = new Map();
  let earthPlanet = null;
  let earthEntry = null;

  PLANETS.forEach((planet, index) => {
    const position = new THREE.Vector3(planet.position.x, planet.position.y, planet.position.z);
    const holder = new THREE.Group();
    holder.position.copy(position);
    group.add(holder);

    const spinGroup = new THREE.Group();
    if (planet.ring) spinGroup.rotation.z = 0.42;
    holder.add(spinGroup);

    const large = planet.radius >= 150;
    const texture = textures.get(planet.texture) ?? null;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(
        planet.radius,
        large ? 48 : 32,
        large ? 32 : 24,
      ),
      new THREE.MeshStandardMaterial({
        map: texture,
        color: texture ? 0xffffff : planet.color,
        roughness: 0.95,
        metalness: 0,
      }),
    );
    mesh.rotation.y = index * 0.65 + 0.3;
    spinGroup.add(mesh);

    if (planet.atmosphere) {
      spinGroup.add(createAtmosphere(planet));
    }

    if (planet.ring) {
      spinGroup.add(createRing(planet, textures.get(planet.ring.texture) ?? null));
    }

    const entry = {
      id: planet.id,
      position,
      radius: planet.radius,
      holder,
      mesh,
    };
    planets.set(planet.id, entry);

    if (planet.id === 'earth') {
      entry.spinGroup = spinGroup;
      entry.baseTexture = texture;
      entry.cloudsMesh = null;
      earthPlanet = planet;
      earthEntry = entry;
    }
  });

  scene.add(group);

  let earthDetailPromise = null;

  const loadEarthDetail = ({ timeoutMs = EARTH_APPROACH.detailTimeoutMs } = {}) => {
    if (earthDetailPromise) return earthDetailPromise;

    document.documentElement.dataset.earthDetail = 'loading';

    earthDetailPromise = (async () => {
      let settled = false;
      const loaded = {};

      const loader = new THREE.TextureLoader();
      const files = {
        day: 'earth_day_4k.jpg',
        topo: 'earth_topo_2k.jpg',
        clouds: 'earth_clouds_2k.jpg',
      };

      const disposeLoaded = () => {
        Object.values(loaded).forEach((texture) => texture?.dispose?.());
      };

      const pending = Object.entries(files).map(([key, file]) =>
        loader
          .loadAsync(new URL(`../assets/textures/${file}`, import.meta.url).href)
          .then((texture) => {
            if (settled) {
              texture.dispose?.();
              return null;
            }
            loaded[key] = texture;
            return texture;
          }),
      );

      let timerId;
      const timeout = new Promise((resolve) => {
        timerId = setTimeout(resolve, timeoutMs);
      });

      let outcome = 'fallback';
      try {
        const all = Promise.all(pending);
        const winner = await Promise.race([
          all.then(() => 'ready'),
          timeout.then(() => 'timeout'),
        ]);
        outcome = winner === 'ready' ? 'ready' : 'fallback';
      } catch {
        outcome = 'fallback';
      }
      clearTimeout(timerId);

      if (outcome !== 'ready' || !earthEntry) {
        settled = true;
        disposeLoaded();
        document.documentElement.dataset.earthDetail = 'fallback';
        return 'fallback';
      }

      settled = true;
      const { day, topo, clouds } = loaded;

      day.colorSpace = THREE.SRGBColorSpace;
      day.wrapS = THREE.RepeatWrapping;
      topo.wrapS = THREE.RepeatWrapping;

      const material = earthEntry.mesh.material;
      material.map = day;
      material.bumpMap = topo;
      material.bumpScale = EARTH_BUMP_SCALE;
      material.needsUpdate = true;

      earthEntry.baseTexture?.dispose?.();
      earthEntry.baseTexture = null;

      const cloudsMesh = new THREE.Mesh(
        new THREE.SphereGeometry(earthPlanet.radius * 1.012, 48, 32),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          alphaMap: clouds,
          transparent: true,
          depthWrite: false,
          roughness: 1,
          metalness: 0,
        }),
      );
      cloudsMesh.rotation.y = earthEntry.mesh.rotation.y;
      earthEntry.spinGroup.add(cloudsMesh);
      earthEntry.cloudsMesh = cloudsMesh;

      document.documentElement.dataset.earthDetail = 'ready';
      return 'ready';
    })();

    return earthDetailPromise;
  };

  const cameraForward = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const toPlanet = new THREE.Vector3();

  const update = (dt) => {
    for (const planet of PLANETS) {
      const entry = planets.get(planet.id);
      entry.mesh.rotation.y += ((Math.PI * 2) / planet.spinSeconds) * dt;
      if (entry.cloudsMesh) {
        entry.cloudsMesh.rotation.y += ((Math.PI * 2) / (planet.spinSeconds * 0.82)) * dt;
      }
    }
  };

  const projectPlanet = (id, camera, width, height) => {
    const entry = planets.get(id);
    if (!entry) return { x: 0, y: 0, visible: false };

    camera.getWorldDirection(cameraForward);
    toPlanet.copy(entry.position).sub(camera.position);
    const inFront = toPlanet.dot(cameraForward) > 0;

    projected.copy(entry.position).project(camera);
    const x = (projected.x * 0.5 + 0.5) * width;
    const y = (-projected.y * 0.5 + 0.5) * height;
    const inBounds = x >= 0 && x <= width && y >= 0 && y <= height;

    return { x, y, visible: inFront && inBounds };
  };

  return { group, planets, update, projectPlanet, loadEarthDetail };
}
