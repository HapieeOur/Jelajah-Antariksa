import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, WORLD } from '../../js/config.js';
import {
  createFlightState,
  forwardVector,
  rightVector,
  stepFlight,
} from '../../js/flight.js';

const DT = 1 / 60;
const speedOf = (state) => Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z);

function run(state, input, seconds, bodies = []) {
  let current = state;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) {
    current = stepFlight(current, input, DT, bodies);
  }
  return current;
}

const approx = (actual, expected, tolerance = 1e-9) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${expected} ± ${tolerance}, got ${actual}`,
  );
};

test('createFlightState menyalin spawn dan tidak berbagi referensi', () => {
  const state = createFlightState();
  assert.deepEqual(state.position, WORLD.spawn);
  assert.notEqual(state.position, WORLD.spawn);
  assert.deepEqual(state.velocity, { x: 0, y: 0, z: 0 });
  assert.equal(state.yaw, WORLD.spawnYaw);
  assert.equal(state.pitch, WORLD.spawnPitch);
  assert.equal(state.bank, 0);

  state.position.x = 1;
  assert.equal(WORLD.spawn.x, 6000);

  const custom = createFlightState({ x: 1, y: 2, z: 3 }, 0.5, -0.25);
  assert.deepEqual(custom.position, { x: 1, y: 2, z: 3 });
  assert.equal(custom.yaw, 0.5);
  assert.equal(custom.pitch, -0.25);
});

test('forwardVector dan rightVector mengikuti konvensi sumbu', () => {
  assert.deepEqual(forwardVector(0, 0), { x: 0, y: 0, z: 1 });

  const up = forwardVector(0, Math.PI / 2);
  approx(up.x, 0);
  approx(up.y, 1);
  approx(up.z, 0);

  assert.deepEqual(rightVector(0), { x: -1, y: 0, z: 0 });

  const rightTurned = rightVector(-Math.PI / 2);
  approx(rightTurned.x, 0);
  approx(rightTurned.y, 0);
  approx(rightTurned.z, -1);
});

test('maju normal mencapai kecepatan maksimum 320 tanpa melewatinya', () => {
  let state = createFlightState();
  for (let i = 0; i < 360; i += 1) {
    state = stepFlight(state, { forward: 1 }, DT);
    assert.ok(speedOf(state) <= LIMITS.maxNormalSpeed + 1e-6, `step ${i}: ${speedOf(state)}`);
  }
  const speed = speedOf(state);
  assert.ok(speed >= 315 && speed <= 320, `speed ${speed}`);
  assert.ok(state.position.z > WORLD.spawn.z, 'bergerak ke utara (+Z)');
});

test('boost mencapai kecepatan tinggi di bawah 900 dan strafe boost tetap dibatasi', () => {
  const boosted = run(createFlightState(), { forward: 1, boost: true }, 6);
  const boostSpeed = speedOf(boosted);
  assert.ok(boostSpeed >= 880 && boostSpeed <= 900, `boost ${boostSpeed}`);

  let held = createFlightState();
  held = { ...held, velocity: { x: 0, y: 0, z: 890 } };
  const one = stepFlight(held, { forward: 1, boost: true }, DT);
  assert.ok(speedOf(one) <= 900 + 1e-6);

  const strafed = run(createFlightState(), { strafe: 1, boost: true }, 6);
  assert.ok(speedOf(strafed) <= 900 + 1e-6);
  assert.ok(strafed.position.x < WORLD.spawn.x, 'strafe kanan bergerak ke -X');
});

test('mundur dibatasi kecepatan balik 160', () => {
  const reversed = run(createFlightState(), { forward: -1 }, 6);
  const speed = speedOf(reversed);
  assert.ok(speed <= LIMITS.reverseSpeed + 1e-6, `speed ${speed}`);
  assert.ok(speed >= 155, `mendekati 160: ${speed}`);
  assert.ok(reversed.position.z < WORLD.spawn.z, 'mundur bergerak ke selatan');
});

test('melepas input melambat perlahan dan posisi tetap berubah', () => {
  const moving = run(createFlightState(), { forward: 1 }, 6);
  const coasting = run(moving, {}, 5);
  assert.ok(speedOf(coasting) < 1, `speed ${speedOf(coasting)}`);
  assert.ok(speedOf(coasting) > 0, 'tidak langsung berhenti');
  assert.notEqual(coasting.position.z, moving.position.z);
});

test('yawDelta menambah yaw dan pitchDelta dijepit, tanpa memutasi state/input', () => {
  const initial = createFlightState();
  const input = { yawDelta: 0.2 };
  const snapshotState = JSON.stringify(initial);
  const snapshotInput = JSON.stringify(input);

  const turned = stepFlight(initial, input, DT);
  approx(turned.yaw, initial.yaw + 0.2);
  assert.equal(JSON.stringify(initial), snapshotState);
  assert.equal(JSON.stringify(input), snapshotInput);

  const pitchedUp = stepFlight(initial, { pitchDelta: 10 }, DT);
  assert.equal(pitchedUp.pitch, LIMITS.pitchLimit);
  const pitchedDown = stepFlight(initial, { pitchDelta: -10 }, DT);
  assert.equal(pitchedDown.pitch, -LIMITS.pitchLimit);
});

test('bank: belok kanan dan strafe ke kanan positif, selalu dalam ±0.38', () => {
  const rightTurn = stepFlight(createFlightState(), { yawDelta: -0.2 }, DT);
  assert.ok(rightTurn.bank > 0, `bank ${rightTurn.bank}`);

  const strafe = stepFlight(createFlightState(), { strafe: 1 }, DT);
  assert.ok(strafe.bank > 0, `bank ${strafe.bank}`);

  let state = createFlightState();
  for (let i = 0; i < 120; i += 1) {
    state = stepFlight(state, { yawDelta: i % 2 === 0 ? -0.5 : 0.5, strafe: 1 }, DT);
    assert.ok(Math.abs(state.bank) <= LIMITS.bankMax + 1e-9, `bank ${state.bank}`);
  }
});

test('tabrakan planet mendorong keluar, menghapus komponen ke dalam, mempertahankan tangensial', () => {
  const state = {
    position: { x: 161, y: 0, z: -25 / 60 },
    velocity: { x: -100, y: 0, z: 25 },
    yaw: 0,
    pitch: 0,
    bank: 0,
  };
  const snapshot = JSON.stringify(state);
  const bodies = [{ radius: 150, position: { x: 0, y: 0, z: 0 } }];
  const result = stepFlight(state, {}, DT, bodies);

  assert.equal(result.collided, true);
  assert.equal(JSON.stringify(state), snapshot);
  approx(result.position.x, 162, 1e-6);
  approx(result.position.y, 0, 1e-9);
  approx(result.position.z, 0, 0.02);
  approx(result.velocity.x, 0, 0.01);
  approx(result.velocity.z, 25, 1);
  approx(result.velocity.y, 0, 1e-9);
});

test('tabrakan Matahari radius 1600 didorong ke 1612', () => {
  const state = {
    position: { x: 1500, y: 0, z: -25 / 60 },
    velocity: { x: -100, y: 0, z: 25 },
    yaw: 0,
    pitch: 0,
    bank: 0,
  };
  const bodies = [{ radius: 1600, position: { x: 0, y: 0, z: 0 } }];
  const result = stepFlight(state, {}, DT, bodies);

  assert.equal(result.collided, true);
  approx(result.position.x, 1612, 1e-6);
  approx(result.position.y, 0, 1e-9);
  approx(result.position.z, 0, 0.02);
  approx(result.velocity.x, 0, 0.01);
  approx(result.velocity.z, 25, 1);
});

test('di luar batas tidak bertabrakan', () => {
  const state = {
    position: { x: 200, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    bank: 0,
  };
  const bodies = [{ radius: 150, position: { x: 0, y: 0, z: 0 } }];
  const result = stepFlight(state, {}, DT, bodies);
  assert.equal(result.collided, false);
  assert.equal(result.position.x, 200);
});

test('dt besar dijepit ke 0.05 dan input forward berlebih dijepit ke 1', () => {
  const state = {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 100, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    bank: 0,
  };
  const moved = stepFlight(state, {}, 10);
  assert.ok(
    moved.position.x - state.position.x <= 100 * 0.05 + 1e-6,
    `perpindahan ${moved.position.x}`,
  );
  assert.ok(moved.position.x > 0, 'tetap bergerak dalam batas dt');

  const pushed = run(createFlightState(), { forward: 99 }, 6);
  assert.ok(speedOf(pushed) <= LIMITS.maxNormalSpeed + 1e-6, `speed ${speedOf(pushed)}`);
});

test('input dengan field hilang atau undefined aman diproses', () => {
  const state = createFlightState();
  const result = stepFlight(state, { forward: undefined, boost: undefined }, DT);
  assert.deepEqual(result.position, state.position);
  assert.deepEqual(result.velocity, state.velocity);
  assert.equal(result.collided, false);
});
