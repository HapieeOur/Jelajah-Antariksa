import * as THREE from 'three';
import { LIMITS, SHIPS, SURFACE, WORLD } from './config.js';
import { forwardVector } from './flight.js';

function createMaterials() {
  return {
    hull: new THREE.MeshStandardMaterial({ color: 0xe8e3d8, roughness: 0.5, metalness: 0.25 }),
    slate: new THREE.MeshStandardMaterial({ color: 0x26303d, roughness: 0.6, metalness: 0.35 }),
    accent: new THREE.MeshStandardMaterial({
      color: 0xe8b15c,
      roughness: 0.45,
      metalness: 0.3,
      emissive: 0x2a1703,
    }),
    engine: new THREE.MeshBasicMaterial({ color: 0xffc46b }),
  };
}

function addMesh(parent, geometry, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}

const HALF_PI = Math.PI / 2;

function buildExplorer(materials) {
  const group = new THREE.Group();
  addMesh(group, new THREE.CylinderGeometry(0.3, 0.46, 5.0, 12), materials.hull, {
    z: 0.1,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.ConeGeometry(0.3, 2.0, 12), materials.hull, {
    z: 3.6,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.SphereGeometry(0.33, 12, 8), materials.slate, {
    y: 0.25,
    z: 0.9,
    sx: 0.8,
    sy: 0.6,
    sz: 1.8,
  });
  addMesh(group, new THREE.BoxGeometry(1.6, 0.08, 1.1), materials.slate, {
    x: 1.0,
    z: -1.3,
    ry: 0.2,
  });
  addMesh(group, new THREE.BoxGeometry(1.6, 0.08, 1.1), materials.slate, {
    x: -1.0,
    z: -1.3,
    ry: -0.2,
  });
  addMesh(group, new THREE.BoxGeometry(0.12, 0.06, 1.4), materials.accent, {
    y: 0.4,
    z: 0.2,
  });
  addMesh(group, new THREE.CylinderGeometry(0.38, 0.42, 0.8, 12), materials.slate, {
    z: -2.8,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.CylinderGeometry(0.22, 0.24, 1.2, 12), materials.engine, {
    z: -3.35,
    rx: HALF_PI,
  });
  return group;
}

function buildPathfinder(materials) {
  const group = new THREE.Group();
  addMesh(group, new THREE.CylinderGeometry(0.32, 0.5, 5.2, 12), materials.hull, {
    z: 0.25,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.ConeGeometry(0.32, 1.7, 12), materials.hull, {
    z: 3.7,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.CylinderGeometry(0.335, 0.34, 0.32, 12), materials.accent, {
    z: 2.35,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.SphereGeometry(0.34, 12, 8), materials.slate, {
    y: 0.28,
    z: 1.0,
    sx: 0.85,
    sy: 0.6,
    sz: 2.0,
  });
  addMesh(group, new THREE.BoxGeometry(1.9, 0.07, 2.4), materials.slate, {
    x: 1.05,
    z: -1.15,
    ry: 0.4,
  });
  addMesh(group, new THREE.BoxGeometry(1.9, 0.07, 2.4), materials.slate, {
    x: -1.05,
    z: -1.15,
    ry: -0.4,
  });
  addMesh(group, new THREE.BoxGeometry(0.22, 0.09, 2.0), materials.accent, {
    x: 0.8,
    y: 0.03,
    z: -1.05,
    ry: 0.4,
  });
  addMesh(group, new THREE.BoxGeometry(0.22, 0.09, 2.0), materials.accent, {
    x: -0.8,
    y: 0.03,
    z: -1.05,
    ry: -0.4,
  });
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.CylinderGeometry(0.3, 0.36, 1.1, 12), materials.slate, {
      x: side * 0.65,
      z: -2.55,
      rx: HALF_PI,
    });
    addMesh(group, new THREE.CylinderGeometry(0.2, 0.22, 1.1, 12), materials.engine, {
      x: side * 0.65,
      z: -3.15,
      rx: HALF_PI,
    });
  }
  return group;
}

function buildComet(materials) {
  const group = new THREE.Group();
  addMesh(group, new THREE.CylinderGeometry(0.26, 0.36, 6.3, 12), materials.hull, {
    z: 0.05,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.ConeGeometry(0.26, 1.6, 12), materials.hull, {
    z: 4.0,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.CylinderGeometry(0.27, 0.28, 0.35, 12), materials.accent, {
    z: 2.55,
    rx: HALF_PI,
  });
  addMesh(group, new THREE.SphereGeometry(0.28, 12, 8), materials.slate, {
    y: 0.2,
    z: 1.15,
    sx: 0.8,
    sy: 0.58,
    sz: 2.1,
  });
  addMesh(group, new THREE.BoxGeometry(1.3, 0.06, 1.2), materials.slate, {
    x: 0.95,
    z: -2.0,
    ry: 0.15,
  });
  addMesh(group, new THREE.BoxGeometry(1.3, 0.06, 1.2), materials.slate, {
    x: -0.95,
    z: -2.0,
    ry: -0.15,
  });
  addMesh(group, new THREE.BoxGeometry(0.08, 0.55, 1.0), materials.slate, {
    y: 0.42,
    z: -2.7,
  });
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.CylinderGeometry(0.2, 0.24, 1.0, 10), materials.slate, {
      x: side * 0.95,
      y: -0.05,
      z: -2.85,
      rx: HALF_PI,
    });
    addMesh(group, new THREE.CylinderGeometry(0.13, 0.14, 1.0, 10), materials.engine, {
      x: side * 0.95,
      y: -0.05,
      z: -3.45,
      rx: HALF_PI,
    });
  }
  return group;
}

const fallbackBuilders = {
  ship_01: buildExplorer,
  ship_02: buildPathfinder,
  ship_03: buildComet,
};

function finiteValue(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function groundFloorAt(groundHeightAt, x, z) {
  let sampled = SURFACE.seaLevel;
  try {
    sampled = finiteValue(groundHeightAt(x, z));
  } catch {
    sampled = SURFACE.seaLevel;
  }
  return Math.max(sampled, SURFACE.seaLevel) + SURFACE.cameraClearance;
}

function disposeGroup(group) {
  if (!group) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  group.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    const nodeMaterials = Array.isArray(node.material)
      ? node.material
      : node.material
        ? [node.material]
        : [];
    for (const material of nodeMaterials) {
      materials.add(material);
      if (material?.map) textures.add(material.map);
    }
  });
  for (const geometry of geometries) geometry.dispose?.();
  for (const material of materials) material.dispose?.();
  for (const texture of textures) texture.dispose?.();
}

export function createShip() {
  const object = new THREE.Group();
  object.rotation.order = 'YXZ';

  const variants = {};
  const fallbackGroups = {};
  const fallbackMaterials = {};
  for (const shipDef of SHIPS) {
    const materials = createMaterials();
    const builder = fallbackBuilders[shipDef.id] || buildExplorer;
    const group = builder(materials);
    fallbackGroups[shipDef.id] = group;
    fallbackMaterials[shipDef.id] = materials;
    variants[shipDef.id] = group;
    object.add(group);
  }

  const anchor = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  let initialized = false;
  let selectedId = 'ship_01';

  const setVariant = (id) => {
    selectedId = variants[id] ? id : 'ship_01';
    for (const [key, group] of Object.entries(variants)) {
      group.visible = key === selectedId;
    }
  };
  setVariant('ship_01');

  const sync = (state) => {
    object.position.set(state.position.x, state.position.y, state.position.z);
    object.rotation.order = 'YXZ';
    object.rotation.set(-state.pitch, state.yaw, state.bank);
  };

  const resetCamera = () => {
    initialized = false;
  };

  const updateChaseCamera = (camera, state, dt, { boosting = false, groundHeightAt = null } = {}) => {
    const backX = -Math.sin(state.yaw);
    const backZ = -Math.cos(state.yaw);
    desired.set(
      state.position.x + backX * WORLD.chaseDistance,
      state.position.y + WORLD.chaseHeight,
      state.position.z + backZ * WORLD.chaseDistance,
    );
    if (typeof groundHeightAt === 'function') {
      const floor = groundFloorAt(groundHeightAt, desired.x, desired.z);
      if (desired.y < floor) desired.y = floor;
    }
    if (!initialized) {
      anchor.copy(desired);
      initialized = true;
    } else {
      anchor.lerp(desired, 1 - Math.exp(-6 * dt));
    }
    if (typeof groundHeightAt === 'function') {
      const floor = groundFloorAt(groundHeightAt, anchor.x, anchor.z);
      if (anchor.y < floor) anchor.y = floor;
    }
    camera.position.copy(anchor);

    const forward = forwardVector(state.yaw, state.pitch);
    lookTarget.set(
      state.position.x + forward.x * 6,
      state.position.y + forward.y * 6 + WORLD.chaseLookOffset,
      state.position.z + forward.z * 6,
    );
    camera.lookAt(lookTarget);

    const targetFov = boosting ? WORLD.boostFov : WORLD.fov;
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-5 * dt));
    camera.updateProjectionMatrix();
  };

  const updateMenuCamera = (camera, elapsedSeconds) => {
    const position = object.position;
    const { radius, height, speed } = WORLD.menuOrbit;
    const angle = elapsedSeconds * speed;
    camera.position.set(
      position.x + Math.sin(angle) * radius,
      position.y + height,
      position.z + Math.cos(angle) * radius,
    );
    camera.lookAt(position.x, position.y + 0.8, position.z);
    camera.fov = WORLD.fov;
    camera.updateProjectionMatrix();
  };

  const loadModels = async ({
    onProgress = () => {},
    timeoutMs = LIMITS.loadingTimeoutMs,
  } = {}) => {
    const loadedSet = new Set();
    let settledCount = 0;
    let timedOut = false;
    const budget = Number.isFinite(timeoutMs)
      ? Math.max(0, timeoutMs)
      : LIMITS.loadingTimeoutMs;

    const reportProgress = (value = settledCount / SHIPS.length) => {
      try {
        onProgress(value);
      } catch {
        // Callback progres tidak boleh membatalkan pemuatan.
      }
    };

    const loadOne = async (shipDef, OBJLoader) => {
      let parsed = null;
      let pivot = null;
      let swapped = false;
      try {
        const objUrl = new URL(`../assets/ships/${shipDef.model.obj}`, import.meta.url).href;
        const response = await fetch(objUrl);
        if (!response.ok) throw new Error('bukan objek');
        const text = await response.text();
        if (timedOut) return;
        parsed = new OBJLoader().parse(text);
        if (!parsed || !parsed.children || parsed.children.length === 0) {
          throw new Error('bukan objek');
        }
        const box = new THREE.Box3().setFromObject(parsed);
        if (box.isEmpty()) throw new Error('bukan objek');
        const textureUrl = new URL(
          `../assets/ships/${shipDef.model.texture}`,
          import.meta.url,
        ).href;
        const texture = await new THREE.TextureLoader().loadAsync(textureUrl);
        texture.colorSpace = THREE.SRGBColorSpace;
        const center = new THREE.Vector3();
        box.getCenter(center);
        parsed.position.set(-center.x, -center.y, -center.z);
        pivot = new THREE.Group();
        pivot.add(parsed);
        pivot.scale.setScalar(shipDef.model.scale);
        const material = new THREE.MeshStandardMaterial({
          map: texture,
          roughness: 0.55,
          metalness: 0.25,
        });
        const oldMaterials = new Set();
        let meshCount = 0;
        parsed.traverse((node) => {
          if (!node.isMesh) return;
          meshCount += 1;
          const nodeMaterials = Array.isArray(node.material)
            ? node.material
            : node.material
              ? [node.material]
              : [];
          for (const oldMaterial of nodeMaterials) oldMaterials.add(oldMaterial);
          node.material = material;
        });
        for (const oldMaterial of oldMaterials) oldMaterial.dispose?.();
        if (meshCount === 0) throw new Error('bukan objek');
        if (timedOut) {
          disposeGroup(pivot);
          return;
        }
        const previous = variants[shipDef.id];
        if (previous) object.remove(previous);
        variants[shipDef.id] = pivot;
        pivot.visible = shipDef.id === selectedId;
        object.add(pivot);
        swapped = true;
        loadedSet.add(shipDef.id);
        if (previous === fallbackGroups[shipDef.id]) {
          disposeGroup(previous);
          for (const fallbackMaterial of Object.values(fallbackMaterials[shipDef.id])) {
            fallbackMaterial.dispose?.();
          }
        } else if (previous) {
          disposeGroup(previous);
        }
      } catch {
        if (!swapped) {
          if (pivot) disposeGroup(pivot);
          else if (parsed) disposeGroup(parsed);
        }
      } finally {
        if (!timedOut) {
          settledCount += 1;
          reportProgress();
        }
      }
    };

    let timerId;
    const timeoutPromise = new Promise((resolve) => {
      timerId = setTimeout(() => {
        timedOut = true;
        resolve();
      }, budget);
    });

    const batch = (async () => {
      try {
        const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
        if (timedOut) return;
        await Promise.all(SHIPS.map((shipDef) => loadOne(shipDef, OBJLoader)));
      } catch {
        // Model yang gagal memakai pesawat prosedural.
      }
    })();

    await Promise.race([batch, timeoutPromise]);
    clearTimeout(timerId);
    if (timedOut || settledCount < SHIPS.length) {
      reportProgress(SHIPS.length ? settledCount / SHIPS.length : 1);
    }
    const loaded = SHIPS.map((shipDef) => shipDef.id).filter((id) => loadedSet.has(id));
    const fallback = SHIPS.map((shipDef) => shipDef.id).filter((id) => !loadedSet.has(id));
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.shipModels = String(loaded.length);
    }
    return { loaded, fallback };
  };

  return {
    object,
    setVariant,
    sync,
    resetCamera,
    updateChaseCamera,
    updateMenuCamera,
    loadModels,
  };
}
