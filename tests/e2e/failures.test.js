import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, waitForStart } from './helpers.js';

let server;
let browser;

const STORAGE_TOAST =
  'Penyimpanan lokal tidak tersedia. Progres hanya disimpan selama tab ini terbuka.';

before(async () => {
  server = await startServer();
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function withPage(fn, { initScripts = [], routes = [], cleanup = null } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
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
    if (cleanup) await cleanup();
    await context.close();
  }
}

const seedCorruptStorage = () => {
  localStorage.setItem('gameState', '{rusak');
  localStorage.setItem(
    'playerSettings',
    JSON.stringify({ selectedShip: 'ship_99', soundEnabled: 'ya', hudOpacity: 9 }),
  );
};

test('simpanan rusak jatuh ke default tanpa crash', async () => {
  await withPage(
    async ({ page, pageErrors }) => {
      const startedAt = Date.now();
      await page.goto(server.url, { waitUntil: 'load' });
      await waitForStart(page);
      const elapsed = Date.now() - startedAt;
      assert.ok(elapsed < 12000, `start tampil dalam ${elapsed}ms`);
      assert.equal((await page.locator('#btn-primary').textContent()).trim(), 'Mulai Penjelajahan');
      assert.equal(await page.locator('#btn-new').isHidden(), true);

      const startPicker = page.locator('[data-context="start"]');
      assert.equal(
        await startPicker.locator('[data-ship="ship_01"]').getAttribute('aria-pressed'),
        'true',
      );
      assert.equal(
        await startPicker.locator('[data-ship="ship_02"]').getAttribute('aria-pressed'),
        'false',
      );
      assert.equal(
        await startPicker.locator('[data-ship="ship_03"]').getAttribute('aria-pressed'),
        'false',
      );

      await page.locator('#btn-settings-start').click();
      await page.waitForSelector('#settings-panel:not([hidden])');
      assert.equal(await page.locator('#setting-sound').isChecked(), true);
      assert.equal(await page.locator('#setting-hud-opacity').inputValue(), '1');
      assert.equal((await page.locator('#hud-opacity-value').textContent()).trim(), '100%');
      await page.locator('#settings-close').click();
      await page.waitForSelector('#settings-panel', { state: 'hidden' });

      await page.locator('#btn-primary').click();
      await page.waitForSelector('#hud:not([hidden])');
      await page.waitForTimeout(300);
      assert.equal(await page.locator('#pause-menu').isHidden(), true);
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: seedCorruptStorage }] },
  );
});

test('gameState null atau array dianggap tidak ada simpanan', async () => {
  for (const raw of ['null', '[]']) {
    await withPage(
      async ({ page, pageErrors }) => {
        await page.goto(server.url, { waitUntil: 'load' });
        await waitForStart(page);
        assert.equal(await page.locator('#btn-new').isHidden(), true, `btn-new untuk ${raw}`);
        assert.equal(
          (await page.locator('#btn-primary').textContent()).trim(),
          'Mulai Penjelajahan',
          `primary untuk ${raw}`,
        );
        assert.deepEqual(pageErrors, [], `pageerror untuk ${raw}`);
      },
      {
        initScripts: [
          {
            script: (value) => localStorage.setItem('gameState', value),
            arg: raw,
          },
        ],
      },
    );
  }
});

const blockLocalStorage = () => {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('Akses penyimpanan lokal ditolak', 'SecurityError');
    },
  });
};

