import test from 'node:test';
import assert from 'node:assert/strict';

import { SURFACE } from '../../js/config.js';
import { TERRAIN_SEED, createTerrain } from '../../js/terrain.js';

test('createTerrain deterministik untuk seed dan input yang sama', () => {
  const first = createTerrain();
  const second = createTerrain();

  assert.deepEqual(first.heights, second.heights);
  assert.deepEqual(first.colors, second.colors);
});

test('seed berbeda menghasilkan heights berbeda', () => {
  const base = createTerrain();
  const other = createTerrain({ seed: TERRAIN_SEED + 1 });

  assert.equal(base.seed, TERRAIN_SEED);
  assert.notDeepEqual(base.heights, other.heights);
});

test('bentuk grid, metadata, dan tipe array sesuai kontrak', () => {
  const terrain = createTerrain();

  assert.equal(terrain.size, SURFACE.worldSize);
  assert.equal(terrain.segments, SURFACE.gridSegments);
  assert.ok(terrain.heights instanceof Float32Array);
  assert.ok(terrain.colors instanceof Float32Array);
  assert.equal(terrain.heights.length, 221 * 221);
  assert.equal(terrain.colors.length, terrain.heights.length * 3);
});

test('rentang tinggi: laut dalam di bawah 0 dan puncak antara 520 dan 600', () => {
  const terrain = createTerrain();

  assert.ok(terrain.minHeight < 0);
  assert.ok(terrain.maxHeight >= 520 && terrain.maxHeight <= 600);
  assert.ok(terrain.heightAt(0, 0) >= 510);
});

test('keempat sudut dunia berada di bawah permukaan laut', () => {
  const terrain = createTerrain();
  const half = terrain.size / 2;

  assert.ok(terrain.heightAt(-half, -half) < 0);
  assert.ok(terrain.heightAt(half, -half) < 0);
  assert.ok(terrain.heightAt(-half, half) < 0);
  assert.ok(terrain.heightAt(half, half) < 0);
});

test('titik spawn berada di daratan rendah', () => {
  const terrain = createTerrain();
  const height = terrain.heightAt(SURFACE.spawn.x, SURFACE.spawn.z);

  assert.ok(height >= 5 && height <= 140, `tinggi spawn ${height} di luar 5..140`);
});

test('heightAt di luar grid memakai nilai tepi laut', () => {
  const terrain = createTerrain();

  assert.ok(terrain.heightAt(99999, 99999) < 0);
});

test('warna vertex 0..1 dan tidak ada salju putih', () => {
  const terrain = createTerrain();
  let maxChannel = 0;
  let minChannel = 1;
  let maxR = 0;
  let maxG = 0;
  let maxB = 0;

  for (let i = 0; i < terrain.colors.length; i += 1) {
    const value = terrain.colors[i];
    assert.ok(Number.isFinite(value));
    if (value < minChannel) minChannel = value;
    if (value > maxChannel) maxChannel = value;
    if (i % 3 === 0 && value > maxR) maxR = value;
    if (i % 3 === 1 && value > maxG) maxG = value;
    if (i % 3 === 2 && value > maxB) maxB = value;
  }

  assert.ok(minChannel >= 0 && maxChannel <= 1);
  assert.ok(maxChannel < 0.8, `kanal warna maksimum ${maxChannel} harus di bawah 0,8`);
  assert.ok(maxR < 0.8 && maxG < 0.8 && maxB < 0.8);
});

test('heightAt selalu mengembalikan nilai di antara minHeight dan maxHeight', () => {
  const terrain = createTerrain();
  const samples = [
    [0, 0],
    [SURFACE.spawn.x, SURFACE.spawn.z],
    [-880, 380],
    [820, -520],
    [-2600, 2600],
    [2600, -2600],
    [99999, 99999],
    [-99999, -99999],
    [123.45, -678.9],
    [0, -2600],
  ];

  for (const [x, z] of samples) {
    const height = terrain.heightAt(x, z);
    assert.ok(Number.isFinite(height));
    assert.ok(height >= terrain.minHeight && height <= terrain.maxHeight);
  }
});
