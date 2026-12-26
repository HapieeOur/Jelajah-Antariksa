import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser, openPage, startServer, waitForStart } from './helpers.js';

let server;
let browser;

const ARTIFACTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../artifacts');
fs.mkdirSync(ARTIFACTS, { recursive: true });

const MOBILE_CONTEXT = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

before(async () => {
  server = await startServer();
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function withMobile(fn, { width = 844, height = 390 } = {}) {
  const { context, page, errors, pageErrors } = await openPage(browser, {
    url: server.url,
    viewport: { width, height },
    contextOptions: MOBILE_CONTEXT,
  });
  try {
    await waitForStart(page);
    await fn({ context, page, errors, pageErrors });
  } finally {
    await context.close();
  }
}

async function createTouch(context, page) {
  const cdp = await context.newCDPSession(page);
  const send = (type, points = []) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((point) => ({
        x: point.x,
        y: point.y,
        id: point.id,
        radiusX: 8,
        radiusY: 8,
        force: 1,
      })),
    });
  return { cdp, send };
}

async function center(page, selector) {
  const box = await page.locator(selector).boundingBox();
  assert.ok(box, `${selector} memiliki bounding box`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function readHud(page) {
  return page.evaluate(() => {
    const text = (id) => document.getElementById(id).textContent.trim();
    return {
      speed: text('speed-value'),
      x: text('coord-x'),
      y: text('coord-y'),
      z: text('coord-z'),
      heading: text('compass-heading'),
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

const knobTransform = (page, selector) =>
  page.locator(selector).evaluate((el) => el.querySelector('.joystick-knob').style.transform);

const isNeutralTransform = (value) =>
  value === '' || value === 'translate(0px, 0px)' || value === 'translate(0, 0)';

async function startPlaying(page, { dismissHint = true } = {}) {
  await page.locator('#btn-primary').click();
  await page.waitForSelector('#hud:not([hidden])');
  await page.waitForSelector('#touch-controls:not([hidden])');
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
  if (dismissHint) {
    await page.locator('#hint-dismiss').click();
    await page.waitForSelector('#hint', { state: 'hidden' });
  }
}

async function waitPaused(page) {
  await page.waitForSelector('#pause-menu:not([hidden])');
}

async function waitResumed(page) {
  await page.waitForSelector('#pause-menu', { state: 'hidden' });
}

async function documentOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth,
    `${label}: scrollWidth ${metrics.scrollWidth} <= innerWidth ${metrics.innerWidth}`,
  );
  assert.ok(metrics.scrollWidth <= metrics.clientWidth + 1, `${label}: tidak ada overflow horizontal`);
  return metrics;
}

const LAYOUT_IDS = [
  'nearest-chip',
  'speed-panel',
  'coord-panel',
  'compass',
  'pause-button',
  'joystick-left',
  'joystick-right',
  'btn-up',
  'btn-down',
  'btn-boost',
];

async function visibleRects(page, ids) {
  return page.evaluate((selectors) => {
    const isVisible = (el) => {
      if (!el || el.hidden) return false;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const result = {};
    for (const id of selectors) {
      const el = document.getElementById(id);
      if (!el || !isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      result[id] = {
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
        right: rect.right,
        bottom: rect.bottom,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      };
    }
    return result;
  }, ids);
}

function assertNoRectOverlap(rects, width, height) {
  const entries = Object.entries(rects);
  for (const [id, rect] of entries) {
    assert.ok(rect.width > 0 && rect.height > 0, `${id} terlihat`);
    assert.ok(rect.x >= -1, `${id} kiri ${rect.x}`);
    assert.ok(rect.y >= -1, `${id} atas ${rect.y}`);
    assert.ok(rect.right <= width + 1, `${id} kanan ${rect.right} <= ${width}`);
    assert.ok(rect.bottom <= height + 1, `${id} bawah ${rect.bottom} <= ${height}`);
    assert.ok(rect.scrollWidth <= rect.clientWidth + 1, `${id} scrollWidth ${rect.scrollWidth} <= ${rect.clientWidth}`);
    assert.ok(
      rect.scrollHeight <= rect.clientHeight + 1,
      `${id} scrollHeight ${rect.scrollHeight} <= ${rect.clientHeight}`,
    );
  }
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const [idA, a] = entries[i];
      const [idB, b] = entries[j];
      const intersects =
        a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
      assert.equal(
        intersects,
        false,
        `${idA} (${JSON.stringify(a)}) tidak boleh menumpuk ${idB} (${JSON.stringify(b)})`,
      );
    }
  }
}

test('landscape 844x390: mulai, kontrol sentuh, ukuran target, dan tanpa overflow', async () => {
  await withMobile(async ({ page, errors, pageErrors }) => {
    await documentOverflow(page, 'start');

    const startButtons = await page.evaluate(() => {
      const visible = (el) => {
        if (!el || el.hidden) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      return [...document.querySelectorAll('#start-screen button, #start-screen .ship-option')]
        .filter(visible)
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            text: (el.textContent || '').trim(),
            x: rect.left,
            right: rect.right,
            y: rect.top,
            bottom: rect.bottom,
          };
        });
    });
    assert.ok(startButtons.length >= 4, 'tombol mulai terlihat');
    for (const box of startButtons) {
      assert.ok(box.x >= 0, `${box.text} mulai di dalam viewport kiri (${box.x})`);
      assert.ok(box.right <= 844, `${box.text} selesai di dalam viewport kanan (${box.right})`);
      assert.ok(box.y >= 0 && box.bottom <= 390, `${box.text} berada di dalam viewport vertikal`);
    }

    await page.locator('#btn-primary').click();
    await page.waitForSelector('#hud:not([hidden])');
    await page.waitForSelector('#touch-controls:not([hidden])');
    assert.equal(
      await page.evaluate(() => document.documentElement.classList.contains('touch-mode')),
      true,
      'html.touch-mode aktif',
    );
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }),
    );

    const sizes = await page.evaluate((ids) => {
      const result = {};
      for (const id of ids) {
        const rect = document.getElementById(id).getBoundingClientRect();
        result[id] = { width: rect.width, height: rect.height };
      }
      return result;
    }, ['joystick-left', 'joystick-right', 'btn-up', 'btn-down', 'btn-boost', 'pause-button', 'hint-dismiss']);
    for (const [id, size] of Object.entries(sizes)) {
      assert.ok(size.width >= 48, `${id} lebar ${size.width} >= 48`);
      assert.ok(size.height >= 48, `${id} tinggi ${size.height} >= 48`);
    }

    const rects = await visibleRects(page, LAYOUT_IDS);
    assert.equal(Object.keys(rects).length, LAYOUT_IDS.length, 'semua kontrol HUD terlihat saat bermain');
    assertNoRectOverlap(rects, 844, 390);
    await documentOverflow(page, 'playing 844x390');

    await page.screenshot({ path: path.join(ARTIFACTS, 'mobile-playing-844.png') });

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('dua joystick simultan, boost, naik/turun, dan reset sentuhan', async () => {
  await withMobile(async ({ context, page, errors, pageErrors }) => {
    await startPlaying(page);
    const { send } = await createTouch(context, page);

    const left = await center(page, '#joystick-left');
    const right = await center(page, '#joystick-right');
    const boost = await center(page, '#btn-boost');
    const up = await center(page, '#btn-up');
    const down = await center(page, '#btn-down');

    const initial = await readHud(page);
    assert.equal(initial.heading, '000°');

    const leftMoved = { x: left.x, y: left.y - 30, id: 1 };
    const rightMoved = { x: right.x + 28, y: right.y, id: 2 };
    await send('touchStart', [
      { x: left.x, y: left.y, id: 1 },
      { x: right.x, y: right.y, id: 2 },
    ]);
    await send('touchMove', [leftMoved, rightMoved]);
    for (let i = 0; i < 4; i += 1) {
      await page.waitForTimeout(150);
      await send('touchMove', [leftMoved, rightMoved]);
    }

    const moving = await readHud(page);
    assert.ok(parseSpeed(moving.speed) > 0, `kecepatan ${moving.speed} > 0`);
    assert.notEqual(moving.heading, '000°', 'heading berubah oleh joystick kanan');
    assert.ok(parseCoord(moving.z) > parseCoord(initial.z), `posisi z berubah ${moving.z}`);
    assert.ok(
      !isNeutralTransform(await knobTransform(page, '#joystick-left')),
      'knob kiri bergeser',
    );
    assert.ok(
      !isNeutralTransform(await knobTransform(page, '#joystick-right')),
      'knob kanan bergeser',
    );

    await page.evaluate(() => {
      window.__testPointers = { boost: null, up: null, down: null };
      for (const [key, selector] of [
        ['boost', '#btn-boost'],
        ['up', '#btn-up'],
        ['down', '#btn-down'],
      ]) {
        document.querySelector(selector).addEventListener(
          'pointerdown',
          (event) => {
            window.__testPointers[key] = event.pointerId;
          },
          { capture: true, once: true },
        );
      }
    });

    const boostPoint = { x: boost.x, y: boost.y, id: 3 };
    await send('touchMove', [leftMoved, rightMoved, boostPoint]);
    for (let i = 0; i < 5; i += 1) {
      await page.waitForTimeout(300);
      await send('touchMove', [leftMoved, rightMoved, boostPoint]);
    }
    const boosted = await readHud(page);
    assert.ok(parseSpeed(boosted.speed) > 320, `boost ${boosted.speed} > 320 km/s`);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      true,
      'tombol boost aktif selama ditekan',
    );
    const boostPointerId = await page.evaluate(() => window.__testPointers.boost);
    assert.equal(Number.isInteger(boostPointerId), true, 'pointer boost tercatat');

    await page.evaluate((pointerId) => {
      const el = document.getElementById('btn-boost');
      el.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          pointerId,
          pointerType: 'touch',
        }),
      );
    }, boostPointerId);
    await page.waitForTimeout(100);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      false,
      'boost dilepas',
    );
    assert.equal(
      await page.locator('#speed-panel').evaluate((el) => el.classList.contains('is-boosting')),
      false,
      'HUD tidak lagi menandai boost',
    );

    const beforeUp = await readHud(page);
    const upPoint = { x: up.x, y: up.y, id: 4 };
    await send('touchMove', [leftMoved, rightMoved, boostPoint, upPoint]);
    let afterUp = beforeUp;
    for (let i = 0; i < 80; i += 1) {
      await page.waitForTimeout(100);
      await send('touchMove', [leftMoved, rightMoved, boostPoint, upPoint]);
      afterUp = await readHud(page);
      if (parseCoord(afterUp.y) > parseCoord(beforeUp.y)) break;
    }
    assert.ok(
      parseCoord(afterUp.y) > parseCoord(beforeUp.y),
      `Naik menaikkan coord-y ${beforeUp.y} → ${afterUp.y}`,
    );
    const upPointerId = await page.evaluate(() => window.__testPointers.up);
    await page.evaluate((pointerId) => {
      const el = document.getElementById('btn-up');
      el.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          pointerId,
          pointerType: 'touch',
        }),
      );
    }, upPointerId);

    const beforeDown = await readHud(page);
    const downPoint = { x: down.x, y: down.y, id: 5 };
    await send('touchMove', [leftMoved, rightMoved, boostPoint, upPoint, downPoint]);
    let afterDown = beforeDown;
    for (let i = 0; i < 100; i += 1) {
      await page.waitForTimeout(100);
      await send('touchMove', [leftMoved, rightMoved, boostPoint, upPoint, downPoint]);
      afterDown = await readHud(page);
      if (parseCoord(afterDown.y) < parseCoord(beforeDown.y)) break;
    }
    assert.ok(
      parseCoord(afterDown.y) < parseCoord(beforeDown.y),
      `Turun menurunkan coord-y ${beforeDown.y} → ${afterDown.y}`,
    );

    await send('touchEnd');
    await page.waitForTimeout(100);
    assert.equal(isNeutralTransform(await knobTransform(page, '#joystick-left')), true);
    assert.equal(isNeutralTransform(await knobTransform(page, '#joystick-right')), true);
    const coastingStart = parseSpeed((await readHud(page)).speed);
    let coastingEnd = coastingStart;
    for (let i = 0; i < 60; i += 1) {
      await page.waitForTimeout(250);
      coastingEnd = parseSpeed((await readHud(page)).speed);
      if (coastingEnd < coastingStart) break;
    }
    assert.ok(coastingEnd < coastingStart, `kecepatan menurun ${coastingStart} → ${coastingEnd}`);

    await page.setViewportSize({ width: 740, height: 360 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(ARTIFACTS, 'mobile-playing-740.png') });

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('tidak ada tumpang tindih HUD/kontrol dan panel dapat di-scroll pada 844x390 dan 740x360', async () => {
  const checkLayout = async (width, height) => {
    await withMobile(
      async ({ page, errors, pageErrors }) => {
        const label = `${width}x${height}`;
        await documentOverflow(page, `${label} start`);

        await page.locator('#btn-primary').click();
        await page.waitForSelector('#hud:not([hidden])');
        await page.waitForSelector('#touch-controls:not([hidden])');
        await page.locator('#hint-dismiss').click();
        await page.waitForSelector('#hint', { state: 'hidden' });
        await page.evaluate(
          () =>
            new Promise((resolve) => {
              requestAnimationFrame(() => requestAnimationFrame(resolve));
            }),
        );

        const rects = await visibleRects(page, LAYOUT_IDS);
        assert.equal(Object.keys(rects).length, LAYOUT_IDS.length, `${label}: semua elemen terlihat`);
        assertNoRectOverlap(rects, width, height);
        await documentOverflow(page, `${label} play`);

        await page.locator('#pause-button').click();
        await waitPaused(page);
        await documentOverflow(page, `${label} pause`);
        assert.equal(await page.locator('#touch-controls').isHidden(), true, `${label}: kontrol sentuh tersembunyi saat jeda`);

        const pauseMetrics = await page.evaluate(() => {
          const panel = document.querySelector('#pause-menu .pause-panel');
          const buttons = [...document.querySelectorAll('#pause-menu button')]
            .filter((el) => !el.hidden && el.getBoundingClientRect().height > 0)
            .map((el) => {
              const rect = el.getBoundingClientRect();
              return { height: rect.height, width: rect.width };
            });
          return {
            scrollHeight: panel.scrollHeight,
            clientHeight: panel.clientHeight,
            scrollWidth: panel.scrollWidth,
            clientWidth: panel.clientWidth,
            buttons,
          };
        });
        assert.ok(
          pauseMetrics.scrollHeight > pauseMetrics.clientHeight,
          `${label}: panel jeda dapat di-scroll vertikal (${pauseMetrics.scrollHeight} > ${pauseMetrics.clientHeight})`,
        );
        assert.ok(pauseMetrics.scrollWidth <= pauseMetrics.clientWidth + 1, `${label}: panel jeda tanpa overflow horizontal`);
        for (const size of pauseMetrics.buttons) {
          assert.ok(size.height >= 44, `${label}: tombol jeda tinggi ${size.height} >= 44`);
          assert.ok(size.width >= 44, `${label}: tombol jeda lebar ${size.width} >= 44`);
        }
        const resumeSize = await page.locator('#btn-resume').boundingBox();
        assert.ok(resumeSize && resumeSize.height >= 48, `${label}: tombol utama jeda >= 48px`);

        const lastInfo = page.locator('#planet-list .planet-row:last-child .btn-info');
        await lastInfo.scrollIntoViewIfNeeded();
        const lastBox = await lastInfo.boundingBox();
        assert.ok(lastBox, `${label}: tombol info terakhir dapat dijangkau`);
        assert.ok(lastBox.y >= 0 && lastBox.y + lastBox.height <= height + 1, `${label}: tombol info terakhir di dalam viewport setelah scroll`);
        const panelScrollTop = await page
          .locator('#pause-menu .pause-panel')
          .evaluate((el) => el.scrollTop);
        assert.ok(panelScrollTop > 0, `${label}: panel jeda benar-benar ter-scroll`);

        await page.locator('#btn-settings-pause').click();
        await page.waitForSelector('#settings-panel:not([hidden])');
        await documentOverflow(page, `${label} settings`);
        const settingsMetrics = await page.evaluate(() => {
          const panel = document.querySelector('#settings-panel .panel');
          return {
            scrollWidth: panel.scrollWidth,
            clientWidth: panel.clientWidth,
            rect: panel.getBoundingClientRect().toJSON(),
          };
        });
        assert.ok(settingsMetrics.scrollWidth <= settingsMetrics.clientWidth + 1);
        assert.ok(settingsMetrics.rect.left >= 0 && settingsMetrics.rect.right <= width + 1);
        const rangeHeight = await page
          .locator('#setting-hud-opacity')
          .evaluate((el) => el.getBoundingClientRect().height);
        assert.ok(rangeHeight >= 44, `${label}: slider opasitas tinggi ${rangeHeight} >= 44`);
        await page.locator('#settings-close').click();
        await page.waitForSelector('#settings-panel', { state: 'hidden' });
        assert.equal(await page.locator('#pause-menu').isVisible(), true);

        await page.locator('#planet-list .btn-info[data-planet="earth"]').click();
        await page.waitForSelector('#info-panel:not([hidden])');
        await documentOverflow(page, `${label} info`);
        const infoMetrics = await page.evaluate(() => {
          const panel = document.querySelector('#info-panel .panel');
          const rect = panel.getBoundingClientRect();
          return {
            scrollWidth: panel.scrollWidth,
            clientWidth: panel.clientWidth,
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
          };
        });
        assert.ok(infoMetrics.scrollWidth <= infoMetrics.clientWidth + 1);
        assert.ok(infoMetrics.left >= -1 && infoMetrics.right <= width + 1);
        assert.ok(infoMetrics.top >= -1 && infoMetrics.bottom <= height + 1);
        await page.locator('#info-close').click();
        await page.waitForSelector('#info-panel', { state: 'hidden' });
        assert.equal(await page.locator('#pause-menu').isVisible(), true);

        await page.locator('#btn-resume').click();
        await waitResumed(page);
        await page.waitForSelector('#touch-controls:not([hidden])');
        await documentOverflow(page, `${label} lanjut bermain`);

        assert.deepEqual(pageErrors, []);
        assert.deepEqual(errors, []);
      },
      { width, height },
    );
  };

  await checkLayout(844, 390);
  await checkLayout(740, 360);
});

