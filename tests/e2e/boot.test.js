import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser, openPage, startServer, waitForStart } from './helpers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const VIEWPORT = { width: 1280, height: 800 };

test('boot menampilkan start screen dan kanvas 3D bertekstur', async () => {
  const server = await startServer();
  const browser = await launchBrowser();
  try {
    const { context, page, errors, pageErrors } = await openPage(browser, {
      viewport: VIEWPORT,
      url: server.url,
    });
    await waitForStart(page);

    assert.equal(
      await page.evaluate(() => document.getElementById('loading-screen').hidden),
      true,
      'loading screen tersembunyi setelah boot',
    );

    const title = page.locator('#start-title');
    assert.equal(await title.isVisible(), true, 'judul terlihat');
    assert.equal(await title.textContent(), 'Jelajah Antariksa');

    assert.equal(
      await page.locator('#btn-primary').textContent(),
      'Mulai Penjelajahan',
    );
    assert.equal(
      await page.evaluate(() => document.getElementById('hud').hidden),
      true,
      'HUD tersembunyi di start screen',
    );

    const box = await page.locator('#scene').boundingBox();
    assert.deepEqual(box, {
      x: 0,
      y: 0,
      width: VIEWPORT.width,
      height: VIEWPORT.height,
    });

    await page.evaluate(() => {
      document.getElementById('start-screen').hidden = true;
    });
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }),
    );

    const shot = await page.screenshot({ clip: { ...VIEWPORT, x: 0, y: 0 } });
    assert.ok(shot.length > 30000, `screenshot kanvas ${shot.length} byte > 30.000`);
    const artifactsDir = path.join(ROOT, 'artifacts');
    fs.mkdirSync(artifactsDir, { recursive: true });
    fs.writeFileSync(path.join(artifactsDir, 'boot-scene.png'), shot);

    assert.deepEqual(errors, [], 'tidak ada console error');
    assert.deepEqual(pageErrors, [], 'tidak ada page error');
    await context.close();
  } finally {
    await browser.close();
    await server.close();
  }
});
