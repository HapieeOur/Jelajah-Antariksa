import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  createStorage,
  parseGameState,
  parsePlayerSettings,
  sanitizeSettings,
  validateGameState,
} from '../../js/storage.js';

const FIXED_NOW = () => new Date('2026-12-24T10:30:00.000Z');
const ISO = '2026-12-24T10:30:00.000Z';

class FakeStorage {
  #data = new Map();
  failSet = false;
  failGet = false;

  constructor(initial = {}) {
    for (const [key, value] of Object.entries(initial)) {
      this.#data.set(key, String(value));
    }
  }

  get length() {
    return this.#data.size;
  }

  key(index) {
    return [...this.#data.keys()][index] ?? null;
  }

  getItem(key) {
    if (this.failGet) throw new Error('getItem gagal');
    return this.#data.has(key) ? this.#data.get(key) : null;
  }

  setItem(key, value) {
    if (this.failSet) throw new Error('setItem gagal');
    this.#data.set(String(key), String(value));
  }

  removeItem(key) {
    this.#data.delete(key);
  }

  keys() {
    return [...this.#data.keys()];
  }
}

const validState = () => ({
  position: { x: 1, y: 2, z: 3 },
  rotation: { x: 0.1, y: -0.2, z: 0 },
});

test('saveGameState menulis skema persis dan loadGameState membacanya kembali', () => {
  const backend = new FakeStorage();
  const storage = createStorage(backend, { now: FIXED_NOW });
  assert.equal(storage.persistent, true);

  const result = storage.saveGameState(validState());
  assert.equal(result.persisted, true);
  assert.deepEqual(result.state, {
    ...validState(),
    lastSaved: ISO,
  });

  const raw = JSON.parse(backend.getItem('gameState'));
  assert.deepEqual(Object.keys(raw).sort(), ['lastSaved', 'position', 'rotation']);
  assert.equal(raw.lastSaved, ISO);
  assert.deepEqual(storage.loadGameState(), result.state);
  assert.deepEqual(backend.keys(), ['gameState']);
});

test('saveGameState menolak koordinat atau rotasi tidak finite', () => {
  const storage = createStorage(new FakeStorage(), { now: FIXED_NOW });
  assert.throws(
    () => storage.saveGameState({ position: { x: NaN, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } }),
    TypeError,
  );
  assert.throws(
    () => storage.saveGameState({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: Infinity, z: 0 } }),
    TypeError,
  );
  assert.throws(() => storage.saveGameState(null), TypeError);
});

test('validateGameState menolak bentuk dan angka yang tidak valid', () => {
  const invalid = [
    null,
    undefined,
    [],
    {},
    'teks',
    { position: { x: 1, y: 2 }, rotation: { x: 0, y: 0, z: 0 }, lastSaved: ISO },
    { position: { x: NaN, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, lastSaved: ISO },
    { position: { x: Infinity, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, lastSaved: ISO },
    { position: { x: '1', y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, lastSaved: ISO },
    { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0 }, lastSaved: ISO },
    { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, lastSaved: 'bukan tanggal' },
    { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
    { position: { x: 1e300, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, lastSaved: ISO },
    { position: { x: 0, y: -100001, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, lastSaved: ISO },
    { position: { x: 0, y: 0, z: 0 }, rotation: { x: 1.5, y: 0, z: 0 }, lastSaved: ISO },
    { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0.2 }, lastSaved: ISO },
  ];
  for (const value of invalid) {
    assert.equal(validateGameState(value), null, JSON.stringify(value));
  }

  const valid = validateGameState({
    ...validState(),
    lastSaved: ISO,
    extra: 'abaikan',
  });
  assert.deepEqual(valid, { ...validState(), lastSaved: ISO });
  assert.deepEqual(Object.keys(valid).sort(), ['lastSaved', 'position', 'rotation']);
});

test('parseGameState mengembalikan null untuk JSON rusak, null, atau array', () => {
  assert.equal(parseGameState('{rusak'), null);
  assert.equal(parseGameState(null), null);
  assert.equal(parseGameState('null'), null);
  assert.equal(parseGameState('[]'), null);
  assert.equal(parseGameState('{}'), null);
  assert.equal(parseGameState(undefined), null);
  assert.deepEqual(parseGameState(JSON.stringify({ ...validState(), lastSaved: ISO })), {
    ...validState(),
    lastSaved: ISO,
  });
});

test('loadGameState mengembalikan null bila simpanan tidak ada atau rusak', () => {
  const backend = new FakeStorage({ gameState: '{rusak' });
  const storage = createStorage(backend, { now: FIXED_NOW });
  assert.equal(storage.loadGameState(), null);
});

test('sanitizeSettings memvalidasi per field dan menjepit hudOpacity', () => {
  assert.deepEqual(DEFAULT_SETTINGS, {
    selectedShip: 'ship_01',
    soundEnabled: true,
    hudOpacity: 0.8,
  });

  assert.deepEqual(
    sanitizeSettings({ selectedShip: 'ship_09', soundEnabled: 'ya', hudOpacity: 5 }),
    { selectedShip: 'ship_01', soundEnabled: true, hudOpacity: 1 },
  );
  assert.equal(sanitizeSettings({ hudOpacity: 0 }).hudOpacity, 0.4);
  assert.equal(sanitizeSettings({ hudOpacity: -2 }).hudOpacity, 0.4);
  assert.equal(sanitizeSettings({ hudOpacity: '0.6' }).hudOpacity, 0.8);
  assert.equal(sanitizeSettings({ hudOpacity: NaN }).hudOpacity, 0.8);
  assert.equal(sanitizeSettings({ hudOpacity: 0.45 }).hudOpacity, 0.45);

  assert.deepEqual(sanitizeSettings({ selectedShip: 'ship_02' }), {
    selectedShip: 'ship_02',
    soundEnabled: true,
    hudOpacity: 0.8,
  });
  assert.deepEqual(sanitizeSettings({ soundEnabled: false }), {
    selectedShip: 'ship_01',
    soundEnabled: false,
    hudOpacity: 0.8,
  });
  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings([]), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings({ selectedShip: 'ship_03', soundEnabled: false, hudOpacity: 0.4 }), {
    selectedShip: 'ship_03',
    soundEnabled: false,
    hudOpacity: 0.4,
  });
});

test('parsePlayerSettings menangani JSON rusak dan memakai default', () => {
  assert.deepEqual(parsePlayerSettings('{rusak'), DEFAULT_SETTINGS);
  assert.deepEqual(parsePlayerSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(parsePlayerSettings('null'), DEFAULT_SETTINGS);
  assert.deepEqual(
    parsePlayerSettings(JSON.stringify({ selectedShip: 'ship_03', soundEnabled: false, hudOpacity: 0.5 })),
    { selectedShip: 'ship_03', soundEnabled: false, hudOpacity: 0.5 },
  );
});

test('savePlayerSettings menulis tepat tiga kunci dan hanya kunci playerSettings', () => {
  const backend = new FakeStorage({ gameState: JSON.stringify({ ...validState(), lastSaved: ISO }) });
  const storage = createStorage(backend);

  const result = storage.savePlayerSettings({
    selectedShip: 'ship_02',
    soundEnabled: false,
    hudOpacity: 0.5,
    extra: 'abaikan',
  });
  assert.equal(result.persisted, true);
  assert.deepEqual(result.settings, {
    selectedShip: 'ship_02',
    soundEnabled: false,
    hudOpacity: 0.5,
  });

  const raw = JSON.parse(backend.getItem('playerSettings'));
  assert.deepEqual(raw, {
    selectedShip: 'ship_02',
    soundEnabled: false,
    hudOpacity: 0.5,
  });
  assert.deepEqual(Object.keys(raw).sort(), ['hudOpacity', 'selectedShip', 'soundEnabled']);
  assert.deepEqual(storage.loadPlayerSettings(), raw);
  assert.deepEqual(backend.keys().sort(), ['gameState', 'playerSettings']);
});

test('bila setItem gagal di tengah sesi, storage menjadi memori dan tidak menulis kunci tambahan', () => {
  const backend = new FakeStorage();
  const storage = createStorage(backend, { now: FIXED_NOW });
  assert.equal(storage.persistent, true);
  assert.deepEqual(backend.keys(), []);

  backend.failSet = true;

  const savedGame = storage.saveGameState(validState());
  assert.equal(savedGame.persisted, false);
  assert.equal(storage.persistent, false);
  assert.deepEqual(savedGame.state, { ...validState(), lastSaved: ISO });
  assert.deepEqual(storage.loadGameState(), savedGame.state);
  assert.deepEqual(backend.keys(), []);

  const savedSettings = storage.savePlayerSettings({
    selectedShip: 'ship_03',
    soundEnabled: false,
    hudOpacity: 0.5,
  });
  assert.equal(savedSettings.persisted, false);
  assert.deepEqual(storage.loadPlayerSettings(), {
    selectedShip: 'ship_03',
    soundEnabled: false,
    hudOpacity: 0.5,
  });
  assert.deepEqual(backend.keys(), []);
});

test('bila probe gagal, storage langsung memakai memori', () => {
  const backend = new FakeStorage();
  backend.failSet = true;
  const storage = createStorage(backend, { now: FIXED_NOW });
  assert.equal(storage.persistent, false);
  assert.equal(storage.loadGameState(), null);
  const saved = storage.saveGameState(validState());
  assert.equal(saved.persisted, false);
  assert.deepEqual(storage.loadGameState(), saved.state);
  assert.deepEqual(backend.keys(), []);
});

test('createStorage tetap berfungsi saat localStorage tidak ada atau getter-nya melempar', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        return undefined;
      },
    });
    const withoutStorage = createStorage();
    assert.equal(withoutStorage.persistent, false);
    assert.deepEqual(withoutStorage.loadPlayerSettings(), DEFAULT_SETTINGS);
    const saved = withoutStorage.saveGameState(validState());
    assert.deepEqual(withoutStorage.loadGameState(), saved.state);

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    const throwingStorage = createStorage();
    assert.equal(throwingStorage.persistent, false);
    const savedSettings = throwingStorage.savePlayerSettings({ selectedShip: 'ship_02' });
    assert.deepEqual(savedSettings.settings, {
      selectedShip: 'ship_02',
      soundEnabled: true,
      hudOpacity: 0.8,
    });
    assert.deepEqual(throwingStorage.loadPlayerSettings(), savedSettings.settings);
  } finally {
    if (original) {
      Object.defineProperty(globalThis, 'localStorage', original);
    } else {
      delete globalThis.localStorage;
    }
  }
});
