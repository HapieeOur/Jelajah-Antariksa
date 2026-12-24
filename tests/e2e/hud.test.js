import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, openPage, startServer, waitForStart } from './helpers.js';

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

async function withStarted(fn, options = {}) {
  const { context, page, errors, pageErrors } = await openPage(browser, {
    url: server.url,
    ...options,
  });
  try {
    await waitForStart(page);
    await fn({ page, errors, pageErrors });
  } finally {
    await context.close();
  }
}

async function startPlaying(page) {
  await page.locator('#btn-primary').click();
  await page.waitForSelector('#hud:not([hidden])');
  await page.waitForFunction(
    () => document.querySelectorAll('#compass-markers .compass-marker').length === 8,
  );
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

async function waitPaused(page) {
  await page.waitForSelector('#pause-menu:not([hidden])');
}

async function waitResumed(page) {
  await page.waitForSelector('#pause-menu', { state: 'hidden' });
}

function readHud(page) {
  return page.evaluate(() => {
    const text = (id) => document.getElementById(id).textContent.trim();
    return {
      speed: text('speed-value'),
      speedWidth: document.getElementById('speed-bar-fill').style.width,
      x: text('coord-x'),
      y: text('coord-y'),
      z: text('coord-z'),
      heading: text('compass-heading'),
      pitchTransform: document.getElementById('pitch-indicator').style.transform,
    };
  });
}

function parseSpeed(text) {
  return Number(
    String(text)
      .replace(/km\/s/gi, '')
      .trim()
      .replace(/\./g, '')
      .replace(',', '.'),
  );
}

function parseCoord(text) {
  return Number(String(text).trim().replace(/\./g, '').replace(',', '.'));
}

const getSettings = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('playerSettings')));

