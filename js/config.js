export const STORAGE_KEYS = {
  gameState: 'gameState',
  playerSettings: 'playerSettings',
};

export const LIMITS = {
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
};

export const SHIPS = [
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
];

export const SUN = {
  id: 'sun',
  name: 'Matahari',
  radius: 1600,
  position: { x: 0, y: 0, z: 0 },
  color: 0xffc65c,
  texture: 'sun.jpg',
};

export const PLANETS = [
  {
    id: 'mercury',
    name: 'Merkurius',
    radius: 60,
    position: { x: -5200, y: 900, z: 2600 },
    color: 0x9c8e84,
    texture: 'mercury.jpg',
    spinSeconds: 90,
    atmosphere: null,
    ring: null,
    description:
      'Merkurius adalah planet terkecil di Tata Surya dan yang paling dekat ke Matahari. Permukaannya penuh kawah, dengan suhu siang yang sangat panas dan malam yang sangat dingin karena atmosfernya nyaris tidak ada. Merkurius tidak memiliki bulan.',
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
    texture: 'venus.jpg',
    spinSeconds: -140,
    atmosphere: { color: 0xffd08a, intensity: 0.8 },
    ring: null,
    description:
      'Venus adalah planet terpanas di Tata Surya, dengan atmosfer tebal yang sebagian besar terdiri atas karbon dioksida dan awan asam sulfat. Tekanan permukaannya sangat tinggi dan efek rumah kaca membuat suhu permukaannya cukup panas untuk melelehkan timbal. Venus berputar terbalik dan tidak memiliki bulan.',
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
    texture: 'earth.jpg',
    spinSeconds: 60,
    atmosphere: { color: 0x5aa7ff, intensity: 1.0 },
    ring: null,
    description:
      'Bumi adalah satu-satunya planet yang diketahui memiliki kehidupan, dengan air cair di permukaannya dan atmosfer kaya nitrogen serta oksigen. Medan magnetnya melindungi permukaan dari sebagian besar partikel bermuatan dari Matahari. Bumi memiliki satu satelit alami, Bulan.',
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
    texture: 'mars.jpg',
    spinSeconds: 70,
    atmosphere: null,
    ring: null,
    description:
      'Mars adalah planet berbatu yang dingin dan gersang, dengan permukaan berwarna kemerahan akibat oksida besi. Mars memiliki gunung berapi terbesar di Tata Surya, Olympus Mons, serta ngarai Valles Marineris. Planet ini memiliki dua bulan kecil, Phobos dan Deimos.',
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
    texture: 'jupiter.jpg',
    spinSeconds: 35,
    atmosphere: null,
    ring: null,
    description:
      'Jupiter adalah planet terbesar di Tata Surya, tersusun terutama dari hidrogen dan helium. Bintik Merah Raksasa adalah badai raksasa yang lebih besar dari Bumi dan telah berlangsung selama ratusan tahun. Jupiter memiliki puluhan bulan, termasuk empat bulan besar yang ditemukan Galileo Galilei.',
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
    texture: 'saturn.jpg',
    spinSeconds: 40,
    atmosphere: null,
    ring: { innerRadius: 430, outerRadius: 720, texture: 'saturn-ring.png' },
    description:
      'Saturnus adalah planet bercincin yang tersusun terutama dari hidrogen dan helium. Cincinnya terdiri atas miliaran bongkahan es dan batuan, dengan lebar ratusan ribu kilometer tetapi sangat tipis. Saturnus memiliki ratusan bulan, dengan Titan sebagai bulan terbesarnya dan satu-satunya bulan di Tata Surya yang memiliki atmosfer tebal.',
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
    texture: 'uranus.jpg',
    spinSeconds: -100,
    atmosphere: { color: 0x9be7f0, intensity: 0.8 },
    ring: null,
    description:
      'Uranus adalah planet es raksasa yang berputar miring hampir 98 derajat terhadap bidang orbitnya. Warna biru kehijauan berasal dari metana di atmosfernya yang menyerap cahaya merah. Uranus memiliki cincin tipis dan puluhan bulan yang mengelilinginya.',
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
    texture: 'neptune.jpg',
    spinSeconds: 55,
    atmosphere: { color: 0x4f7bff, intensity: 1.0 },
    ring: null,
    description:
      'Neptunus adalah planet terjauh dari Matahari dan berwarna biru karena metana di atmosfernya. Planet ini adalah yang paling berangin di Tata Surya, dengan angin yang dapat mencapai lebih dari 2.000 km/jam. Neptunus ditemukan melalui perhitungan matematis sebelum diamati langsung pada tahun 1846.',
    facts: {
      diameter: '49.528 km',
      distanceFromSun: '4.515,0 juta km',
      dayLength: '16,1 jam',
      yearLength: '59.800 hari Bumi (163,7 tahun Bumi)',
    },
  },
];

export const EARTH = PLANETS.find((planet) => planet.id === 'earth');

export const EARTH_APPROACH = {
  triggerRadius: 260,
  returnRadius: 360,
  detailDistance: 2000,
  detailTimeoutMs: 10000,
};

export const SURFACE = {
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
};

export const WORLD = {
  sunRadius: SUN.radius,
  starCount: 5000,
  spawn: {
    x: EARTH.position.x,
    y: EARTH.position.y + 500,
    z: EARTH.position.z + 1100,
  },
  spawnYaw: 0,
  spawnPitch: 0,
  cameraNear: 0.1,
  cameraFar: 80000,
  fov: 62,
  boostFov: 76,
  chaseDistance: 12.5,
  chaseHeight: 4.2,
  chaseLookOffset: 1.2,
  menuOrbit: { radius: 15.5, height: 4.5, speed: 0.16 },
  nearestChipSurfaceKm: 2500,
  labelCenterKm: 3000,
  collisionMargin: 12,
};
