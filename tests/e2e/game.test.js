import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../../js/config.js';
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

async function withPage(fn, options = {}) {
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

const getState = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('gameState')));
const getSettings = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('playerSettings')));
const keys = (page) => page.evaluate(() => Object.keys(localStorage).sort());

async function waitPaused(page) {
  await page.waitForSelector('#pause-menu:not([hidden])');
}

async function waitPlaying(page) {
  await page.waitForSelector('#hud:not([hidden])');
}

async function waitStart(page) {
  await page.waitForSelector('#start-screen:not([hidden])');
}

async function waitPointerLock(page) {
  await page.waitForFunction(
    () => document.pointerLockElement && document.pointerLockElement.id === 'scene',
    null,
    { timeout: 5000 },
  );
}

function sameVectorWithin(actual, expected, tolerance = 1e-6) {
  for (const axis of ['x', 'y', 'z']) {
    if (typeof expected[axis] === 'number') {
      assert.ok(
        Math.abs(actual[axis] - expected[axis]) <= tolerance,
        `${axis}: ${actual[axis]} vs ${expected[axis]}`,
      );
    }
  }
}

test('mulai → terbang → jeda → autosave → lanjut setelah reload', async () => {
  await withPage(async ({ page, errors, pageErrors }) => {
    assert.equal(await page.locator('#btn-new').isHidden(), true);
    assert.equal(await page.locator('#btn-primary').textContent(), 'Mulai Penjelajahan');

    await page.locator('[data-context="start"] [data-ship="ship_02"]').click();
    assert.equal((await getSettings(page)).selectedShip, 'ship_02');

    await page.locator('#btn-primary').click();
    await waitPlaying(page);

    const hint = page.locator('#hint');
    assert.equal(await hint.isVisible(), true, 'hint terlihat saat mulai pertama');
    await page.locator('#hint-dismiss').click();
    assert.equal(await hint.isVisible(), false, 'hint hilang setelah ditutup');

    await page.locator('#scene').click();
    await waitPointerLock(page);

    await page.keyboard.down('KeyW');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyW');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(300);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(150);
    await page.keyboard.up('ArrowUp');

    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.waitForFunction(() => document.pointerLockElement === null, null, {
      timeout: 5000,
    });

    const stateAtPause = await getState(page);
    assert.deepEqual(await keys(page), ['gameState', 'playerSettings']);
    assert.deepEqual(Object.keys(stateAtPause).sort(), ['lastSaved', 'position', 'rotation']);
    assert.ok(stateAtPause.position.z > 6100, `z ${stateAtPause.position.z}`);
    assert.ok(stateAtPause.rotation.y > 0, `yaw ${stateAtPause.rotation.y}`);
    assert.ok(stateAtPause.rotation.x > 0, `pitch ${stateAtPause.rotation.x}`);

    await page.locator('#btn-resume').click();
    await page.waitForSelector('#pause-menu', { state: 'hidden' });

    const beforeAutosave = (await getState(page)).lastSaved;
    await page.waitForTimeout(5300);
    await page.waitForFunction(
      (previous) => {
        const raw = localStorage.getItem('gameState');
        return Boolean(raw) && JSON.parse(raw).lastSaved !== previous;
      },
      beforeAutosave,
      { timeout: 20000 },
    );
    const beforeReload = await getState(page);
    assert.notEqual(beforeReload.lastSaved, beforeAutosave, 'autosave periodik memperbarui lastSaved');

    await page.reload({ waitUntil: 'load' });
    await waitForStart(page);
    assert.equal(await page.locator('#btn-primary').textContent(), 'Lanjutkan Petualangan');
    assert.equal(await page.locator('#btn-new').isVisible(), true);
    const meta = await page.locator('#start-save-meta').textContent();
    assert.match(meta, /^Terakhir disimpan: .+\d/);
    assert.equal(await page.locator('#start-save-meta').isVisible(), true);

    await page.locator('#btn-primary').click();
    await waitPlaying(page);
    await page.keyboard.press('Escape');
    await waitPaused(page);

    const afterReload = await getState(page);
    assert.deepEqual(afterReload.position, beforeReload.position);
    assert.deepEqual(afterReload.rotation, beforeReload.rotation);
    sameVectorWithin(afterReload.position, beforeReload.position);
    sameVectorWithin(afterReload.rotation, beforeReload.rotation);

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('pengaturan, target, info, restart, menu, mulai baru', async () => {
  await withPage(async ({ page, errors, pageErrors }) => {
    await page.locator('#btn-settings-start').click();
    await page.waitForSelector('#settings-panel:not([hidden])');
    await page.locator('#setting-sound').uncheck();
    await page.locator('#setting-hud-opacity').evaluate((el) => {
      el.value = '0.5';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });

    let settings = await getSettings(page);
    assert.equal(settings.soundEnabled, false);
    assert.equal(settings.hudOpacity, 0.5);
    assert.equal(await page.locator('#hud-opacity-value').textContent(), '50%');
    await page.locator('#settings-close').click();
    await page.waitForSelector('#settings-panel', { state: 'hidden' });

    await page.locator('[data-context="start"] [data-ship="ship_02"]').click();
    await page.locator('#btn-primary').click();
    await waitPlaying(page);

    assert.equal(
      await page.locator('#hud').evaluate((el) => getComputedStyle(el).opacity),
      '0.5',
    );

    await page.keyboard.press('Escape');
    await waitPaused(page);

    const rows = page.locator('#planet-list .planet-row');
    assert.equal(await rows.count(), 8);
    for (let i = 0; i < 8; i += 1) {
      const row = rows.nth(i);
      assert.ok((await row.locator('.planet-name').textContent()).trim().length > 0);
      assert.match(await row.locator('.planet-distance').textContent(), /\d/);
      assert.equal(await row.locator('.btn-target').count(), 1);
      assert.equal(await row.locator('.btn-info').count(), 1);
    }

    const saturnTarget = page.locator('#planet-list .btn-target[data-planet="saturn"]');
    await saturnTarget.click();
    assert.equal(await saturnTarget.getAttribute('aria-pressed'), 'true');
    assert.equal(await saturnTarget.textContent(), 'Batalkan Tujuan');
    await saturnTarget.click();
    assert.equal(await saturnTarget.getAttribute('aria-pressed'), 'false');
    assert.equal(await saturnTarget.textContent(), 'Jadikan Tujuan');

    const marsTarget = page.locator('#planet-list .btn-target[data-planet="mars"]');
    await marsTarget.click();
    assert.equal(await marsTarget.getAttribute('aria-pressed'), 'true');

    await page.locator('#planet-list .btn-info[data-planet="jupiter"]').click();
    await page.waitForSelector('#info-panel:not([hidden])');
    assert.equal(await page.locator('#info-name').textContent(), 'Jupiter');
    assert.ok((await page.locator('#info-description').textContent()).trim().length > 20);
    const labels = await page.locator('#info-facts dt').allTextContents();
    assert.deepEqual(labels, ['Diameter', 'Jarak dari Matahari', 'Panjang hari', 'Panjang tahun']);
    assert.deepEqual(await page.locator('#info-facts dd').allTextContents(), [
      '142.984 km',
      '778,5 juta km',
      '9,9 jam',
      '4.331 hari Bumi (11,9 tahun Bumi)',
    ]);
    await page.locator('#info-close').click();
    await page.waitForSelector('#info-panel', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').isVisible(), true);

    await page.locator('#planet-list .btn-info[data-planet="earth"]').click();
    await page.waitForSelector('#info-panel:not([hidden])');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#info-panel', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').isVisible(), true, 'pause tetap terbuka');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#pause-menu', { state: 'hidden' });
    assert.equal(await page.locator('#hud').isVisible(), true);

    await page.keyboard.press('Escape');
    await waitPaused(page);
    const positionBeforeCancel = (await getState(page)).position;

    await page.locator('#btn-restart').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.locator('#confirm-cancel').click();
    await page.waitForSelector('#confirm-dialog', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').isVisible(), true);
    assert.deepEqual((await getState(page)).position, positionBeforeCancel);

    await page.locator('#btn-restart').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.locator('#confirm-ok').click();
    await waitPlaying(page);
    await page.waitForSelector('#confirm-dialog', { state: 'hidden' });

    await page.keyboard.press('Escape');
    await waitPaused(page);
    assert.deepEqual((await getState(page)).position, WORLD.spawn);

    await page.locator('#btn-menu').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.locator('#confirm-ok').click();
    await waitStart(page);
    assert.equal(await page.locator('#btn-primary').textContent(), 'Lanjutkan Petualangan');
    assert.equal(await page.locator('#hud').isHidden(), true);

    await page.locator('#btn-primary').click();
    await waitPlaying(page);
    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.locator('#btn-menu').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.locator('#confirm-ok').click();
    await waitStart(page);

    await page.locator('#btn-new').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.locator('#confirm-cancel').click();
    await page.waitForSelector('#confirm-dialog', { state: 'hidden' });
    assert.equal(await page.locator('#start-screen').isVisible(), true);

    await page.locator('#btn-new').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.locator('#confirm-ok').click();
    await waitPlaying(page);

    await page.keyboard.press('Escape');
    await waitPaused(page);
    assert.deepEqual((await getState(page)).position, WORLD.spawn);
    assert.deepEqual(await getSettings(page), {
      selectedShip: 'ship_02',
      soundEnabled: false,
      hudOpacity: 0.5,
    });

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('input tidak macet saat blur/pointer lock hilang', async () => {
  await withPage(async ({ page, errors, pageErrors }) => {
    await page.locator('#btn-primary').click();
    await waitPlaying(page);

    await page.keyboard.down('KeyW');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ArrowLeft');

    await page.keyboard.press('Escape');
    await waitPaused(page);
    const firstPause = await getState(page);

    await page.locator('#btn-resume').click();
    await page.waitForSelector('#pause-menu', { state: 'hidden' });
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await waitPaused(page);
    const secondPause = await getState(page);

    sameVectorWithin(secondPause.position, firstPause.position);
    assert.ok(Math.abs(secondPause.rotation.y - firstPause.rotation.y) <= 1e-6);

    await page.locator('#btn-resume').click();
    await page.waitForSelector('#pause-menu', { state: 'hidden' });
    await page.locator('#scene').click();
    await waitPointerLock(page);

    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#pause-menu').isVisible(), true, 'pause terlihat satu kali');
    assert.equal(await page.locator('#confirm-dialog').isHidden(), true);
    assert.equal(await page.locator('#info-panel').isHidden(), true);
    assert.equal(await page.locator('#settings-panel').isHidden(), true);
    assert.equal(await page.locator('#hud').isVisible(), true);

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('aktivasi ganda tidak menumpuk overlay atau memicu aksi dua kali', async () => {
  await withPage(async ({ page, errors, pageErrors }) => {
    await page.locator('#btn-primary').click();
    await waitPlaying(page);
    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.locator('#btn-menu').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.locator('#confirm-ok').click();
    await waitStart(page);
    assert.equal(await page.locator('#btn-new').isVisible(), true);

    await page.locator('#btn-new').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.evaluate(() => {
      const button = document.querySelector('#confirm-ok');
      button.click();
      button.click();
    });
    await waitPlaying(page);
    await page.waitForSelector('#confirm-dialog', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').isHidden(), true);
    assert.equal(await page.locator('#start-screen').isHidden(), true);

    await page.keyboard.press('Escape');
    await waitPaused(page);
    assert.equal(await page.locator('#hud').isVisible(), true);

    await page.locator('#btn-restart').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    await page.evaluate(() => {
      const button = document.querySelector('#confirm-cancel');
      button.click();
      button.click();
    });
    await page.waitForSelector('#confirm-dialog', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').isVisible(), true);
    assert.equal(await page.locator('#confirm-dialog').isHidden(), true);
    assert.equal(await page.locator('#info-panel').isHidden(), true);
    assert.equal(await page.locator('#settings-panel').isHidden(), true);

    const venusTarget = page.locator('#planet-list .btn-target[data-planet="venus"]');
    await venusTarget.click({ clickCount: 2 });
    assert.equal(await venusTarget.getAttribute('aria-pressed'), 'false');
    assert.equal(await venusTarget.textContent(), 'Jadikan Tujuan');
    assert.equal(await page.locator('#planet-list .planet-row').count(), 8);
    assert.equal(await page.locator('#pause-menu').isVisible(), true);

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('dialog modal menahan fokus dan membuat latar inert', async () => {
  await withPage(async ({ page, errors, pageErrors }) => {
    await page.locator('#btn-settings-start').click();
    await page.waitForSelector('#settings-panel:not([hidden])');
    assert.equal(await page.locator('#start-screen').evaluate((el) => el.inert), true);
    assert.equal(await page.locator('#settings-panel').evaluate((el) => el.inert), false);

    const settingsFocus = [];
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Tab');
      settingsFocus.push(
        await page.evaluate(() => ({
          id: document.activeElement?.id,
          inside: document
            .getElementById('settings-panel')
            .contains(document.activeElement),
        })),
      );
    }
    assert.ok(
      settingsFocus.every((item) => item.inside),
      `Tab keluar dialog pengaturan: ${JSON.stringify(settingsFocus)}`,
    );
    assert.ok(
      settingsFocus.some((item) => item.id === 'settings-close'),
      `fokus berputar ke awal: ${JSON.stringify(settingsFocus)}`,
    );
    await page.keyboard.press('Shift+Tab');
    assert.equal(
      await page.evaluate(() =>
        document.getElementById('settings-panel').contains(document.activeElement),
      ),
      true,
      'Shift+Tab tetap dalam dialog',
    );

    await page.keyboard.press('Escape');
    await page.waitForSelector('#settings-panel', { state: 'hidden' });
    assert.equal(await page.locator('#start-screen').evaluate((el) => el.inert), false);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'btn-settings-start');

    await page.locator('#btn-primary').click();
    await waitPlaying(page);
    await page.keyboard.press('Escape');
    await waitPaused(page);
    await page.locator('#btn-settings-pause').click();
    await page.waitForSelector('#settings-panel:not([hidden])');
    assert.equal(await page.locator('#pause-menu').evaluate((el) => el.inert), true);
    assert.equal(await page.locator('#settings-panel').evaluate((el) => el.inert), false);
    for (let i = 0; i < 5; i += 1) {
      await page.keyboard.press('Tab');
      assert.equal(
        await page.evaluate(() =>
          document.getElementById('settings-panel').contains(document.activeElement),
        ),
        true,
        'Tab tetap dalam pengaturan di atas jeda',
      );
    }
    await page.locator('#settings-close').click();
    await page.waitForSelector('#settings-panel', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').evaluate((el) => el.inert), false);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'btn-settings-pause');

    await page.locator('#btn-restart').click();
    await page.waitForSelector('#confirm-dialog:not([hidden])');
    assert.equal(await page.locator('#pause-menu').evaluate((el) => el.inert), true);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'confirm-cancel');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'confirm-ok');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'confirm-cancel');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'confirm-ok');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#confirm-dialog', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').evaluate((el) => el.inert), false);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'btn-restart');

    await page.locator('#planet-list .btn-info[data-planet="earth"]').click();
    await page.waitForSelector('#info-panel:not([hidden])');
    assert.equal(await page.locator('#pause-menu').evaluate((el) => el.inert), true);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'info-close');
    await page.locator('#info-close').click();
    await page.waitForSelector('#info-panel', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').evaluate((el) => el.inert), false);

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('laptop layar sentuh dengan pointer presisi tetap memakai kontrol desktop', async () => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  try {
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = (query) => {
        if (query === '(pointer: coarse)') {
          return {
            matches: false,
            media: query,
            onchange: null,
            addEventListener() {},
            removeEventListener() {},
            addListener() {},
            removeListener() {},
            dispatchEvent: () => false,
          };
        }
        return original(query);
      };
    });
    await page.goto(server.url, { waitUntil: 'load' });
    await waitForStart(page);
    assert.equal(
      await page.evaluate(() => navigator.maxTouchPoints > 0),
      true,
      'konteks memiliki kemampuan sentuh',
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.classList.contains('touch-mode')),
      false,
      'pointer presisi tidak memaksa mode sentuh',
    );
    await page.locator('#btn-primary').click();
    await waitPlaying(page);
    assert.equal(await page.locator('#touch-controls').isHidden(), true);
    assert.match(await page.locator('#hint-text').textContent(), /W A S D/);
    await page.locator('#scene').click();
    await waitPointerLock(page);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});
