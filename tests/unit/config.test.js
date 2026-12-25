import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EARTH,
  EARTH_APPROACH,
  LIMITS,
  PLANETS,
  SHIPS,
  STORAGE_KEYS,
  SUN,
  SURFACE,
  WORLD,
} from '../../js/config.js';

const DIST = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const EXPECTED = [
  {
    id: 'mercury',
    name: 'Merkurius',
    radius: 60,
    position: { x: -5200, y: 900, z: 2600 },
    color: 0x9c8e84,
    spinSeconds: 90,
    texture: 'mercury.jpg',
    atmosphere: null,
    ring: null,
    facts: {
      diameter: '4.879 km',
      distanceFromSun: '57,9 juta km',
      dayLength: '4.222,6 jam (175,9 hari Bumi)',
      yearLength: '88,0 hari Bumi',
    },
  },
  {
    id: 'venus',
    name: 'Venus',
    radius: 140,
    position: { x: 3100, y: -1500, z: 5200 },
    color: 0xd9b774,
    spinSeconds: -140,
    texture: 'venus.jpg',
    atmosphere: { color: 0xffd08a, intensity: 0.8 },
    ring: null,
    facts: {
      diameter: '12.104 km',
      distanceFromSun: '108,2 juta km',
      dayLength: '2.802,0 jam (116,8 hari Bumi)',
      yearLength: '224,7 hari Bumi',
    },
  },
  {
    id: 'earth',
    name: 'Bumi',
    radius: 150,
    position: { x: 6000, y: -800, z: 5000 },
    color: 0x4b7cc9,
    spinSeconds: 60,
    texture: 'earth.jpg',
    atmosphere: { color: 0x5aa7ff, intensity: 1.0 },
    ring: null,
    facts: {
      diameter: '12.756 km',
      distanceFromSun: '149,6 juta km',
      dayLength: '24,0 jam',
      yearLength: '365,2 hari Bumi',
    },
  },
  {
    id: 'mars',
    name: 'Mars',
    radius: 90,
    position: { x: -7200, y: 2600, z: -6800 },
    color: 0xc1643d,
    spinSeconds: 70,
    texture: 'mars.jpg',
    atmosphere: null,
    ring: null,
    facts: {
      diameter: '6.792 km',
      distanceFromSun: '228,0 juta km',
      dayLength: '24,7 jam',
      yearLength: '687,0 hari Bumi',
    },
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    radius: 420,
    position: { x: 5200, y: 4200, z: -8600 },
    color: 0xc8a27a,
    spinSeconds: 35,
    texture: 'jupiter.jpg',
    atmosphere: null,
    ring: null,
    facts: {
      diameter: '142.984 km',
      distanceFromSun: '778,5 juta km',
      dayLength: '9,9 jam',
      yearLength: '4.331 hari Bumi (11,9 tahun Bumi)',
    },
  },
  {
    id: 'saturn',
    name: 'Saturnus',
    radius: 360,
    position: { x: -8800, y: -3600, z: 9200 },
    color: 0xd7c18b,
    spinSeconds: 40,
    texture: 'saturn.jpg',
    atmosphere: null,
    ring: { innerRadius: 430, outerRadius: 720, texture: 'saturn-ring.png' },
    facts: {
      diameter: '120.536 km',
      distanceFromSun: '1.432,0 juta km',
      dayLength: '10,7 jam',
      yearLength: '10.747 hari Bumi (29,4 tahun Bumi)',
    },
  },
  {
    id: 'uranus',
    name: 'Uranus',
    radius: 200,
    position: { x: 11200, y: 4800, z: 7600 },
    color: 0x8fd4d8,
    spinSeconds: -100,
    texture: 'uranus.jpg',
    atmosphere: { color: 0x9be7f0, intensity: 0.8 },
    ring: null,
    facts: {
      diameter: '51.118 km',
      distanceFromSun: '2.867,0 juta km',
      dayLength: '17,2 jam',
      yearLength: '30.589 hari Bumi (83,8 tahun Bumi)',
    },
  },
  {
    id: 'neptune',
    name: 'Neptunus',
    radius: 190,
    position: { x: -9600, y: -5600, z: -10600 },
    color: 0x3f5fd6,
    spinSeconds: 55,
    texture: 'neptune.jpg',
    atmosphere: { color: 0x4f7bff, intensity: 1.0 },
    ring: null,
    facts: {
      diameter: '49.528 km',
      distanceFromSun: '4.515,0 juta km',
      dayLength: '16,1 jam',
      yearLength: '59.800 hari Bumi (163,7 tahun Bumi)',
    },
  },
];

test('PLANETS berisi 8 planet dengan id unik sesuai urutan Tata Surya', () => {
  assert.equal(PLANETS.length, 8);
  assert.equal(new Set(PLANETS.map((p) => p.id)).size, 8);
  assert.deepEqual(
    PLANETS.map((p) => p.id),
    EXPECTED.map((p) => p.id),
  );
});

test('setiap planet memiliki nilai dunia, tekstur, dan atmosfer yang dipin', () => {
  for (const expected of EXPECTED) {
    const planet = PLANETS.find((p) => p.id === expected.id);
    assert.ok(planet, `planet ${expected.id} ada`);
    assert.equal(planet.name, expected.name);
    assert.equal(planet.radius, expected.radius);
    assert.deepEqual(planet.position, expected.position);
    assert.equal(planet.color, expected.color);
    assert.equal(planet.spinSeconds, expected.spinSeconds);
    assert.equal(planet.texture, expected.texture);
    assert.deepEqual(planet.atmosphere, expected.atmosphere);
    assert.deepEqual(planet.ring, expected.ring);
  }
});

