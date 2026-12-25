import { SURFACE } from './config.js';

export const TERRAIN_SEED = 20261225;

const SEA_FLOOR = -60;
const COAST_START = 1650;
const COAST_END = 2150;

const SAND = [0.7, 0.64, 0.44];
const TROPICAL = [0.24, 0.5, 0.21];
const FOREST = [0.13, 0.33, 0.15];
const ROCK = [0.42, 0.37, 0.31];
const PALE = [0.58, 0.55, 0.5];
const SEABED = [0.2, 0.26, 0.23];

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function clamp01(value) {
  return clamp(value, 0, 1);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, value) {
  if (edge0 === edge1) {
    return value < edge0 ? 0 : 1;
  }
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash2(ix, iz, seed) {
  let h =
    Math.imul(ix | 0, 374761393) +
    Math.imul(iz | 0, 668265263) +
    Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function valueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  const top = a + (b - a) * ux;
  const bottom = c + (d - c) * ux;
  return top + (bottom - top) * uz;
}

function fbm4(x, z, seed) {
  let sum = 0;
  let total = 0;
  let amplitude = 0.5;
  let frequency = 1;
  for (let octave = 0; octave < 4; octave += 1) {
    sum += amplitude * valueNoise(x * frequency, z * frequency, seed + octave * 101);
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / total;
}

function peak(x, z, cx, cz, radius, height) {
  const d = Math.hypot(x - cx, z - cz);
  if (d >= radius) return 0;
  const t = 1 - d / radius;
  return height * t * t * (3 - 2 * t);
}

function crater(x, z, cx, cz, radius, depth) {
  const d = Math.hypot(x - cx, z - cz);
  const t = d / radius;
  if (t >= 1.8) return 0;
  const bowl = t < 1 ? -depth * Math.pow(1 - t * t, 2) : 0;
  const rimT = (t - 1) / 0.28;
  const rim = depth * 0.22 * Math.exp(-rimT * rimT);
  return bowl + rim;
}

function shapeHeight(x, z, seed) {
  const warp = (fbm4(x * 0.0016, z * 0.0016, seed + 11) - 0.5) * 160;
  const radius = Math.hypot(x, z) + warp;
  if (radius >= COAST_END) {
    const seaVar = (fbm4(x * 0.004, z * 0.004, seed + 13) - 0.5) * 12;
    return SEA_FLOOR + seaVar;
  }

  const broad = (fbm4(x * 0.0014, z * 0.0014, seed + 3) - 0.5) * 2;
  const detail = (fbm4(x * 0.0045, z * 0.0045, seed + 5) - 0.5) * 2;
  const ridgeRaw = fbm4(x * 0.0032, z * 0.0032, seed + 7);
  const ridge = Math.pow(1 - Math.abs(ridgeRaw * 2 - 1), 2);

  let land = 55 + broad * 25 + detail * 18 + ridge * 32;
  land += peak(x, z, 0, 0, 720, 470);
  land += peak(x, z, -880, 380, 420, 355);
  land += peak(x, z, 820, -520, 360, 320);
  land += crater(x, z, 60, -35, 92, 48);

  if (radius <= COAST_START) return land;

  const coastT = smoothstep(COAST_START, COAST_END, radius);
  const seaVar = (fbm4(x * 0.004, z * 0.004, seed + 13) - 0.5) * 12;
  return lerp(land, SEA_FLOOR + seaVar, coastT);
}

export function createTerrain({
  size = SURFACE.worldSize,
  segments = SURFACE.gridSegments,
  seed = TERRAIN_SEED,
} = {}) {
  const cols = segments + 1;
  const count = cols * cols;
  const step = size / segments;
  const half = size / 2;
  const heights = new Float32Array(count);

  for (let iz = 0; iz <= segments; iz += 1) {
    const z = -half + iz * step;
    for (let ix = 0; ix <= segments; ix += 1) {
      const x = -half + ix * step;
      heights[iz * cols + ix] = shapeHeight(x, z, seed);
    }
  }

  let minHeight = Infinity;
  let maxHeight = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const h = heights[i];
    if (h < minHeight) minHeight = h;
    if (h > maxHeight) maxHeight = h;
  }

  const colors = new Float32Array(count * 3);
  for (let iz = 0; iz <= segments; iz += 1) {
    const z = -half + iz * step;
    const row = iz * cols;
    const izU = iz > 0 ? iz - 1 : 0;
    const izD = iz < segments ? iz + 1 : segments;
    const spanZ = (izD - izU) * step;

    for (let ix = 0; ix <= segments; ix += 1) {
      const x = -half + ix * step;
      const index = row + ix;
      const h = heights[index];
      const ixL = ix > 0 ? ix - 1 : 0;
      const ixR = ix < segments ? ix + 1 : segments;
      const spanX = (ixR - ixL) * step;
      const dx = spanX > 0 ? (heights[row + ixR] - heights[row + ixL]) / spanX : 0;
      const dz = spanZ > 0 ? (heights[izD * cols + ix] - heights[izU * cols + ix]) / spanZ : 0;
      const slope = Math.hypot(dx, dz);

      const tPale = smoothstep(440, 500, h);
      let r;
      let g;
      let b;

      if (h <= 0) {
        const t = smoothstep(-28, 0, h);
        r = lerp(SEABED[0], SAND[0], t);
        g = lerp(SEABED[1], SAND[1], t);
        b = lerp(SEABED[2], SAND[2], t);
      } else {
        const tSand = smoothstep(6, 24, h);
        const tForest = smoothstep(110, 260, h);
        const tRock = smoothstep(290, 380, h);
        r = SAND[0];
        g = SAND[1];
        b = SAND[2];
        r = lerp(r, TROPICAL[0], tSand);
        g = lerp(g, TROPICAL[1], tSand);
        b = lerp(b, TROPICAL[2], tSand);
        r = lerp(r, FOREST[0], tForest);
        g = lerp(g, FOREST[1], tForest);
        b = lerp(b, FOREST[2], tForest);
        r = lerp(r, ROCK[0], tRock);
        g = lerp(g, ROCK[1], tRock);
        b = lerp(b, ROCK[2], tRock);
        r = lerp(r, PALE[0], tPale);
        g = lerp(g, PALE[1], tPale);
        b = lerp(b, PALE[2], tPale);
      }

      const rockR = lerp(ROCK[0], PALE[0], tPale);
      const rockG = lerp(ROCK[1], PALE[1], tPale);
      const rockB = lerp(ROCK[2], PALE[2], tPale);
      const tSlope = smoothstep(0.45, 0.95, slope) * (h > 0 ? 0.9 : 0.5);
      r = lerp(r, rockR, tSlope);
      g = lerp(g, rockG, tSlope);
      b = lerp(b, rockB, tSlope);

      const variation = 0.95 + 0.1 * valueNoise(x * 0.015, z * 0.015, seed + 29);
      const out = index * 3;
      colors[out] = clamp01(r * variation);
      colors[out + 1] = clamp01(g * variation);
      colors[out + 2] = clamp01(b * variation);
    }
  }

  function heightAt(x, z) {
    const safeX = Number.isFinite(x) ? x : 0;
    const safeZ = Number.isFinite(z) ? z : 0;
    const gx = clamp((safeX + half) / step, 0, segments);
    const gz = clamp((safeZ + half) / step, 0, segments);
    const ix0 = Math.floor(gx);
    const iz0 = Math.floor(gz);
    const ix1 = Math.min(ix0 + 1, segments);
    const iz1 = Math.min(iz0 + 1, segments);
    const fx = gx - ix0;
    const fz = gz - iz0;
    const row0 = iz0 * cols;
    const row1 = iz1 * cols;
    const h00 = heights[row0 + ix0];
    const h10 = heights[row0 + ix1];
    const h01 = heights[row1 + ix0];
    const h11 = heights[row1 + ix1];
    const top = h00 + (h10 - h00) * fx;
    const bottom = h01 + (h11 - h01) * fx;
    const value = top + (bottom - top) * fz;
    if (value < minHeight) return minHeight;
    if (value > maxHeight) return maxHeight;
    return value;
  }

  return { size, segments, seed, heights, colors, minHeight, maxHeight, heightAt };
}