test('HUD kecepatan, koordinat, heading, pitch, dan bar kecepatan', async () => {
  await withStarted(async ({ page, errors, pageErrors }) => {
    await startPlaying(page);
    const initial = await readHud(page);
    assert.equal(initial.speed, '0,0 km/s');
    assert.equal(initial.x, '6.000');
    assert.equal(initial.y, '-300');
    assert.equal(initial.z, '6.100');
    assert.equal(initial.heading, '000°');

    await page.keyboard.down('KeyW');
    await page.waitForTimeout(800);
    const moving = await readHud(page);
    await page.keyboard.up('KeyW');
    const movingSpeed = parseSpeed(moving.speed);
    assert.ok(movingSpeed > 0, `speed ${moving.speed}`);
    assert.ok(parseCoord(moving.z) > 6100, `z ${moving.z}`);
    assert.equal(moving.x, '6.000');
    const movingWidth = parseFloat(moving.speedWidth);
    assert.ok(movingWidth > 0 && movingWidth <= 100, `width ${moving.speedWidth}`);
    assert.ok(
      Math.abs(movingWidth - Math.min(100, (movingSpeed / 900) * 100)) < 2,
      `width ${movingWidth} mengikuti speed ${movingSpeed}`,
    );

    await page.waitForTimeout(2000);
    const coasting = await readHud(page);
    assert.ok(
      parseSpeed(coasting.speed) < movingSpeed,
      `speed turun ${coasting.speed} < ${moving.speed}`,
    );

    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1500);
    const boosted = await readHud(page);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
    const boostedSpeed = parseSpeed(boosted.speed);
    assert.ok(boostedSpeed > 320 && boostedSpeed <= 900.5, `boost ${boosted.speed}`);
    const boostedWidth = parseFloat(boosted.speedWidth);
    assert.ok(
      boostedWidth > movingWidth && boostedWidth <= 100,
      `boost width ${boosted.speedWidth} > ${moving.speedWidth}`,
    );
    assert.ok(
      Math.abs(boostedWidth - Math.min(100, (boostedSpeed / 900) * 100)) < 2,
      `width ${boostedWidth} mengikuti speed ${boostedSpeed}`,
    );
    assert.equal(boosted.heading, '000°');
    assert.equal(
      await page.locator('#speed-panel').evaluate((el) => el.classList.contains('is-boosting')),
      false,
      'boost dilepas',
    );

    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(400);
    await page.keyboard.up('ArrowLeft');
    const turned = await readHud(page);
    assert.notEqual(turned.heading, '000°');
    assert.match(turned.heading, /^\d{3}°$/);

    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(400);
    await page.keyboard.up('ArrowUp');
    const pitched = await readHud(page);
    assert.notEqual(pitched.pitchTransform, turned.pitchTransform, 'indikator pitch bergerak');
    const pitchMatch = /translateY\((-?[\d.]+)px\)/.exec(pitched.pitchTransform);
    assert.ok(pitchMatch && Number(pitchMatch[1]) < 0, `pitch ${pitched.pitchTransform}`);

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('chip planet terdekat, info dari HUD membekukan kontrol, label 3D', async () => {
  await withStarted(async ({ page, errors, pageErrors }) => {
    await startPlaying(page);
    await page.waitForSelector('#nearest-chip:not([hidden])');
    assert.equal(await page.locator('#nearest-name').textContent(), 'Bumi');
    assert.match(
      await page.locator('#nearest-distance').textContent(),
      /^1\.058 km ke permukaan$/,
    );
    const aria = await page.locator('#nearest-chip').getAttribute('aria-label');
    assert.match(aria, /Bumi/);
    assert.match(aria, /1\.058 km ke permukaan/);
    assert.equal(
      await page.locator('#nearest-chip').evaluate((el) => el.classList.contains('is-nearest')),
      true,
    );
    assert.equal(
      await page
        .locator('.compass-marker[data-planet="earth"]')
        .evaluate((el) => el.classList.contains('is-nearest')),
      true,
    );

    assert.equal(await page.locator('.planet-label[data-planet="earth"]').isHidden(), true);
    assert.equal(await page.locator('.planet-label[data-planet="neptune"]').isHidden(), true);

    await page.locator('#nearest-chip').click();
    await page.waitForSelector('#info-panel:not([hidden])');
    assert.equal(await page.locator('#info-name').textContent(), 'Bumi');
    assert.equal(
      await page.locator('#hud').evaluate((el) => el.hidden),
      false,
      'HUD tetap terlihat di belakang info',
    );

    const zBefore = (await readHud(page)).z;
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(400);
    const zWhileBlocked = (await readHud(page)).z;
    await page.keyboard.up('KeyW');
    assert.equal(zWhileBlocked, zBefore, 'kontrol beku saat info terbuka');

    await page.keyboard.press('Escape');
    await page.waitForSelector('#info-panel', { state: 'hidden' });
    assert.equal(await page.locator('#hud').isVisible(), true);
    const zAfterClose = (await readHud(page)).z;
    await page.keyboard.down('KeyW');
    await page.waitForFunction(
      (previous) => document.getElementById('coord-z').textContent.trim() !== previous,
      zAfterClose,
      { timeout: 5000 },
    );
    await page.keyboard.up('KeyW');
    const zMoved = (await readHud(page)).z;
    assert.ok(parseCoord(zMoved) > parseCoord(zBefore), `${zMoved} > ${zBefore}`);

    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction(
      () => {
        const deg = parseInt(document.getElementById('compass-heading').textContent, 10);
        return Number.isFinite(deg) && deg >= 165 && deg <= 195;
      },
      null,
      { timeout: 10000, polling: 50 },
    );
    await page.keyboard.up('ArrowLeft');

    const earthLabel = page.locator('.planet-label[data-planet="earth"]');
    await earthLabel.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(await earthLabel.isVisible(), true);
    assert.match(await earthLabel.textContent(), /Bumi/);
    assert.match(await earthLabel.textContent(), /\d/);
    const box = await earthLabel.boundingBox();
    assert.ok(
      box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 1280 && box.y + box.height <= 800,
      `label di dalam viewport: ${JSON.stringify(box)}`,
    );
    assert.equal(await page.locator('.planet-label[data-planet="neptune"]').isHidden(), true);

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('kompas: 8 penanda, target, nearest, dan pembatalan target', async () => {
  await withStarted(async ({ page, errors, pageErrors }) => {
    await startPlaying(page);
    assert.equal(await page.locator('#compass-markers .compass-marker[data-planet]').count(), 8);
    assert.equal(await page.locator('#compass-cardinals .compass-cardinal').count(), 4);
    assert.equal(
      await page.locator('#compass-target-label').isHidden(),
      true,
      'tidak ada label target saat awal',
    );

    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.locator('#planet-list .btn-target[data-planet="saturn"]').click();
    assert.equal(
      await page
        .locator('#planet-list .btn-target[data-planet="saturn"]')
        .getAttribute('aria-pressed'),
      'true',
    );
    await page.keyboard.press('Escape');
    await waitResumed(page);

    await page.waitForFunction(() =>
      document
        .querySelector('.compass-marker[data-planet="saturn"]')
        .classList.contains('is-target'),
    );
    assert.equal(
      await page
        .locator('.compass-marker[data-planet="saturn"]')
        .evaluate((el) => el.classList.contains('is-target')),
      true,
    );
    assert.equal(await page.locator('.compass-marker.is-target').count(), 1);
    const targetLabel = page.locator('#compass-target-label');
    await targetLabel.waitFor({ state: 'visible' });
    assert.equal(await targetLabel.textContent(), 'Saturnus');
    assert.equal(await page.locator('#nearest-chip').evaluate((el) => el.classList.contains('is-nearest')), true);
    assert.equal(
      await page
        .locator('.compass-marker[data-planet="earth"]')
        .evaluate((el) => el.classList.contains('is-nearest')),
      true,
    );
    const markerTransform = await page
      .locator('.compass-marker[data-planet="saturn"]')
      .evaluate((el) => el.style.transform);
    assert.match(markerTransform, /rotate\(-?[\d.]+deg\) translateY\(calc\(-1 \* var\(--compass-radius\)\)\)/);

    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.locator('#planet-list .btn-target[data-planet="mars"]').click();
    assert.equal(
      await page
        .locator('#planet-list .btn-target[data-planet="mars"]')
        .getAttribute('aria-pressed'),
      'true',
    );
    assert.equal(
      await page
        .locator('#planet-list .btn-target[data-planet="saturn"]')
        .getAttribute('aria-pressed'),
      'false',
    );
    await page.keyboard.press('Escape');
    await waitResumed(page);
    await page.waitForFunction(() => {
      const markers = document.querySelectorAll('.compass-marker.is-target');
      return markers.length === 1 && markers[0].dataset.planet === 'mars';
    });
    assert.equal(await targetLabel.textContent(), 'Mars');

    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.locator('#planet-list .btn-target[data-planet="mars"]').click();
    assert.equal(
      await page
        .locator('#planet-list .btn-target[data-planet="mars"]')
        .getAttribute('aria-pressed'),
      'false',
    );
    await page.keyboard.press('Escape');
    await waitResumed(page);
    await targetLabel.waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.compass-marker.is-target').count(), 0);
    assert.equal(await page.locator('#nearest-chip').isVisible(), true);
    assert.equal(await page.locator('#nearest-name').textContent(), 'Bumi');

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('opasitas HUD mengikuti slider pengaturan saat jeda', async () => {
  await withStarted(async ({ page, errors, pageErrors }) => {
    await startPlaying(page);
    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.locator('#btn-settings-pause').click();
    await page.waitForSelector('#settings-panel:not([hidden])');

    const setOpacity = (value) =>
      page.locator('#setting-hud-opacity').evaluate((el, next) => {
        el.value = String(next);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);

    await setOpacity(0.4);
    await page.waitForFunction(
      () => getComputedStyle(document.getElementById('hud')).opacity === '0.4',
    );
    assert.equal(await page.locator('#hud-opacity-value').textContent(), '40%');
    assert.equal((await getSettings(page)).hudOpacity, 0.4);

    await setOpacity(1);
    await page.waitForFunction(
      () => getComputedStyle(document.getElementById('hud')).opacity === '1',
    );
    assert.equal(await page.locator('#hud-opacity-value').textContent(), '100%');
    assert.equal((await getSettings(page)).hudOpacity, 1);

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});