test('setiap planet berada 4.000-16.000 unit dari origin', () => {
  for (const planet of PLANETS) {
    const distance = Math.hypot(planet.position.x, planet.position.y, planet.position.z);
    assert.ok(distance >= 4000 && distance <= 16000, `${planet.id}: ${distance}`);
  }
});

test('deskripsi tiap planet 2-3 kalimat dan non-kosong', () => {
  for (const planet of PLANETS) {
    assert.equal(typeof planet.description, 'string');
    assert.ok(planet.description.trim().length > 40, planet.id);
    const sentences = planet.description
      .trim()
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean);
    assert.ok(
      sentences.length >= 2 && sentences.length <= 3,
      `${planet.id}: ${sentences.length} kalimat`,
    );
  }
});

test('fakta tiap planet persis sama dengan data yang dipin', () => {
  for (const expected of EXPECTED) {
    const planet = PLANETS.find((p) => p.id === expected.id);
    assert.deepEqual(planet.facts, expected.facts);
  }
});

test('Matahari, cincin Saturnus, dan pesawat sesuai nilai yang dipin', () => {
  assert.equal(SUN.radius, 1600);
  assert.deepEqual(SUN.position, { x: 0, y: 0, z: 0 });
  assert.equal(SUN.texture, 'sun.jpg');
  assert.equal(SUN.color, 0xffc65c);

  const saturn = PLANETS.find((p) => p.id === 'saturn');
  assert.equal(saturn.ring.outerRadius, 720);
  assert.equal(saturn.ring.innerRadius, 430);

  assert.deepEqual(SHIPS, [
    {
      id: 'ship_01',
      name: 'Penjelajah',
      model: { obj: 'omen.obj', texture: 'omen.jpg', scale: 0.72 },
    },
    {
      id: 'ship_02',
      name: 'Perintis',
      model: { obj: 'challenger.obj', texture: 'challenger.jpg', scale: 0.85 },
    },
    {
      id: 'ship_03',
      name: 'Komet',
      model: { obj: 'striker.obj', texture: 'striker.jpg', scale: 1.15 },
    },
  ]);
});

test('EARTH diekspor dari PLANETS dan konstanta pendekatan permukaan dipin', () => {
  assert.equal(EARTH.id, 'earth');
  assert.deepEqual(EARTH, PLANETS.find((planet) => planet.id === 'earth'));

  assert.deepEqual(EARTH_APPROACH, {
    triggerRadius: 260,
    returnRadius: 360,
    detailDistance: 2000,
    detailTimeoutMs: 10000,
  });

  assert.deepEqual(SURFACE, {
    worldSize: 5200,
    gridSegments: 220,
    seaLevel: 0,
    mainPeak: 560,
    spawn: { x: 140, z: 1500, yaw: Math.PI, pitch: -0.08, heightOffset: 140 },
    maxSpeed: 95,
    boostSpeed: 240,
    reverseSpeed: 55,
    acceleration: 2.6,
    damping: 2.0,
    collisionHeight: 9,
    cameraClearance: 4,
    cloudHeight: 760,
    skyHorizon: 0xb9d2e2,
    skyZenith: 0x2a6fb0,
    fogNear: 1100,
    fogFar: 5600,
  });
});

test('spawn berada di dekat permukaan Bumi dan tidak di dalam benda mana pun', () => {
  const earth = PLANETS.find((p) => p.id === 'earth');
  assert.deepEqual(WORLD.spawn, { x: 6000, y: -300, z: 6100 });
  assert.equal(WORLD.spawnYaw, 0);
  assert.equal(WORLD.spawnPitch, 0);

  const centerDistance = DIST(WORLD.spawn, earth.position);
  assert.ok(Math.abs(centerDistance - 1208.3) <= 1, `pusat: ${centerDistance}`);
  assert.ok(Math.abs(centerDistance - earth.radius - 1058.3) <= 1);
  assert.ok(centerDistance > earth.radius);

  for (const body of [SUN, ...PLANETS]) {
    assert.ok(
      DIST(WORLD.spawn, body.position) > body.radius,
      `spawn tidak di dalam ${body.id}`,
    );
  }
});

test('WORLD, LIMITS, dan STORAGE_KEYS sesuai kontrak', () => {
  assert.equal(WORLD.sunRadius, 1600);
  assert.equal(WORLD.starCount, 5000);
  assert.equal(WORLD.cameraNear, 0.1);
  assert.equal(WORLD.cameraFar, 80000);
  assert.equal(WORLD.fov, 62);
  assert.equal(WORLD.boostFov, 76);
  assert.equal(WORLD.chaseDistance, 12.5);
  assert.equal(WORLD.chaseHeight, 4.2);
  assert.equal(WORLD.chaseLookOffset, 1.2);
  assert.deepEqual(WORLD.menuOrbit, { radius: 15.5, height: 4.5, speed: 0.16 });
  assert.equal(WORLD.nearestChipSurfaceKm, 2500);
  assert.equal(WORLD.labelCenterKm, 3000);
  assert.equal(WORLD.collisionMargin, 12);

  assert.deepEqual(LIMITS, {
    maxNormalSpeed: 320,
    boostSpeed: 900,
    reverseSpeed: 160,
    acceleration: 2.4,
    damping: 1.8,
    turnSpeed: 1.5,
    mouseSensitivity: 0.0022,
    pitchLimit: 1.45,
    bankMax: 0.38,
    bankSmoothing: 6,
    autosaveMs: 5000,
    deltaClamp: 0.05,
    loadingTimeoutMs: 10000,
    hudOpacityMin: 0.4,
    hudOpacityMax: 1,
    hudOpacityDefault: 0.8,
    joystickDeadzone: 0.12,
  });

  assert.deepEqual(STORAGE_KEYS, {
    gameState: 'gameState',
    playerSettings: 'playerSettings',
  });
});
