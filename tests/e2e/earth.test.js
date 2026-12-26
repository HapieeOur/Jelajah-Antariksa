import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EARTH, EARTH_APPROACH, PLANETS, SURFACE, WORLD } from '../../js/config.js';
import { launchBrowser, startServer, waitForStart } from './helpers.js';

const ARTIFACTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../artifacts');
const VIEWPORT = { width: 1280, height: 800 };
const MOBILE_CONTEXT = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const SURFACE_NOTE =
  'Pesawat sedang berada di atmosfer Bumi. Pilih Kembali ke Orbit untuk kembali ke luar angkasa.';
const ENTER_BUTTON_TEXT = /masuk|atmosfer|permukaan/i;

const EARTH_REF = PLANETS.find((planet) => planet.id === 'earth');
const EARTH_CENTER = EARTH_REF.position;
const NEAR_EARTH = {
  x: EARTH_CENTER.x,
  y: EARTH_CENTER.y,
  z: EARTH_CENTER.z + EARTH.radius + 180,
};
const ORBIT_RETURN = {
  x: EARTH_CENTER.x,
  y: EARTH_CENTER.y,
  z: EARTH_CENTER.z + EARTH.radius + EARTH_APPROACH.returnRadius,
};

let server;
let browser;

before(async () => {
  server = await startServer();
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function withEarthPage(
  fn,
  {
    viewport = VIEWPORT,
    contextOptions = {},
    initScripts = [],
    routes = [],
    cleanup = null,
  } = {},
) {
  const context = await browser.newContext({ viewport, ...contextOptions });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });
  try {
    for (const { script, arg } of initScripts) {
      await page.addInitScript(script, arg);
    }
    for (const { pattern, handler } of routes) {
      await page.route(pattern, handler);
    }
    return await fn({ context, page, consoleErrors, pageErrors });
  } finally {
    try {
      if (cleanup) await cleanup();
    } finally {
      await context.close();
    }
  }
}

function seedSaved(position, yaw = Math.PI, pitch = 0) {
  // Tanam sekali per tab: muat ulang halaman harus membaca gameState yang ditulis aplikasi.
  if (sessionStorage.getItem('__earthTestSeeded')) return;
  sessionStorage.setItem('__earthTestSeeded', '1');
  localStorage.setItem(
    'gameState',
    JSON.stringify({
      position,
      rotation: { x: pitch, y: yaw, z: 0 },
      lastSaved: new Date().toISOString(),
    }),
  );
}

function parseNumber(text) {
  const normalized = String(text)
    .trim()
    .replace(/\./g, '')
    .replace(',', '.');
  return Number(normalized);
}

function parseSpeed(text) {
  return parseNumber(String(text).replace(/\s*km\/[sj]\s*$/i, ''));
}

function readHud(page) {
  return page.evaluate(() => {
    const text = (id) => document.getElementById(id)?.textContent.trim() ?? '';
    return {
      speed: text('speed-value'),
      x: text('coord-x'),
      y: text('coord-y'),
      z: text('coord-z'),
      unit: text('coord-unit'),
      environment: document.getElementById('hud')?.dataset.environment ?? '',
      nearest: text('nearest-distance'),
    };
  });
}

function getState(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('gameState')));
}

function assertPositionWithin(actual, expected, tolerance = 0.05, label = 'posisi') {
  for (const axis of ['x', 'y', 'z']) {
    assert.ok(
      Math.abs(actual[axis] - expected[axis]) <= tolerance,
      `${label} ${axis}: ${actual[axis]} vs ${expected[axis]} (tol ${tolerance})`,
    );
  }
}

function assertOrbitReturnState(state, label = 'gameState') {
  assert.ok(state, `${label} tersedia`);
  assertPositionWithin(state.position, ORBIT_RETURN, 0.05, label);
  assert.ok(
    Math.abs(state.rotation.y - Math.PI) <= 0.05,
    `${label} yaw: ${state.rotation.y} vs Math.PI`,
  );
  assert.ok(
    Math.abs(state.rotation.x) <= 0.05,
    `${label} pitch: ${state.rotation.x} vs 0`,
  );
}