test('localStorage tidak tersedia: toast sekali dan main tetap berjalan', async () => {
  await withPage(
    async ({ page, pageErrors }) => {
      await page.goto(server.url, { waitUntil: 'load' });
      await waitForStart(page);

      const toast = page.locator('#toast');
      await page.waitForSelector('#toast.is-visible', { timeout: 5000 });
      assert.equal((await toast.textContent()).trim(), STORAGE_TOAST);
      assert.equal(await toast.count(), 1);

      await page.waitForFunction(
        () => !document.getElementById('toast').classList.contains('is-visible'),
        null,
        { timeout: 15000, polling: 100 },
      );
      const hiddenClass = await toast.getAttribute('class');
      assert.equal(
        hiddenClass.split(/\s+/).includes('is-visible'),
        false,
        'toast hilang setelah durasinya',
      );

      await page.locator('#btn-primary').click();
      await page.waitForSelector('#hud:not([hidden])');

      await page.locator('#pause-button').click();
      await page.waitForSelector('#pause-menu:not([hidden])');
      await page.locator('#btn-resume').click();
      await page.waitForSelector('#pause-menu', { state: 'hidden' });

      await page.locator('#pause-button').click();
      await page.waitForSelector('#pause-menu:not([hidden])');
      await page.locator('#btn-restart').click();
      await page.waitForSelector('#confirm-dialog:not([hidden])');
      await page.locator('#confirm-ok').click();
      await page.waitForSelector('#pause-menu', { state: 'hidden' });
      await page.waitForSelector('#hud:not([hidden])');

      await page.locator('#pause-button').click();
      await page.waitForSelector('#pause-menu:not([hidden])');
      await page.locator('#btn-menu').click();
      await page.waitForSelector('#confirm-dialog:not([hidden])');
      await page.locator('#confirm-ok').click();
      await page.waitForSelector('#start-screen:not([hidden])');

      assert.equal(
        (await page.locator('#btn-primary').textContent()).trim(),
        'Lanjutkan Petualangan',
        'simpanan memori dipakai untuk lanjut',
      );
      assert.equal(await page.locator('#btn-new').isVisible(), true);

      await page.locator('#btn-new').click();
      await page.waitForSelector('#confirm-dialog:not([hidden])');
      await page.locator('#confirm-ok').click();
      await page.waitForSelector('#hud:not([hidden])');

      assert.equal(await toast.count(), 1, 'elemen toast tidak bertumpuk');
      assert.equal((await toast.textContent()).trim(), STORAGE_TOAST);
      const finalClass = await toast.getAttribute('class');
      assert.equal(
        finalClass.split(/\s+/).includes('is-visible'),
        false,
        'toast tidak muncul ulang',
      );
      assert.deepEqual(pageErrors, []);
    },
    { initScripts: [{ script: blockLocalStorage }] },
  );
});

test('tekstur gagal: start cepat dan scene fallback tetap merender', async () => {
  await withPage(
    async ({ page, consoleErrors, pageErrors }) => {
      const startedAt = Date.now();
      await page.goto(server.url, { waitUntil: 'load' });
      await waitForStart(page);
      const elapsed = Date.now() - startedAt;
      assert.ok(elapsed < 12000, `start tampil dalam ${elapsed}ms`);
      assert.equal(await page.locator('#loading-screen').isHidden(), true);

      await page.locator('#btn-primary').click();
      await page.waitForSelector('#hud:not([hidden])');
      await page.locator('#hint-dismiss').click();
      await page.waitForSelector('#hint', { state: 'hidden' });
      await page.evaluate(
        () =>
          new Promise((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          }),
      );
      await page.waitForTimeout(200);
      const shot = await page.locator('#scene').screenshot();
      assert.ok(shot.length > 20000, `screenshot kanvas ${shot.length} byte`);
      assert.ok(
        consoleErrors.every((text) => /Failed to load resource|ERR_FAILED/i.test(text)),
        `console error tak terduga: ${consoleErrors.join('; ')}`,
      );
      assert.deepEqual(pageErrors, []);
    },
    {
      routes: [{ pattern: '**/assets/textures/**', handler: (route) => route.abort() }],
    },
  );
});