test('pointer cancel, blur, long-press, dan klik ganda tidak membuat input tersangkut', async () => {
  await withMobile(async ({ context, page, errors, pageErrors }) => {
    await startPlaying(page);
    const { send } = await createTouch(context, page);
    const left = await center(page, '#joystick-left');
    const boost = await center(page, '#btn-boost');
    const leftMoved = { x: left.x, y: left.y - 30, id: 1 };
    const boostPoint = { x: boost.x, y: boost.y, id: 2 };

    await page.evaluate(() => {
      window.__boostPid = null;
      document.getElementById('btn-boost').addEventListener(
        'pointerdown',
        (event) => {
          window.__boostPid = event.pointerId;
        },
        { capture: true, once: true },
      );
    });
    await send('touchStart', [{ x: left.x, y: left.y, id: 1 }]);
    await send('touchMove', [leftMoved]);
    await page.waitForTimeout(500);
    assert.ok(parseSpeed((await readHud(page)).speed) > 0, 'bergerak sebelum boost');
    await send('touchMove', [leftMoved, boostPoint]);
    await page.waitForTimeout(300);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      true,
      'boost aktif',
    );
    const speedBeforeCancel = parseSpeed((await readHud(page)).speed);

    await send('touchCancel');
    await page.waitForTimeout(150);
    assert.equal(
      isNeutralTransform(await knobTransform(page, '#joystick-left')),
      true,
      'knob kembali netral setelah cancel',
    );
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      false,
      'boost nonaktif setelah cancel',
    );
    await page.waitForTimeout(1600);
    const speedAfterCancel = parseSpeed((await readHud(page)).speed);
    assert.ok(speedAfterCancel < speedBeforeCancel, `tanpa input kecepatan turun ${speedBeforeCancel} → ${speedAfterCancel}`);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      false,
    );

    const leftAgain = { x: left.x, y: left.y - 30, id: 3 };
    await send('touchStart', [{ x: left.x, y: left.y, id: 3 }]);
    await send('touchMove', [leftAgain]);
    await page.waitForTimeout(450);
    assert.equal(
      isNeutralTransform(await knobTransform(page, '#joystick-left')),
      false,
      'knob bergeser sebelum blur',
    );
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(150);
    assert.equal(isNeutralTransform(await knobTransform(page, '#joystick-left')), true, 'blur mereset knob');
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      false,
      'blur mereset tombol boost',
    );

    await page.locator('#pause-button').click();
    await waitPaused(page);
    await page.locator('#btn-resume').click();
    await waitResumed(page);
    await page.waitForSelector('#touch-controls:not([hidden])');
    await page.waitForTimeout(150);
    const beforeIdle = await readHud(page);
    assert.ok(parseSpeed(beforeIdle.speed) < 1, `kecepatan nol setelah lanjut: ${beforeIdle.speed}`);
    await page.waitForTimeout(800);
    const afterIdle = await readHud(page);
    assert.ok(parseSpeed(afterIdle.speed) < 1, `tetap nol tanpa input: ${afterIdle.speed}`);
    assert.equal(afterIdle.x, beforeIdle.x, 'x tidak bertambah tanpa input');
    assert.equal(afterIdle.y, beforeIdle.y, 'y tidak bertambah tanpa input');
    assert.equal(afterIdle.z, beforeIdle.z, 'z tidak bertambah tanpa input');

    await send('touchStart', [{ x: boost.x, y: boost.y, id: 4 }]);
    await page.waitForTimeout(450);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      true,
      'long-press boost aktif selama ditekan',
    );
    await send('touchEnd');
    await page.waitForTimeout(100);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      false,
      'boost lepas setelah sentuhan berakhir',
    );

    await page.locator('#btn-boost').click({ clickCount: 2 });
    await page.waitForTimeout(500);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      false,
      'klik ganda boost tidak tersangkut',
    );
    const afterDoubleClick = await readHud(page);
    assert.ok(parseSpeed(afterDoubleClick.speed) < 1, 'klik ganda tidak menambah kecepatan');
    assert.equal(afterDoubleClick.x, beforeIdle.x);
    assert.equal(afterDoubleClick.y, beforeIdle.y);
    assert.equal(afterDoubleClick.z, beforeIdle.z);

    const contextMenuPrevented = await page.evaluate(() => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      document.getElementById('touch-controls').dispatchEvent(event);
      return event.defaultPrevented;
    });
    assert.equal(contextMenuPrevented, true, 'contextmenu dicegah pada kontrol sentuh');

    await send('touchStart', [{ x: boost.x, y: boost.y, id: 5 }]);
    await page.waitForTimeout(80);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      true,
    );
    await send('touchCancel');
    await page.waitForTimeout(100);
    assert.equal(
      await page.locator('#btn-boost').evaluate((el) => el.classList.contains('is-active')),
      false,
      'pointercancel melepas boost',
    );

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });
});