async function waitHud(page) {
  await page.waitForSelector('#hud:not([hidden])', { timeout: 30000 });
}

async function waitSurface(page) {
  await page.waitForSelector('#hud[data-environment="surface"]', { timeout: 30000 });
  await page.waitForFunction(
    () => {
      const fade = document.getElementById('scene-fade');
      if (!fade) return true;
      return Number(getComputedStyle(fade).opacity) < 0.05;
    },
    null,
    { timeout: 20000 },
  );
  await waitFrames(page, 2);
}

async function waitOrbit(page) {
  await page.waitForSelector('#hud[data-environment="orbit"]', { timeout: 15000 });
}

function waitFrames(page, count = 2) {
  return page.evaluate(
    (frames) =>
      new Promise((resolve) => {
        let left = frames;
        const step = () => {
          left -= 1;
          if (left <= 0) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count,
  );
}

async function waitShipModels(page, expected) {
  await page.waitForFunction(
    (value) => document.documentElement.dataset.shipModels === value,
    expected,
    { timeout: 15000 },
  );
}

async function startSeededNearEarth(page) {
  await page.goto(server.url, { waitUntil: 'load' });
  await waitForStart(page);
  assert.equal(
    (await page.locator('#btn-primary').textContent()).trim(),
    'Lanjutkan Petualangan',
  );
  await page.locator('#btn-primary').click();
}

function countEnterButtons(page) {
  // Chip planet terdekat yang sudah ada di orbit bertuliskan "... ke permukaan", jadi dikecualikan.
  return page.locator('button:not(#nearest-chip)', { hasText: ENTER_BUTTON_TEXT }).count();
}

function coordinatesChanged(before, after) {
  return (
    parseNumber(before.x) !== parseNumber(after.x) ||
    parseNumber(before.y) !== parseNumber(after.y) ||
    parseNumber(before.z) !== parseNumber(after.z)
  );
}

async function holdForward(page, holdMs, timeoutMs = 3000) {
  const initial = await readHud(page);
  await page.keyboard.down('KeyW');
  try {
    await page.waitForTimeout(holdMs);
    let moving = await readHud(page);
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (coordinatesChanged(initial, moving) && parseSpeed(moving.speed) > 0) break;
      await page.waitForTimeout(100);
      moving = await readHud(page);
    }
    return { initial, moving };
  } finally {
    await page.keyboard.up('KeyW');
  }
}

test('spawn awal tetap di orbit, detail Bumi dimuat, tanpa tombol masuk', async () => {
  await withEarthPage(async ({ page, consoleErrors, pageErrors }) => {
    await page.goto(server.url, { waitUntil: 'load' });
    await waitForStart(page);
    assert.equal(
      (await page.locator('#btn-primary').textContent()).trim(),
      'Mulai Penjelajahan',
    );
    await page.locator('#btn-primary').click();
    await waitHud(page);
    await page.waitForFunction(
      () => document.documentElement.dataset.earthDetail === 'ready',
      null,
      { timeout: 15000 },
    );
    await page.waitForTimeout(600);

    assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
    assert.equal(await page.locator('#hud').isVisible(), true);
    assert.equal(await countEnterButtons(page), 0);
    assert.equal(await page.locator('#hud #btn-orbit').count(), 0);
    const fadeOpacity = await page
      .locator('#scene-fade')
      .evaluate((el) => Number(getComputedStyle(el).opacity));
    assert.ok(fadeOpacity < 0.05, `opasitas tirai ${fadeOpacity}`);
    assert.deepEqual(consoleErrors, []);
    assert.deepEqual(pageErrors, []);
  });
});

test('simpanan dekat Bumi langsung masuk permukaan otomatis', async () => {
  await withEarthPage(
    async ({ page, consoleErrors, pageErrors }) => {
      await page.goto(server.url, { waitUntil: 'load' });
      await waitForStart(page);
      await waitShipModels(page, '3');
      assert.equal(
        (await page.locator('#btn-primary').textContent()).trim(),
        'Lanjutkan Petualangan',
      );
      await page.locator('#btn-primary').click();
      await waitSurface(page);
      await page.waitForSelector('#pause-button:not([hidden])', { timeout: 5000 });

      const hud = await readHud(page);
      assert.equal(hud.environment, 'surface');
      assert.equal(hud.unit, 'm');
      assert.match(hud.speed, /km\/j$/);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 1);

      assert.equal(await page.locator('.compass-marker').count(), PLANETS.length);
      assert.equal(await page.locator('.compass-marker:visible').count(), 0);
      assert.equal(await page.locator('#planet-labels .planet-label').count(), PLANETS.length);
      assert.equal(await page.locator('#planet-labels .planet-label:visible').count(), 0);
      assert.ok(
        await page
          .locator('#planet-labels .planet-label')
          .evaluateAll((els) => els.every((el) => el.hidden)),
        'semua label planet tersembunyi',
      );
      assert.equal(await page.locator('#compass-target-label').isHidden(), true);
      assert.equal(await page.locator('#nearest-chip').isHidden(), true);
      assert.equal(await page.locator('#reticle').isVisible(), true);
      assert.equal(await page.locator('#pause-button').isVisible(), true);

      const { initial, moving } = await holdForward(page, 900);
      assert.ok(parseSpeed(moving.speed) > 0, `kecepatan permukaan ${moving.speed}`);
      assert.equal(
        coordinatesChanged(initial, moving),
        true,
        `koordinat berubah ${JSON.stringify(initial)} -> ${JSON.stringify(moving)}`,
      );

      const fadeOpacity = await page
        .locator('#scene-fade')
        .evaluate((el) => Number(getComputedStyle(el).opacity));
      assert.ok(fadeOpacity < 0.05, `opasitas tirai ${fadeOpacity}`);
      const shot = await page.locator('#scene').screenshot();
      assert.ok(shot.length > 25000, `screenshot kanvas ${shot.length} byte > 25.000`);

      assertOrbitReturnState(await getState(page));
      assert.equal(await page.locator('html').getAttribute('data-ship-models'), '3');
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: seedSaved, arg: NEAR_EARTH }] },
  );
});

