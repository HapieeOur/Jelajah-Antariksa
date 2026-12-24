import { LIMITS, SHIPS, STORAGE_KEYS } from './config.js';

const PROBE_KEY = '__jelajah_probe__';

export const DEFAULT_SETTINGS = {
  selectedShip: 'ship_01',
  soundEnabled: true,
  hudOpacity: LIMITS.hudOpacityDefault,
};

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

function cloneVector(vector) {
  return { x: vector.x, y: vector.y, z: vector.z };
}

function cloneState(state) {
  return {
    position: cloneVector(state.position),
    rotation: cloneVector(state.rotation),
    lastSaved: state.lastSaved,
  };
}

function isValidVector(vector) {
  return isRecord(vector) && isFiniteNumber(vector.x) && isFiniteNumber(vector.y) && isFiniteNumber(vector.z);
}

const MAX_SAVED_COORDINATE = 100000;
const PITCH_EPSILON = 0.001;

function isPlausiblePosition(vector) {
  return (
    isValidVector(vector) &&
    Math.abs(vector.x) <= MAX_SAVED_COORDINATE &&
    Math.abs(vector.y) <= MAX_SAVED_COORDINATE &&
    Math.abs(vector.z) <= MAX_SAVED_COORDINATE
  );
}

function isPlausibleRotation(vector) {
  return (
    isValidVector(vector) &&
    Math.abs(vector.x) <= LIMITS.pitchLimit + PITCH_EPSILON &&
    vector.z === 0
  );
}

export function validateGameState(value) {
  if (!isRecord(value)) return null;
  if (!isPlausiblePosition(value.position) || !isPlausibleRotation(value.rotation)) return null;
  if (typeof value.lastSaved !== 'string' || value.lastSaved.length === 0) return null;
  if (!Number.isFinite(Date.parse(value.lastSaved))) return null;

  return {
    position: cloneVector(value.position),
    rotation: cloneVector(value.rotation),
    lastSaved: value.lastSaved,
  };
}

export function parseGameState(json) {
  if (typeof json !== 'string') return null;
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  return validateGameState(parsed);
}

const clampOpacity = (value) => Math.min(LIMITS.hudOpacityMax, Math.max(LIMITS.hudOpacityMin, value));

export function sanitizeSettings(value) {
  const source = isRecord(value) ? value : {};
  const selectedShip = SHIPS.some((ship) => ship.id === source.selectedShip)
    ? source.selectedShip
    : DEFAULT_SETTINGS.selectedShip;
  const soundEnabled =
    typeof source.soundEnabled === 'boolean' ? source.soundEnabled : DEFAULT_SETTINGS.soundEnabled;
  const hudOpacity = isFiniteNumber(source.hudOpacity)
    ? clampOpacity(source.hudOpacity)
    : DEFAULT_SETTINGS.hudOpacity;

  return { selectedShip, soundEnabled, hudOpacity };
}

export function parsePlayerSettings(json) {
  if (typeof json !== 'string') return sanitizeSettings(null);
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    return sanitizeSettings(null);
  }
  return sanitizeSettings(parsed);
}

function resolveBackend(provided) {
  if (provided !== undefined) return provided ?? null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createStorage(backend, { now = () => new Date() } = {}) {
  const target = resolveBackend(backend);
  let persistent = false;

  if (target) {
    try {
      target.setItem(PROBE_KEY, '1');
      target.removeItem(PROBE_KEY);
      persistent = true;
    } catch {
      persistent = false;
    }
  }

  let memoryState = null;
  let memorySettings = null;

  const writeKey = (key, value) => {
    if (!persistent || !target) return false;
    try {
      target.setItem(key, value);
      return true;
    } catch {
      persistent = false;
      return false;
    }
  };

  const readKey = (key) => {
    if (!persistent || !target) return { ok: false, value: null };
    try {
      return { ok: true, value: target.getItem(key) };
    } catch {
      persistent = false;
      return { ok: false, value: null };
    }
  };

  return {
    get persistent() {
      return persistent;
    },

    loadGameState() {
      const result = readKey(STORAGE_KEYS.gameState);
      if (result.ok) {
        const parsed = parseGameState(result.value);
        memoryState = parsed;
        return parsed ? cloneState(parsed) : null;
      }
      return memoryState ? cloneState(memoryState) : null;
    },

    saveGameState(input) {
      if (!isRecord(input) || !isValidVector(input.position) || !isValidVector(input.rotation)) {
        throw new TypeError('Posisi dan rotasi harus berisi angka finite');
      }
      const state = {
        position: cloneVector(input.position),
        rotation: cloneVector(input.rotation),
        lastSaved: now().toISOString(),
      };
      memoryState = state;
      const persisted = writeKey(STORAGE_KEYS.gameState, JSON.stringify(state));
      return { state: cloneState(state), persisted };
    },

    loadPlayerSettings() {
      const result = readKey(STORAGE_KEYS.playerSettings);
      if (result.ok) {
        const sanitized = parsePlayerSettings(result.value);
        memorySettings = sanitized;
        return { ...sanitized };
      }
      return { ...(memorySettings ?? DEFAULT_SETTINGS) };
    },

    savePlayerSettings(settings) {
      const sanitized = sanitizeSettings(settings);
      memorySettings = sanitized;
      const persisted = writeKey(STORAGE_KEYS.playerSettings, JSON.stringify(sanitized));
      return { settings: { ...sanitized }, persisted };
    },
  };
}
