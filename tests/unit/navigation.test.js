import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANETS, WORLD } from '../../js/config.js';
import {
  compassHeading,
  distance3,
  formatHeading,
  formatKm,
  formatNumber,
  nearestPlanet,
  relativeBearing,
  surfaceDistance,
} from '../../js/navigation.js';

test('distance3 dan surfaceDistance menghitung jarak dan menjepit di nol', () => {
  assert.equal(distance3({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 }), 5);
  assert.equal(
    surfaceDistance({ x: 200, y: 0, z: 0 }, { radius: 150, position: { x: 0, y: 0, z: 0 } }),
    50,
  );
  assert.equal(
    surfaceDistance({ x: 10, y: 0, z: 0 }, { radius: 150, position: { x: 0, y: 0, z: 0 } }),
    0,
  );
});

test('nearestPlanet dari spawn adalah Bumi dengan jarak sesuai nilai dunia', () => {
  const nearest = nearestPlanet(WORLD.spawn, PLANETS);
  assert.equal(nearest.planet.id, 'earth');
  assert.ok(Math.abs(nearest.centerDistance - 1208.3) <= 0.2, `pusat ${nearest.centerDistance}`);
  assert.ok(
    Math.abs(nearest.surfaceDistance - 1058.3) <= 0.2,
    `permukaan ${nearest.surfaceDistance}`,
  );
});

test('compassHeading memetakan arah hadap ke 0..<360 dengan +Z=0 dan -X=90', () => {
  assert.equal(compassHeading(0), 0);
  assert.equal(compassHeading(-Math.PI / 2), 90);
  assert.equal(compassHeading(-Math.PI), 180);
  assert.equal(compassHeading((-3 * Math.PI) / 2), 270);
  assert.equal(compassHeading(Math.PI / 2), 270);
  for (const yaw of [-100, -7, -Math.PI, 0, 0.001, 1, Math.PI, 12]) {
    const heading = compassHeading(yaw);
    assert.ok(heading >= 0 && heading < 360, `${yaw} → ${heading}`);
  }
});

test('relativeBearing: kanan positif, kiri negatif, belakang 180, utara 0', () => {
  const from = { x: 0, y: 0, z: 0 };
  assert.equal(relativeBearing(from, 0, { x: -10, y: 0, z: 0 }), 90);
  assert.equal(relativeBearing(from, 0, { x: 10, y: 0, z: 0 }), -90);
  assert.equal(relativeBearing(from, 0, { x: 0, y: 0, z: -10 }), 180);
  assert.equal(relativeBearing(from, 0, { x: 0, y: 0, z: 10 }), 0);
  assert.equal(relativeBearing(from, 0, { x: -10, y: 500, z: 0 }), 90);
  assert.equal(relativeBearing({ x: 5, y: 2, z: 7 }, 0, { x: 5 - 10, y: -100, z: 7 }), 90);
});

test('formatNumber, formatKm, dan formatHeading memakai format Indonesia', () => {
  assert.equal(formatNumber(1234.5, 1), '1.234,5');
  assert.equal(formatNumber(-300, 0), '-300');
  assert.equal(formatKm(1208.3, 0), '1.208 km');
  assert.equal(formatHeading(45), '045°');
  assert.equal(formatHeading(0), '000°');
  assert.equal(formatHeading(359.7), '000°');
  assert.equal(formatHeading(90.2), '090°');
});