test('jeda permukaan, Kembali ke Orbit, HUD dan gameState', async () => {
  await withEarthPage(
    async ({ page, consoleErrors, pageErrors }) => {
      await startSeededNearEarth(page);
      await waitSurface(page);
      await page.waitForSelector('#pause-button:not([hidden])', { timeout: 5000 });
      await page.locator('#pause-button').click();
      await page.waitForSelector('#pause-menu:not([hidden])');

      const btnOrbit = page.locator('#btn-orbit');
      assert.equal(await btnOrbit.isVisible(), true);
      assert.equal((await btnOrbit.textContent()).trim(), 'Kembali ke Orbit');
      const note = page.locator('#pause-surface-note');
      assert.equal(await note.isVisible(), true);
      assert.equal((await note.textContent()).trim(), SURFACE_NOTE);
      assert.equal(await page.locator('#planet-list').isHidden(), true);
      assert.equal(
        await page.locator('#planet-list').evaluate((el) => el.childElementCount),
        0,
      );
      assert.equal(await page.locator('#pause-planets-title').isHidden(), true);

      await btnOrbit.click();
      await page.waitForSelector('#pause-menu', { state: 'hidden' });
      await waitOrbit(page);
      await waitFrames(page, 2);
      await page.waitForSelector('#nearest-chip:not([hidden])', { timeout: 10000 });

      const hud = await readHud(page);
      assert.equal(hud.environment, 'orbit');
      assert.equal(hud.unit, 'km');
      assert.match(hud.speed, /km\/s$/);
      assert.equal(await page.locator('#nearest-chip').isVisible(), true);
      assert.ok(
        EARTH_APPROACH.returnRadius <= WORLD.nearestChipSurfaceKm,
        'jarak kembali berada dalam ambang chip terdekat',
      );
      assert.equal(hud.nearest, `${EARTH_APPROACH.returnRadius} km ke permukaan`);

      const state = await getState(page);
      assertOrbitReturnState(state);
      assert.ok(
        Math.abs(state.position.z - SURFACE.spawn.z) > 100,
        'gameState bukan koordinat lokal permukaan',
      );
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: seedSaved, arg: NEAR_EARTH }] },
  );
});