test('orientasi portrait hanya memblokir perangkat sentuh dan tidak auto-resume', async () => {
  await withMobile(async ({ context, page, errors, pageErrors }) => {
    await startPlaying(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForSelector('#rotate-overlay:not([hidden])');
    await waitPaused(page);
    assert.equal(await page.locator('#touch-controls').isHidden(), true, 'kontrol sentuh tersembunyi di portrait');
    assert.equal(await page.locator('#rotate-overlay').isVisible(), true);
    const pausedHud = await readHud(page);

    const { send } = await createTouch(context, page);
    await send('touchStart', [{ x: 195, y: 560, id: 1 }]);
    await send('touchMove', [{ x: 195, y: 500, id: 1 }]);
    await page.waitForTimeout(450);
    await send('touchEnd');
    const afterPortraitTouch = await readHud(page);
    assert.equal(afterPortraitTouch.speed, pausedHud.speed);
    assert.equal(afterPortraitTouch.x, pausedHud.x);
    assert.equal(afterPortraitTouch.y, pausedHud.y);
    assert.equal(afterPortraitTouch.z, pausedHud.z);

    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForSelector('#rotate-overlay', { state: 'hidden' });
    assert.equal(await page.locator('#pause-menu').isVisible(), true, 'jeda tetap terbuka setelah kembali landscape');
    assert.equal(await page.locator('#touch-controls').isHidden(), true);
    await page.locator('#btn-resume').click();
    await waitResumed(page);
    await page.waitForSelector('#touch-controls:not([hidden])');
    assert.equal(await page.locator('#rotate-overlay').isHidden(), true);

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  });

  const desktop = await openPage(browser, {
    url: server.url,
    viewport: { width: 800, height: 1000 },
    contextOptions: { hasTouch: false, isMobile: false },
  });
  try {
    await waitForStart(desktop.page);
    assert.equal(await desktop.page.locator('#rotate-overlay').isHidden(), true, 'desktop portrait tidak diblokir');
    await desktop.page.locator('#btn-primary').click();
    await desktop.page.waitForSelector('#hud:not([hidden])');
    await desktop.page.waitForTimeout(200);
    assert.equal(await desktop.page.locator('#rotate-overlay').isHidden(), true);
    assert.equal(await desktop.page.locator('#touch-controls').isHidden(), true);
    await desktop.page.setViewportSize({ width: 1000, height: 800 });
    await desktop.page.waitForTimeout(150);
    await desktop.page.setViewportSize({ width: 800, height: 1000 });
    await desktop.page.waitForTimeout(250);
    assert.equal(await desktop.page.locator('#rotate-overlay').isHidden(), true);
    assert.equal(await desktop.page.locator('#pause-menu').isHidden(), true);
    assert.deepEqual(desktop.pageErrors, []);
    assert.deepEqual(desktop.errors, []);
  } finally {
    await desktop.context.close();
  }

  const portrait = await openPage(browser, {
    url: server.url,
    viewport: { width: 390, height: 844 },
    contextOptions: MOBILE_CONTEXT,
  });
  try {
    await waitForStart(portrait.page);
    await portrait.page.waitForSelector('#rotate-overlay:not([hidden])');
    assert.equal(await portrait.page.locator('#start-screen').isVisible(), true);
    const zIndexes = await portrait.page.evaluate(() => ({
      overlay: Number(getComputedStyle(document.getElementById('rotate-overlay')).zIndex),
      start: Number(getComputedStyle(document.getElementById('start-screen')).zIndex),
      loading: Number(getComputedStyle(document.getElementById('loading-screen')).zIndex),
    }));
    assert.ok(zIndexes.overlay > zIndexes.start, 'overlay rotasi di atas layar mulai');
    await portrait.page.setViewportSize({ width: 844, height: 390 });
    await portrait.page.waitForSelector('#rotate-overlay', { state: 'hidden' });
    assert.equal(await portrait.page.locator('#start-screen').isVisible(), true);
    await portrait.page.locator('#btn-primary').click();
    await portrait.page.waitForSelector('#hud:not([hidden])');
    await portrait.page.waitForSelector('#touch-controls:not([hidden])');
    await portrait.page.setViewportSize({ width: 390, height: 844 });
    await portrait.page.waitForSelector('#rotate-overlay:not([hidden])');
    await waitPaused(portrait.page);
    assert.equal(await portrait.page.locator('#touch-controls').isHidden(), true);
    assert.deepEqual(portrait.pageErrors, []);
    assert.deepEqual(portrait.errors, []);
  } finally {
    await portrait.context.close();
  }
});