test('CDN Three.js gagal: layar error dan Coba Lagi memuat ulang halaman', async () => {
  await withPage(
    async ({ page }) => {
      await page.goto(server.url, { waitUntil: 'load' });
      await page.waitForSelector('#error-screen:not([hidden])', { timeout: 15000 });
      assert.equal(await page.locator('#loading-screen').isHidden(), true);
      assert.equal((await page.locator('#error-title').textContent()).trim(), 'Gagal memuat mesin 3D');
      assert.equal(
        (await page.locator('#error-message').textContent()).trim(),
        'Periksa koneksi internet lalu muat ulang.',
      );
      assert.equal((await page.locator('#error-retry').textContent()).trim(), 'Coba Lagi');

      await page.evaluate(() => {
        window.__sebelumMuatUlang = true;
      });
      const reloaded = page.waitForEvent('load', { timeout: 15000 });
      await page.locator('#error-retry').click();
      await reloaded;
      await page.waitForSelector('#error-screen:not([hidden])', { timeout: 15000 });
      assert.equal(
        await page.evaluate(() => window.__sebelumMuatUlang),
        undefined,
        'halaman benar-benar dimuat ulang',
      );
      assert.equal((await page.locator('#error-title').textContent()).trim(), 'Gagal memuat mesin 3D');
    },
    {
      routes: [{ pattern: '**/three.module.js', handler: (route) => route.abort() }],
    },
  );
});

const disableWebgl = () => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getContext(type, ...args) {
    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
    return original.call(this, type, ...args);
  };
};

test('WebGL tidak tersedia: layar error dan Coba Lagi memuat ulang halaman', async () => {
  await withPage(
    async ({ page }) => {
      await page.goto(server.url, { waitUntil: 'load' });
      await page.waitForSelector('#error-screen:not([hidden])', { timeout: 15000 });
      assert.equal(await page.locator('#loading-screen').isHidden(), true);
      assert.equal(
        (await page.locator('#error-title').textContent()).trim(),
        'Browser ini belum mendukung WebGL',
      );
      assert.equal(
        (await page.locator('#error-message').textContent()).trim(),
        'Aktifkan WebGL atau gunakan browser modern lain, lalu coba lagi.',
      );
      assert.equal((await page.locator('#error-retry').textContent()).trim(), 'Coba Lagi');

      await page.evaluate(() => {
        window.__sebelumMuatUlang = true;
      });
      const reloaded = page.waitForEvent('load', { timeout: 15000 });
      await page.locator('#error-retry').click();
      await reloaded;
      await page.waitForSelector('#error-screen:not([hidden])', { timeout: 15000 });
      assert.equal(
        await page.evaluate(() => window.__sebelumMuatUlang),
        undefined,
        'halaman benar-benar dimuat ulang',
      );
      assert.equal(
        (await page.locator('#error-title').textContent()).trim(),
        'Browser ini belum mendukung WebGL',
      );
    },
    { initScripts: [{ script: disableWebgl }] },
  );
});

test('batas waktu loading 10 detik: start tetap tampil dengan Bumi fallback', async () => {
  let releaseDelay;
  let routeReleased = false;
  let delayTimer = null;
  const delayGate = new Promise((resolve) => {
    releaseDelay = resolve;
  });

  const handleEarth = async (route) => {
    if (!delayTimer) delayTimer = setTimeout(releaseDelay, 12000);
    await delayGate;
    routeReleased = true;
    try {
      await route.abort();
    } catch {
      // Konteks bisa sudah ditutup saat test selesai.
    }
  };

  await withPage(
    async ({ page, pageErrors }) => {
      const startedAt = Date.now();
      // 'load' bisa tertahan oleh gambar tekstur yang sengaja digantung; ukur dari commit navigasi.
      await page.goto(server.url, { waitUntil: 'commit' });
      await page.waitForSelector('#start-screen:not([hidden])', { timeout: 15000 });
      const elapsed = Date.now() - startedAt;
      assert.ok(elapsed <= 11500, `start tampil dalam ${elapsed}ms`);
      assert.equal(routeReleased, false, 'start tampil sebelum route 12 detik dilepas');
      assert.equal(await page.locator('#loading-screen').isHidden(), true);

      await page.locator('#btn-primary').click();
      await page.waitForSelector('#hud:not([hidden])');
      await page.waitForTimeout(300);
      assert.equal(await page.locator('#pause-menu').isHidden(), true);
      assert.deepEqual(pageErrors, []);
    },
    {
      routes: [{ pattern: '**/assets/textures/earth.jpg', handler: handleEarth }],
      cleanup: () => {
        if (delayTimer) clearTimeout(delayTimer);
        releaseDelay();
      },
    },
  );
});