test('tidak masuk berulang, mendekat lagi memicu masuk lagi', async () => {
  await withEarthPage(
    async ({ page, consoleErrors, pageErrors }) => {
      await page.goto(server.url, { waitUntil: 'load' });
      await waitForStart(page);
      assert.equal(
        (await page.locator('#btn-primary').textContent()).trim(),
        'Lanjutkan Petualangan',
      );
      await page.locator('#btn-primary').click();
      await waitHud(page);
      await waitOrbit(page);
      await page.waitForTimeout(800);
      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 0);
      const fadeOpacity = await page
        .locator('#scene-fade')
        .evaluate((el) => Number(getComputedStyle(el).opacity));
      assert.ok(fadeOpacity < 0.05, `opasitas tirai saat orbit ${fadeOpacity}`);

      // Di SwiftShader frame bisa sangat lambat dan dt dibatasi 0,05 dtk, jadi pendekatan bisa memakan beberapa detik.
      await page.keyboard.down('KeyW');
      try {
        await page.waitForSelector('#hud[data-environment="surface"]', { timeout: 20000 });
      } finally {
        await page.keyboard.up('KeyW');
      }
      await waitSurface(page);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 1);
      assertOrbitReturnState(await getState(page));
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: seedSaved, arg: ORBIT_RETURN }] },
  );
});

test('Mulai Ulang Posisi di permukaan', async () => {
  await withEarthPage(
    async ({ page, consoleErrors, pageErrors }) => {
      await startSeededNearEarth(page);
      await waitSurface(page);
      await page.waitForSelector('#pause-button:not([hidden])', { timeout: 5000 });

      const { initial, moving } = await holdForward(page, 700);
      assert.ok(parseSpeed(moving.speed) > 0, `kecepatan setelah 700 ms ${moving.speed}`);
      assert.equal(
        coordinatesChanged(initial, moving),
        true,
        `terbang mengubah koordinat ${JSON.stringify(initial)} -> ${JSON.stringify(moving)}`,
      );
      assert.ok(
        parseNumber(moving.z) < SURFACE.spawn.z,
        `Z berkurang saat maju dari spawn: ${moving.z}`,
      );

      await page.locator('#pause-button').click();
      await page.waitForSelector('#pause-menu:not([hidden])');
      await page.locator('#btn-restart').click();
      await page.waitForSelector('#confirm-dialog:not([hidden])');
      await page.locator('#confirm-ok').click();
      await page.waitForSelector('#pause-menu', { state: 'hidden' });
      await page.waitForTimeout(300);

      const after = await readHud(page);
      assert.equal(after.environment, 'surface');
      assert.equal(after.unit, 'm');
      assert.ok(
        Math.abs(parseNumber(after.x) - SURFACE.spawn.x) <= 5,
        `X ${after.x} ≈ ${SURFACE.spawn.x}`,
      );
      assert.ok(
        Math.abs(parseNumber(after.z) - SURFACE.spawn.z) <= 5,
        `Z ${after.z} ≈ ${SURFACE.spawn.z}`,
      );
      assert.ok(
        after.x !== moving.x || after.z !== moving.z,
        `posisi berubah dari sebelum restart ${after.x},${after.z} vs ${moving.x},${moving.z}`,
      );
      assertOrbitReturnState(await getState(page));

      await page.waitForTimeout(500);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 1);
      assert.equal((await readHud(page)).environment, 'surface');
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: seedSaved, arg: NEAR_EARTH }] },
  );
});

