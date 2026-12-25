import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLANETS, SUN } from '../../js/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const TEXTURE_FILES = [
  'sun.jpg',
  'mercury.jpg',
  'venus.jpg',
  'earth.jpg',
  'mars.jpg',
  'jupiter.jpg',
  'saturn.jpg',
  'saturn-ring.png',
  'uranus.jpg',
  'neptune.jpg',
  'earth_day_4k.jpg',
  'earth_topo_2k.jpg',
  'earth_clouds_2k.jpg',
];

const COMMONS_FILES = {
  'sun.jpg': 'Solarsystemscope_texture_2k_sun.jpg',
  'mercury.jpg': 'Solarsystemscope_texture_2k_mercury.jpg',
  'venus.jpg': 'Solarsystemscope_texture_2k_venus_atmosphere.jpg',
  'earth.jpg': 'Solarsystemscope_texture_2k_earth_daymap.jpg',
  'mars.jpg': 'Solarsystemscope_texture_2k_mars.jpg',
  'jupiter.jpg': 'Solarsystemscope_texture_2k_jupiter.jpg',
  'saturn.jpg': 'Solarsystemscope_texture_2k_saturn.jpg',
  'saturn-ring.png': 'Solarsystemscope_texture_2k_saturn_ring_alpha.png',
  'uranus.jpg': 'Solarsystemscope_texture_2k_uranus.jpg',
  'neptune.jpg': 'Solarsystemscope_texture_2k_neptune.jpg',
};

const NASA_OVERVIEW_URLS = [
  'https://science.nasa.gov/mercury/',
  'https://science.nasa.gov/venus/',
  'https://science.nasa.gov/solar-system/planets/earth/',
  'https://science.nasa.gov/mars/',
  'https://science.nasa.gov/jupiter/',
  'https://science.nasa.gov/saturn/',
  'https://science.nasa.gov/uranus/',
  'https://science.nasa.gov/neptune/',
];

const FACT_KEYS = ['diameter', 'distanceFromSun', 'dayLength', 'yearLength'];

test('CREDITS.md mencantumkan semua tekstur, atribusi, dan fakta NASA', () => {
  const creditsPath = path.join(ROOT, 'CREDITS.md');
  assert.ok(fs.existsSync(creditsPath), 'CREDITS.md harus ada');
  const credits = fs.readFileSync(creditsPath, 'utf8');

  assert.ok(!credits.includes('TBD'), 'CREDITS.md tidak boleh berisi TBD');
  assert.ok(!credits.includes('TODO'), 'CREDITS.md tidak boleh berisi TODO');

  for (const file of TEXTURE_FILES) {
    assert.ok(credits.includes(file), `nama file ${file} muncul di CREDITS.md`);
  }

  const configTextures = [...PLANETS.map((planet) => planet.texture), SUN.texture].concat(
    PLANETS.filter((planet) => planet.ring).map((planet) => planet.ring.texture),
  );
  for (const texture of configTextures) {
    assert.ok(TEXTURE_FILES.includes(texture), `${texture} terdaftar di TEXTURE_FILES`);
    assert.ok(credits.includes(texture), `${texture} muncul di CREDITS.md`);
  }

  for (const file of Object.keys(COMMONS_FILES)) {
    const commonsName = COMMONS_FILES[file];
    const pageUrl = `https://commons.wikimedia.org/wiki/File:${commonsName}`;
    assert.ok(credits.includes(pageUrl), `URL Commons ${pageUrl} ada`);
  }

  assert.ok(credits.includes('Solar System Scope'));
  assert.ok(credits.includes('https://www.solarsystemscope.com/textures/'));
  assert.ok(credits.includes('CC BY 4.0'));
  assert.ok(credits.includes('https://creativecommons.org/licenses/by/4.0/'));
  assert.ok(credits.includes('https://nssdc.gsfc.nasa.gov/planetary/factsheet/'));

  assert.ok(credits.includes('Quaternius'));
  assert.ok(credits.includes('Ultimate Spaceships Pack'));
  assert.ok(credits.includes('CC0 1.0'));
  assert.ok(credits.includes('https://quaternius.com/packs/ultimatespaceships.html'));
  assert.ok(credits.includes('https://opengameart.org/content/lowpoly-spaceships-pack'));
  assert.ok(credits.includes('omen.obj'));
  assert.ok(credits.includes('omen.jpg'));
  assert.ok(credits.includes('challenger.obj'));
  assert.ok(credits.includes('challenger.jpg'));
  assert.ok(credits.includes('striker.obj'));
  assert.ok(credits.includes('striker.jpg'));

  assert.ok(credits.includes('earth_day_4k.jpg'));
  assert.ok(credits.includes('earth_topo_2k.jpg'));
  assert.ok(credits.includes('earth_clouds_2k.jpg'));
  assert.ok(credits.includes('NASA Blue Marble'));
  assert.ok(credits.includes('gebco_08_rev_elev_5400x2700.jpg'));
  assert.ok(credits.includes('Domain publik'));
  assert.match(credits, /2048[^.\n]{0,30}1024[^.\n]{0,60}JPEG kualitas 82/i);
  assert.match(credits, /earth\.jpg[^.\n]{0,80}(boot|fallback)/i);

  for (const url of NASA_OVERVIEW_URLS) {
    assert.ok(credits.includes(url), `URL NASA ${url} ada`);
  }

  for (const planet of PLANETS) {
    for (const key of FACT_KEYS) {
      const value = planet.facts[key];
      assert.equal(typeof value, 'string');
      assert.ok(value.length > 0, `${planet.id}.facts.${key} terisi`);
      assert.ok(credits.includes(value), `fakta ${planet.id}.${key} "${value}" ada verbatim`);
    }
  }

  const textureDir = path.join(ROOT, 'assets', 'textures');
  const files = fs.readdirSync(textureDir).sort();
  assert.deepEqual(files, [...TEXTURE_FILES].sort());
  for (const file of files) {
    const size = fs.statSync(path.join(textureDir, file)).size;
    assert.ok(size >= 1024, `${file} berukuran ≥ 1 KB (${size})`);
  }
});
