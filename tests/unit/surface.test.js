import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, SURFACE, EARTH_APPROACH, EARTH } from '../../js/config.js';
import { surfaceDistance } from '../../js/navigation.js';
import { createTerrain } from '../../js/terrain.js';
import {
  createSurfaceFlightState,
  stepSurfaceFlight,
  shouldEnterSurface,
  hasExitedTrigger,
  computeOrbitReturnPosition,
  createOrbitReturnState,
} from '../../js/flight.js';

const DT = 1 / 60;
const speedOf = (state) => Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z);

const approx = (actual, expected, tolerance = 1e-9) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${expected} +- ${tolerance}, got ${actual}`,
  );
};

function makeState(overrides = {}) {
  const base = {
    position: { x: 0, y: 5000, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    bank: 0,
  };
  return {
    ...base,
    ...overrides,
    position: { ...base.position, ...(overrides.position ?? {}) },
    velocity: { ...base.velocity, ...(overrides.velocity ?? {}) },
  };
}

function orbitPoint(surface, earth = EARTH) {
  return {
    x: earth.position.x + earth.radius + surface,
    y: earth.position.y,
    z: earth.position.z,
  };
}

function playing(position, overrides = {}) {
  return {
    mode: 'playing',
    blocked: false,
    environment: 'orbit',
    position,
    failed: false,
    ...overrides,
  };
}

test('maju normal dibatasi SURFACE.maxSpeed setelah 200 langkah dt 0.05', () => {
  let state = makeState();
  for (let i = 0; i < 200; i += 1) {
    state = stepSurfaceFlight(state, { forward: 1 }, 0.05);
    assert.ok(speedOf(state) <= SURFACE.maxSpeed + 1e-6, `langkah ${i}: ${speedOf(state)}`);
  }
  const speed = speedOf(state);
  assert.ok(speed <= SURFACE.maxSpeed + 1e-6, `kecepatan ${speed}`);
  assert.ok(speed >= SURFACE.maxSpeed - 0.5, `mendekati maksimum: ${speed}`);
  assert.ok(state.position.z > 0, 'bergerak ke utara (+Z)');
});

test('boost dibatasi SURFACE.boostSpeed setelah 200 langkah dt 0.05', () => {
  let state = makeState();
  for (let i = 0; i < 200; i += 1) {
    state = stepSurfaceFlight(state, { forward: 1, boost: true }, 0.05);
    assert.ok(speedOf(state) <= SURFACE.boostSpeed + 1e-6, `langkah ${i}: ${speedOf(state)}`);
  }
  const speed = speedOf(state);
  assert.ok(speed <= SURFACE.boostSpeed + 1e-6, `kecepatan ${speed}`);
  assert.ok(speed >= SURFACE.boostSpeed - 0.5, `mendekati boost: ${speed}`);
});

test('mundur dibatasi SURFACE.reverseSpeed', () => {
  let state = makeState();
  for (let i = 0; i < 200; i += 1) {
    state = stepSurfaceFlight(state, { forward: -1 }, 0.05);
    assert.ok(speedOf(state) <= SURFACE.reverseSpeed + 1e-6, `langkah ${i}: ${speedOf(state)}`);
  }
  const speed = speedOf(state);
  assert.ok(speed <= SURFACE.reverseSpeed + 1e-6, `kecepatan ${speed}`);
  assert.ok(speed >= SURFACE.reverseSpeed - 0.5, `mendekati mundur maksimum: ${speed}`);
  assert.ok(state.position.z < 0, 'mundur bergerak ke selatan');
});

test('akselerasi dan redaman memakai SURFACE.acceleration dan SURFACE.damping', () => {
  const h = 0.02;
  const moved = stepSurfaceFlight(makeState(), { forward: 1 }, h);
  const expectedAccelerated = SURFACE.maxSpeed * (1 - Math.exp(-SURFACE.acceleration * h));
  approx(moved.velocity.z, expectedAccelerated, 1e-9);
  approx(moved.velocity.x, 0, 1e-12);
  approx(moved.velocity.y, 0, 1e-12);

  const moving = makeState({ velocity: { x: 0, y: 0, z: 80 } });
  const coasted = stepSurfaceFlight(moving, {}, h);
  const expectedDecayed = 80 * Math.exp(-SURFACE.damping * h);
  approx(coasted.velocity.z, expectedDecayed, 1e-9);
});

test('pitch dijepit ke LIMITS.pitchLimit', () => {
  const up = stepSurfaceFlight(makeState(), { pitchDelta: 10 }, DT);
  assert.equal(up.pitch, LIMITS.pitchLimit);
  const down = stepSurfaceFlight(makeState(), { pitchDelta: -10 }, DT);
  assert.equal(down.pitch, -LIMITS.pitchLimit);

  let state = makeState();
  for (let i = 0; i < 60; i += 1) {
    state = stepSurfaceFlight(state, { pitchDelta: i % 2 === 0 ? 5 : -5 }, DT);
    assert.ok(Math.abs(state.pitch) <= LIMITS.pitchLimit + 1e-9, `pitch ${state.pitch}`);
  }
});

test('bank tetap dalam batas LIMITS.bankMax', () => {
  const rightTurn = stepSurfaceFlight(makeState(), { yawDelta: -0.2 }, DT);
  assert.ok(rightTurn.bank > 0, `bank ${rightTurn.bank}`);

  const strafe = stepSurfaceFlight(makeState(), { strafe: 1 }, DT);
  assert.ok(strafe.bank > 0, `bank ${strafe.bank}`);

  let state = makeState();
  for (let i = 0; i < 160; i += 1) {
    state = stepSurfaceFlight(state, { yawDelta: i % 2 === 0 ? -0.5 : 0.5, strafe: 1 }, DT);
    assert.ok(Math.abs(state.bank) <= LIMITS.bankMax + 1e-9, `bank ${state.bank}`);
  }
});

test('heightAt datar 30 menjepit posisi ke 39 dan menghapus kecepatan turun', () => {
  const heightAt = () => 30;
  const state = makeState({
    position: { x: 10, y: 20, z: -5 },
    velocity: { x: 0, y: -10, z: 0 },
  });
  const snapshot = JSON.stringify(state);
  const result = stepSurfaceFlight(state, {}, DT, heightAt);

  assert.equal(result.position.y, 30 + SURFACE.collisionHeight);
  assert.equal(result.velocity.y, 0);
  assert.equal(result.collided, true);
  assert.equal(JSON.stringify(state), snapshot);
});

test('heightAt -50 di bawah laut dijepit ke SURFACE.seaLevel + 9', () => {
  const heightAt = () => -50;
  const state = makeState({
    position: { x: 0, y: 8, z: 0 },
    velocity: { x: 0, y: -5, z: 0 },
  });
  const result = stepSurfaceFlight(state, {}, DT, heightAt);

  assert.equal(result.position.y, SURFACE.seaLevel + SURFACE.collisionHeight);
  assert.equal(result.velocity.y, 0);
  assert.equal(result.collided, true);
});

test('pesawat tinggi yang turun mendarat di lantai 39 dengan collided true', () => {
  const heightAt = () => 30;
  let state = makeState({
    position: { x: 0, y: 100, z: 0 },
    velocity: { x: 0, y: -100, z: 0 },
  });
  let landed = null;
  for (let i = 0; i < 60; i += 1) {
    state = stepSurfaceFlight(state, { vertical: -1 }, 0.05, heightAt);
    if (state.collided) {
      landed = state;
      break;
    }
  }
  assert.ok(landed, 'harus menyentuh lantai');
  assert.equal(landed.position.y, 39);
  assert.equal(landed.velocity.y, 0);
  assert.equal(landed.collided, true);

  const stay = stepSurfaceFlight(landed, { vertical: -1 }, 0.05, heightAt);
  assert.equal(stay.position.y, 39);
  assert.equal(stay.velocity.y, 0);
  assert.equal(stay.collided, true);
});

test('heightAt tidak pernah menerima koordinat non-finite', () => {
  const calls = [];
  const heightAt = (x, z) => {
    calls.push([x, z]);
    return 30;
  };
  const state = makeState({
    position: { x: NaN, y: 50, z: Infinity },
    velocity: { x: NaN, y: -5, z: NaN },
    yaw: NaN,
    pitch: NaN,
    bank: NaN,
  });
  const result = stepSurfaceFlight(
    state,
    { forward: 1, yawDelta: NaN, boost: undefined, strafe: Infinity },
    0.05,
    heightAt,
  );

  for (const [x, z] of calls) {
    assert.ok(Number.isFinite(x), `x ${x}`);
    assert.ok(Number.isFinite(z), `z ${z}`);
  }
  assert.ok(Number.isFinite(result.position.x));
  assert.ok(Number.isFinite(result.position.y));
  assert.ok(Number.isFinite(result.position.z));
  assert.ok(Number.isFinite(result.velocity.x));
  assert.ok(Number.isFinite(result.velocity.y));
  assert.ok(Number.isFinite(result.velocity.z));
  assert.ok(Number.isFinite(result.yaw));
  assert.ok(Number.isFinite(result.pitch));
  assert.ok(Number.isFinite(result.bank));
});

test('heightAt yang mengembalikan non-finite diperlakukan sebagai permukaan laut', () => {
  const state = makeState({
    position: { x: 0, y: 1, z: 0 },
    velocity: { x: 0, y: -1, z: 0 },
  });
  const result = stepSurfaceFlight(state, {}, DT, () => Number.NaN);
  assert.equal(result.position.y, SURFACE.seaLevel + SURFACE.collisionHeight);
  assert.equal(result.velocity.y, 0);
  assert.equal(result.collided, true);
});

test('createSurfaceFlightState(createTerrain()) memakai spawn dan tinggi terrain', () => {
  const terrain = createTerrain();
  const spawn = SURFACE.spawn;
  const ground = terrain.heightAt(spawn.x, spawn.z);
  assert.ok(ground > SURFACE.seaLevel, `tanah spawn ${ground}`);

  const state = createSurfaceFlightState(terrain);
  assert.equal(state.position.x, spawn.x);
  assert.equal(state.position.z, spawn.z);
  approx(state.position.y, ground + spawn.heightOffset, 1e-9);
  assert.ok(state.position.y > ground, 'di atas daratan');
  assert.ok(state.position.y > SURFACE.seaLevel, 'di atas permukaan laut');
  assert.deepEqual(state.velocity, { x: 0, y: 0, z: 0 });
  assert.equal(state.yaw, spawn.yaw);
  assert.equal(state.pitch, spawn.pitch);
  assert.equal(state.bank, 0);
});

test('createSurfaceFlightState menjaga spawn di atas permukaan laut untuk terrain rendah', () => {
  const low = createSurfaceFlightState({ heightAt: () => -50 });
  approx(low.position.y, SURFACE.seaLevel + SURFACE.spawn.heightOffset, 1e-9);

  const invalid = createSurfaceFlightState({ heightAt: () => Number.NaN });
  approx(invalid.position.y, SURFACE.seaLevel + SURFACE.spawn.heightOffset, 1e-9);
});

test('shouldEnterSurface memicu di dalam dan pada radius 260, bukan di luarnya', () => {
  assert.equal(surfaceDistance(orbitPoint(260), EARTH), 260);
  assert.equal(shouldEnterSurface(playing(orbitPoint(259.9))), true);
  assert.equal(shouldEnterSurface(playing(orbitPoint(260))), true);
  assert.equal(shouldEnterSurface(playing(orbitPoint(260.1))), false);
  assert.equal(shouldEnterSurface(playing(orbitPoint(0))), true);
});

test('shouldEnterSurface menolak overlay, blocked, surface, failed, dan posisi tidak valid', () => {
  const inside = orbitPoint(100);
  assert.equal(shouldEnterSurface(playing(inside, { mode: 'paused' })), false);
  assert.equal(shouldEnterSurface(playing(inside, { mode: 'start' })), false);
  assert.equal(shouldEnterSurface(playing(inside, { mode: 'info' })), false);
  assert.equal(shouldEnterSurface(playing(inside, { blocked: true })), false);
  assert.equal(shouldEnterSurface(playing(inside, { environment: 'surface' })), false);
  assert.equal(shouldEnterSurface(playing(inside, { failed: true })), false);
  assert.equal(shouldEnterSurface(playing(inside, { failed: false })), true);
  assert.equal(shouldEnterSurface(), false);
  assert.equal(shouldEnterSurface({ mode: 'playing', blocked: false }), false);
  assert.equal(shouldEnterSurface(playing(null)), false);
  assert.equal(shouldEnterSurface(playing({ x: NaN, y: EARTH.position.y, z: EARTH.position.z })), false);
  assert.equal(
    shouldEnterSurface(playing({ x: Infinity, y: EARTH.position.y, z: EARTH.position.z })),
    false,
  );
  assert.equal(shouldEnterSurface({ mode: 'playing', blocked: false, position: inside }), true);
});

test('shouldEnterSurface memakai earth kustom jika diberikan', () => {
  const miniEarth = { radius: 10, position: { x: 0, y: 0, z: 0 } };
  assert.equal(
    shouldEnterSurface({
      mode: 'playing',
      blocked: false,
      environment: 'orbit',
      position: { x: 10 + 259, y: 0, z: 0 },
      earth: miniEarth,
    }),
    true,
  );
  assert.equal(
    shouldEnterSurface({
      mode: 'playing',
      blocked: false,
      environment: 'orbit',
      position: { x: 10 + 261, y: 0, z: 0 },
      earth: miniEarth,
    }),
    false,
  );
});

test('hasExitedTrigger true di 360, false di 100, dan defensif untuk posisi tidak valid', () => {
  assert.equal(hasExitedTrigger(orbitPoint(360)), true);
  assert.equal(hasExitedTrigger(orbitPoint(100)), false);
  assert.equal(hasExitedTrigger(orbitPoint(260)), false);
  assert.equal(hasExitedTrigger(orbitPoint(260.1)), true);
  assert.equal(hasExitedTrigger(null), false);
  assert.equal(hasExitedTrigger({ x: NaN, y: EARTH.position.y, z: EARTH.position.z }), false);

  const miniEarth = { radius: 10, position: { x: 0, y: 0, z: 0 } };
  assert.equal(
    hasExitedTrigger({ x: 10 + EARTH_APPROACH.triggerRadius + 1, y: 0, z: 0 }, miniEarth),
    true,
  );
});

test('computeOrbitReturnPosition mempertahankan arah radial dan jarak 360 dari permukaan', () => {
  const origin = EARTH.position;
  const offset = { x: 300, y: 400, z: 1200 };
  const length = Math.hypot(offset.x, offset.y, offset.z);
  const position = {
    x: origin.x + offset.x,
    y: origin.y + offset.y,
    z: origin.z + offset.z,
  };
  const snapshotPosition = JSON.stringify(position);
  const snapshotEarth = JSON.stringify(EARTH);

  const result = computeOrbitReturnPosition(position);
  const rx = result.x - origin.x;
  const ry = result.y - origin.y;
  const rz = result.z - origin.z;
  const distance = Math.hypot(rx, ry, rz);
  approx(distance, EARTH.radius + EARTH_APPROACH.returnRadius, 0.01);
  approx(rx / distance, offset.x / length, 1e-9);
  approx(ry / distance, offset.y / length, 1e-9);
  approx(rz / distance, offset.z / length, 1e-9);
  assert.notEqual(result, position);
  assert.notEqual(result, EARTH.position);
  assert.equal(JSON.stringify(position), snapshotPosition);
  assert.equal(JSON.stringify(EARTH), snapshotEarth);
});

test('posisi tepat di pusat Bumi memakai arah radial (0, 1, 0) tanpa NaN', () => {
  const origin = EARTH.position;
  const result = computeOrbitReturnPosition({ x: origin.x, y: origin.y, z: origin.z });
  assert.ok(Number.isFinite(result.x), `x ${result.x}`);
  assert.ok(Number.isFinite(result.y), `y ${result.y}`);
  assert.ok(Number.isFinite(result.z), `z ${result.z}`);
  approx(result.x, origin.x, 0);
  approx(result.y, origin.y + EARTH.radius + EARTH_APPROACH.returnRadius, 1e-9);
  approx(result.z, origin.z, 0);
});

test('createOrbitReturnState membuat state orbit baru tanpa memutasi masukan', () => {
  const origin = EARTH.position;
  const offset = { x: -300, y: 200, z: 600 };
  const length = Math.hypot(offset.x, offset.y, offset.z);
  const state = {
    position: {
      x: origin.x + offset.x,
      y: origin.y + offset.y,
      z: origin.z + offset.z,
    },
    velocity: { x: 12, y: -3, z: 7 },
    yaw: 1.25,
    pitch: -0.35,
    bank: 0.22,
  };
  const snapshotState = JSON.stringify(state);
  const snapshotEarth = JSON.stringify(EARTH);

  const result = createOrbitReturnState(state);
  assert.notEqual(result, state);
  assert.notEqual(result.position, state.position);
  assert.notEqual(result.velocity, state.velocity);
  const rx = result.position.x - origin.x;
  const ry = result.position.y - origin.y;
  const rz = result.position.z - origin.z;
  const distance = Math.hypot(rx, ry, rz);
  approx(distance, EARTH.radius + EARTH_APPROACH.returnRadius, 0.01);
  approx(rx / distance, offset.x / length, 1e-9);
  approx(ry / distance, offset.y / length, 1e-9);
  approx(rz / distance, offset.z / length, 1e-9);
  assert.deepEqual(result.velocity, { x: 0, y: 0, z: 0 });
  assert.equal(result.yaw, state.yaw);
  assert.equal(result.pitch, state.pitch);
  assert.equal(result.bank, 0);
  assert.equal(JSON.stringify(state), snapshotState);
  assert.equal(JSON.stringify(EARTH), snapshotEarth);
});

test('createOrbitReturnState di pusat Bumi menghasilkan posisi finite', () => {
  const origin = EARTH.position;
  const result = createOrbitReturnState({
    position: { x: origin.x, y: origin.y, z: origin.z },
    velocity: { x: 1, y: 2, z: 3 },
    yaw: 0.5,
    pitch: 0.1,
    bank: 0.2,
  });
  assert.ok(Number.isFinite(result.position.x));
  assert.ok(Number.isFinite(result.position.y));
  assert.ok(Number.isFinite(result.position.z));
  approx(result.position.x, origin.x, 0);
  approx(result.position.y, origin.y + EARTH.radius + EARTH_APPROACH.returnRadius, 1e-9);
  approx(result.position.z, origin.z, 0);
  assert.deepEqual(result.velocity, { x: 0, y: 0, z: 0 });
  assert.equal(result.yaw, 0.5);
  assert.equal(result.pitch, 0.1);
  assert.equal(result.bank, 0);
});