test('Kembali ke Menu dari permukaan lalu Lanjutkan tetap di orbit', async () => {
  await withEarthPage(
    async ({ page, consoleErrors, pageErrors }) => {
      await startSeededNearEarth(page);
      await waitSurface(page);
      await page.waitForSelector('#pause-button:not([hidden])', { timeout: 5000 });
      await page.locator('#pause-button').click();
      await page.waitForSelector('#pause-menu:not([hidden])');
      await page.locator('#btn-menu').click();
      await page.waitForSelector('#confirm-dialog:not([hidden])');
      await page.locator('#confirm-ok').click();
      await page.waitForSelector('#start-screen:not([hidden])');
      assert.equal(
        (await page.locator('#btn-primary').textContent()).trim(),
        'Lanjutkan Petualangan',
      );
      assertOrbitReturnState(await getState(page));

      await page.locator('#btn-primary').click();
      await waitHud(page);
      await waitOrbit(page);
      await waitFrames(page, 2);
      assert.equal(await page.locator('#pause-menu').isHidden(), true);

      let hud = await readHud(page);
      assert.equal(hud.environment, 'orbit');
      assert.equal(hud.unit, 'km');
      assert.ok(Math.abs(parseNumber(hud.x) - ORBIT_RETURN.x) <= 1, `X ${hud.x}`);
      assert.ok(Math.abs(parseNumber(hud.y) - ORBIT_RETURN.y) <= 1, `Y ${hud.y}`);
      assert.ok(Math.abs(parseNumber(hud.z) - ORBIT_RETURN.z) <= 1, `Z ${hud.z}`);

      await page.waitForTimeout(700);
      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 0);
      hud = await readHud(page);
      assert.equal(hud.environment, 'orbit');
      assertOrbitReturnState(await getState(page));
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: seedSaved, arg: NEAR_EARTH }] },
  );
});

test('muat ulang saat di permukaan kembali ke orbit', async () => {
  await withEarthPage(
    async ({ page, consoleErrors, pageErrors }) => {
      await startSeededNearEarth(page);
      await waitSurface(page);
      await page.reload({ waitUntil: 'load' });
      await waitForStart(page);
      assert.equal(
        (await page.locator('#btn-primary').textContent()).trim(),
        'Lanjutkan Petualangan',
      );
      await page.locator('#btn-primary').click();
      await waitHud(page);
      await waitOrbit(page);
      await waitFrames(page, 2);

      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 0);
      const hud = await readHud(page);
      assert.equal(hud.unit, 'km');
      assert.ok(Math.abs(parseNumber(hud.x) - ORBIT_RETURN.x) <= 1, `X ${hud.x}`);
      assert.ok(Math.abs(parseNumber(hud.y) - ORBIT_RETURN.y) <= 1, `Y ${hud.y}`);
      assert.ok(Math.abs(parseNumber(hud.z) - ORBIT_RETURN.z) <= 1, `Z ${hud.z}`);
      assertOrbitReturnState(await getState(page));

      await page.waitForTimeout(700);
      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 0);
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: seedSaved, arg: NEAR_EARTH }] },
  );
});

test('pemicu tidak jalan saat jeda atau panel info terbuka', async () => {
  await withEarthPage(
    async ({ page, consoleErrors, pageErrors }) => {
      await page.goto(server.url, { waitUntil: 'load' });
      await waitForStart(page);
      await page.evaluate(() => {
        document.getElementById('btn-primary').click();
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
      });
      await page.waitForSelector('#pause-menu:not([hidden])');
      await page.waitForTimeout(500);
      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 0);
      let state = await getState(page);
      assertPositionWithin(state.position, NEAR_EARTH, 0.05, 'gameState saat jeda');
      assert.ok(
        Math.abs(state.position.z - ORBIT_RETURN.z) > 100,
        'belum berpindah ke posisi orbit kembali',
      );

      await page.locator('#planet-list .btn-info[data-planet="earth"]').click();
      await page.waitForSelector('#info-panel:not([hidden])');
      await page.waitForTimeout(400);
      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 0);
      state = await getState(page);
      assertPositionWithin(state.position, NEAR_EARTH, 0.05, 'gameState saat info terbuka');

      await page.locator('#info-close').click();
      await page.waitForSelector('#info-panel', { state: 'hidden' });
      assert.equal(await page.locator('#pause-menu').isVisible(), true);
      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 0);

      await page.locator('#btn-resume').click();
      await waitSurface(page);
      assert.equal(await page.locator('#hud[data-environment="surface"]').count(), 1);
      assertOrbitReturnState(await getState(page));
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: seedSaved, arg: NEAR_EARTH }] },
  );
});

