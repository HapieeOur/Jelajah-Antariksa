import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHIPS } from '../../js/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHIPS_DIR = path.join(ROOT, 'assets', 'ships');
const TEXTURES_DIR = path.join(ROOT, 'assets', 'textures');

const EXPECTED_MODELS = {
  omen: { id: 'ship_01', width: 9.2, height: 2.26, length: 9.06 },
  challenger: { id: 'ship_02', width: 8.93, height: 2.57, length: 8.65 },
  striker: { id: 'ship_03', width: 5.78, height: 3.08, length: 9.69 },
};

const EARTH_DETAIL_TEXTURES = {
  'earth_day_4k.jpg': { width: 4096, height: 2048 },
  'earth_topo_2k.jpg': { width: 2048, height: 1024 },
  'earth_clouds_2k.jpg': { width: 2048, height: 1024 },
};

function jpegSize(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.equal(buf[0], 0xff, `${path.basename(filePath)} marker SOI`);
  assert.equal(buf[1], 0xd8, `${path.basename(filePath)} marker SOI`);
  let offset = 2;
  while (offset < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (buf[offset] === 0xff) offset += 1;
    const marker = buf[offset];
    offset += 1;
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }
    const length = buf.readUInt16BE(offset);
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      return {
        height: buf.readUInt16BE(offset + 3),
        width: buf.readUInt16BE(offset + 5),
      };
    }
    offset += length;
  }
  throw new Error(`marker SOF tidak ditemukan di ${path.basename(filePath)}`);
}

function objBounds(filePath) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let vertexCount = 0;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    if (!/^v\s+/.test(line)) continue;
    const parts = line.trim().split(/\s+/);
    const x = Number(parts[1]);
    const y = Number(parts[2]);
    const z = Number(parts[3]);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `vertex valid: ${line}`);
    const coords = [x, y, z];
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i], coords[i]);
      max[i] = Math.max(max[i], coords[i]);
    }
    vertexCount += 1;
  }
  assert.ok(vertexCount > 0, `${path.basename(filePath)} memiliki vertex`);
  return {
    width: max[0] - min[0],
    height: max[1] - min[1],
    length: max[2] - min[2],
  };
}

test('berkas OBJ dan JPEG tiap kapal ada dengan ukuran dan dimensi wajar', () => {
  assert.equal(SHIPS.length, 3);
  for (const ship of SHIPS) {
    assert.ok(ship.model, `${ship.id} memiliki metadata model`);
    const objPath = path.join(SHIPS_DIR, ship.model.obj);
    const texturePath = path.join(SHIPS_DIR, ship.model.texture);
    assert.ok(fs.existsSync(objPath), `${ship.model.obj} ada`);
    assert.ok(fs.existsSync(texturePath), `${ship.model.texture} ada`);

    const objSize = fs.statSync(objPath).size;
    assert.ok(objSize >= 50000 && objSize <= 600000, `${ship.model.obj} ukuran ${objSize}`);
    const textureSize = fs.statSync(texturePath).size;
    assert.ok(
      textureSize >= 100000 && textureSize <= 300000,
      `${ship.model.texture} ukuran ${textureSize}`,
    );

    const dims = jpegSize(texturePath);
    assert.deepEqual(dims, { width: 1024, height: 1024 }, `${ship.model.texture} 1024x1024`);
  }
});

test('bounding box OBJ setelah skala berada dalam rentang dan nilai terverifikasi', () => {
  for (const ship of SHIPS) {
    const expected = EXPECTED_MODELS[ship.model.obj.replace(/\.obj$/, '')];
    assert.ok(expected, `harapan untuk ${ship.model.obj}`);
    assert.equal(ship.id, expected.id);

    const bounds = objBounds(path.join(SHIPS_DIR, ship.model.obj));
    const width = bounds.width * ship.model.scale;
    const height = bounds.height * ship.model.scale;
    const length = bounds.length * ship.model.scale;

    assert.ok(width >= 5.5 && width <= 9.5, `${ship.id} lebar ${width}`);
    assert.ok(height >= 2.0 && height <= 3.3, `${ship.id} tinggi ${height}`);
    assert.ok(length >= 8.5 && length <= 10.0, `${ship.id} panjang ${length}`);

    assert.ok(Math.abs(width - expected.width) <= 0.05, `${ship.id} lebar ${width} vs ${expected.width}`);
    assert.ok(
      Math.abs(height - expected.height) <= 0.05,
      `${ship.id} tinggi ${height} vs ${expected.height}`,
    );
    assert.ok(
      Math.abs(length - expected.length) <= 0.05,
      `${ship.id} panjang ${length} vs ${expected.length}`,
    );
  }
});

test('total byte semua tekstur di bawah 2.500.000 dan tekstur Bumi baru sesuai dimensi', () => {
  const files = fs.readdirSync(TEXTURES_DIR);
  const total = files.reduce((sum, file) => sum + fs.statSync(path.join(TEXTURES_DIR, file)).size, 0);
  assert.ok(total < 2500000, `total tekstur ${total} byte`);

  for (const [file, expected] of Object.entries(EARTH_DETAIL_TEXTURES)) {
    const filePath = path.join(TEXTURES_DIR, file);
    assert.ok(fs.existsSync(filePath), `${file} ada`);
    assert.ok(fs.statSync(filePath).size >= 1024, `${file} berukuran wajar`);
    assert.deepEqual(jpegSize(filePath), expected, `${file} dimensi`);
  }
});

test('CREDITS.md memuat atribusi kapal Quaternius dan tekstur Bumi baru', () => {
  const credits = fs.readFileSync(path.join(ROOT, 'CREDITS.md'), 'utf8');
  const required = [
    'Quaternius',
    'Ultimate Spaceships Pack',
    'CC0',
    'https://quaternius.com/packs/ultimatespaceships.html',
    'https://opengameart.org/content/lowpoly-spaceships-pack',
    'earth_day_4k.jpg',
    'earth_topo_2k.jpg',
    'earth_clouds_2k.jpg',
    'NASA Blue Marble',
    'gebco_08_rev_elev_5400x2700.jpg',
    'Solar System Scope',
  ];
  for (const text of required) {
    assert.ok(credits.includes(text), `CREDITS.md memuat "${text}"`);
  }
  assert.match(credits, /2048[^.\n]{0,30}1024[^.\n]{0,60}JPEG kualitas 82/i);
  assert.ok(!/[\u2013\u2014]/.test(credits), 'CREDITS.md tanpa em dash atau en dash');
});