test('mobile 844x390 dan 740x360', async () => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  for (const [width, height] of [
    [844, 390],
    [740, 360],
  ]) {
    await withEarthPage(
      async ({ page, consoleErrors, pageErrors }) => {
        const label = `${width}x${height}`;
        await page.goto(server.url, { waitUntil: 'load' });
        await waitForStart(page);
        assert.equal(await page.locator('#btn-primary').isVisible(), true);
        await page.locator('#btn-primary').tap();
        await waitSurface(page);
        await page.waitForSelector('#pause-button:not([hidden])', { timeout: 5000 });

        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        assert.ok(
          overflow.scrollWidth <= overflow.innerWidth + 1,
          `${label}: scrollWidth ${overflow.scrollWidth} <= innerWidth ${overflow.innerWidth} + 1`,
        );

        const layout = await page.evaluate(() => {
          const ids = ['coord-panel', 'speed-panel', 'compass', 'pause-button'];
          const rects = {};
          for (const id of ids) {
            const rect = document.getElementById(id).getBoundingClientRect();
            rects[id] = {
              left: rect.left,
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
              width: rect.width,
              height: rect.height,
            };
          }
          return { rects, innerWidth: window.innerWidth, innerHeight: window.innerHeight };
        });
        for (const [id, rect] of Object.entries(layout.rects)) {
          assert.ok(rect.width > 0 && rect.height > 0, `${label}: ${id} terlihat`);
          assert.ok(rect.left >= -1, `${label}: ${id} kiri ${rect.left}`);
          assert.ok(rect.top >= -1, `${label}: ${id} atas ${rect.top}`);
          assert.ok(rect.right <= layout.innerWidth + 1, `${label}: ${id} kanan ${rect.right}`);
          assert.ok(rect.bottom <= layout.innerHeight + 1, `${label}: ${id} bawah ${rect.bottom}`);
        }
        const entries = Object.entries(layout.rects);
        for (let i = 0; i < entries.length; i += 1) {
          for (let j = i + 1; j < entries.length; j += 1) {
            const [idA, a] = entries[i];
            const [idB, b] = entries[j];
            const overlapWidth = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const overlapHeight = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            const area =
              overlapWidth > 0 && overlapHeight > 0 ? overlapWidth * overlapHeight : 0;
            assert.ok(area <= 1, `${label}: ${idA} menumpuk ${idB} (area ${area})`);
          }
        }

        assert.equal(await page.locator('#btn-orbit').isVisible(), false);
        assert.equal(await page.locator('#btn-enter').count(), 0);
        assert.equal(await page.locator('#hud #btn-orbit').count(), 0);
        assert.equal(await countEnterButtons(page), 0);

        await page.screenshot({
          path: path.join(ARTIFACTS, `earth-mobile-${label}-surface.png`),
        });

        await page.locator('#pause-button').tap();
        await page.waitForSelector('#pause-menu:not([hidden])');
        const orbitButton = page.locator('#btn-orbit');
        assert.equal(await orbitButton.isVisible(), true);
        assert.equal(await page.locator('#pause-surface-note').isVisible(), true);
        const orbitBox = await page.evaluate(() => {
          const btn = document.getElementById('btn-orbit');
          const panel = document.querySelector('#pause-menu .pause-panel');
          const rect = btn.getBoundingClientRect();
          const panelRect = panel.getBoundingClientRect();
          return {
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            panelLeft: panelRect.left,
            panelTop: panelRect.top,
            panelRight: panelRect.right,
            panelBottom: panelRect.bottom,
            insidePanel: panel.contains(btn),
            panelScrollable: panel.scrollHeight > panel.clientHeight,
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
          };
        });
        assert.equal(orbitBox.insidePanel, true, `${label}: #btn-orbit di dalam panel jeda`);
        assert.ok(
          orbitBox.left >= -1 && orbitBox.right <= orbitBox.innerWidth + 1,
          `${label}: #btn-orbit horizontal di viewport`,
        );
        assert.ok(
          orbitBox.top >= -1 && orbitBox.bottom <= orbitBox.innerHeight + 1,
          `${label}: #btn-orbit vertikal di viewport`,
        );
        const withinPanel =
          orbitBox.left >= orbitBox.panelLeft - 1 &&
          orbitBox.right <= orbitBox.panelRight + 1 &&
          orbitBox.top >= orbitBox.panelTop - 1 &&
          orbitBox.bottom <= orbitBox.panelBottom + 1;
        assert.ok(
          withinPanel || orbitBox.panelScrollable,
          `${label}: #btn-orbit di dalam panel atau panel dapat digulir`,
        );

        await orbitButton.tap();
        await page.waitForSelector('#pause-menu', { state: 'hidden' });
        await waitOrbit(page);
        await waitFrames(page, 2);
        assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
        assertOrbitReturnState(await getState(page));
        assert.deepEqual(consoleErrors, []);
        assert.deepEqual(pageErrors, []);
      },
      {
        viewport: { width, height },
        contextOptions: MOBILE_CONTEXT,
        initScripts: [{ script: seedSaved, arg: NEAR_EARTH }],
      },
    );
  }
});

test('OBJ rusak memakai fallback tanpa error konsol', async () => {
  await withEarthPage(
    async ({ page, consoleErrors, pageErrors }) => {
      await page.goto(server.url, { waitUntil: 'load' });
      await waitForStart(page);
      await waitShipModels(page, '2');
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);

      await page.locator('#btn-primary').click();
      await waitHud(page);
      await page.waitForTimeout(300);
      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);

      await page.locator('#pause-button').click();
      await page.waitForSelector('#pause-menu:not([hidden])');
      const fallbackOption = page.locator('[data-context="pause"] [data-ship="ship_01"]');
      await fallbackOption.click();
      assert.equal(await fallbackOption.getAttribute('aria-pressed'), 'true');
      await page.locator('#btn-resume').click();
      await page.waitForSelector('#pause-menu', { state: 'hidden' });
      await waitFrames(page, 2);
      await page.waitForTimeout(300);

      const shot = await page.locator('#scene').screenshot();
      assert.ok(shot.length > 20000, `screenshot kanvas ${shot.length} byte > 20.000`);
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(pageErrors, []);
    },
    {
      routes: [
        {
          pattern: '**/assets/ships/omen.obj',
          handler: (route) =>
            route.fulfill({ status: 200, contentType: 'text/plain', body: 'bukan objek' }),
        },
      ],
    },
  );
});

test('boot tetap selesai saat aset pesawat lambat', async () => {
  let releaseGate;
  let routeReleased = false;
  let delayTimer = null;
  const gate = new Promise((resolve) => {
    releaseGate = resolve;
  });
  const holdOmen = async (route) => {
    if (!delayTimer) delayTimer = setTimeout(releaseGate, 12000);
    await gate;
    routeReleased = true;
    try {
      await route.abort();
    } catch {
      // Konteks bisa sudah ditutup saat test selesai.
    }
  };

  await withEarthPage(
    async ({ page, pageErrors }) => {
      const startedAt = Date.now();
      await page.goto(server.url, { waitUntil: 'commit' });
      await page.waitForSelector('#start-screen:not([hidden])', { timeout: 15000 });
      const elapsed = Date.now() - startedAt;
      assert.ok(elapsed <= 11500, `start tampil dalam ${elapsed}ms`);
      assert.equal(routeReleased, false, 'start tampil sebelum route 12 detik dilepas');
      const shipModels = await page.evaluate(() => document.documentElement.dataset.shipModels);
      assert.ok(
        ['0', '1', '2'].includes(shipModels),
        `data-ship-models=${shipModels} (bukan 3)`,
      );
      assert.equal(await page.locator('#loading-screen').isHidden(), true);

      await page.locator('#btn-primary').click();
      await waitHud(page);
      await page.waitForTimeout(300);
      assert.equal(await page.locator('#hud[data-environment="orbit"]').count(), 1);
      assert.deepEqual(pageErrors, []);
    },
    {
      routes: [{ pattern: '**/assets/ships/omen.obj', handler: holdOmen }],
      cleanup: () => {
        if (delayTimer) clearTimeout(delayTimer);
        releaseGate();
      },
    },
  );
});
