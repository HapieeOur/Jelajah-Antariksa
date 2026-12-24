import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, startServer, waitForStart } from './helpers.js';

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

function installFakeAudio(presetSettings = null) {
  if (presetSettings) {
    try {
      localStorage.setItem('playerSettings', JSON.stringify(presetSettings));
    } catch {
      // Penyimpanan bisa tidak tersedia pada konteks tertentu.
    }
  }

  const state = {
    contexts: [],
    resumes: 0,
    gains: [],
    gainValues: [],
    oscillators: 0,
    buffers: 0,
  };
  window.__audio = state;

  function createParam(value, gainIndex = null) {
    const param = {
      value,
      setValueAtTime(next, time) {
        param.value = next;
        if (gainIndex !== null) {
          state.gains.push({ gain: gainIndex, target: next, time, kind: 'set' });
        }
        return param;
      },
      setTargetAtTime(next, time, constant) {
        param.value = next;
        if (gainIndex !== null) {
          state.gains.push({ gain: gainIndex, target: next, time, constant, kind: 'target' });
        }
        return param;
      },
      linearRampToValueAtTime(next, time) {
        param.value = next;
        if (gainIndex !== null) {
          state.gains.push({ gain: gainIndex, target: next, time, kind: 'linear' });
        }
        return param;
      },
      exponentialRampToValueAtTime(next) {
        param.value = next;
        return param;
      },
      cancelScheduledValues() {
        return param;
      },
    };
    return param;
  }

  class FakeAudioContext {
    constructor() {
      this.currentTime = 0;
      this.sampleRate = 48000;
      this.state = 'suspended';
      this.destination = {};
      state.contexts.push(this);
    }

    resume() {
      state.resumes += 1;
      this.state = 'running';
      return Promise.resolve();
    }

    close() {
      this.state = 'closed';
      return Promise.resolve();
    }

    createGain() {
      const index = state.gainValues.length;
      const param = createParam(1, index);
      state.gainValues.push(param);
      return {
        gain: param,
        connect() {},
        disconnect() {},
      };
    }

    createOscillator() {
      state.oscillators += 1;
      return {
        type: 'sine',
        frequency: createParam(440),
        detune: createParam(0),
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
      };
    }

    createBuffer(channels, length, sampleRate) {
      state.buffers += 1;
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        getChannelData: () => new Float32Array(length),
      };
    }

    createBufferSource() {
      state.buffers += 1;
      return {
        buffer: null,
        loop: false,
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
      };
    }

    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: createParam(350),
        Q: createParam(1),
        detune: createParam(0),
        gain: createParam(0),
        connect() {},
        disconnect() {},
      };
    }
  }

  Object.defineProperty(window, 'AudioContext', {
    value: FakeAudioContext,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, 'webkitAudioContext', {
    value: FakeAudioContext,
    configurable: true,
    writable: true,
  });
}

async function openAudioPage(presetSettings = null) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(installFakeAudio, presetSettings);
  const page = await context.newPage();
  const errors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(server.url, { waitUntil: 'load' });
  return { context, page, errors, pageErrors };
}

function readAudio(page) {
  return page.evaluate(() => {
    const state = window.__audio;
    const masterWrites = state.gains.filter((entry) => entry.gain === 0);
    return {
      contexts: state.contexts.length,
      resumes: state.resumes,
      oscillators: state.oscillators,
      buffers: state.buffers,
      masterCurrent: state.gainValues[0]?.value ?? null,
      masterLastTarget: masterWrites.at(-1)?.target ?? null,
      gainWrites: state.gains.length,
    };
  });
}

test('audio baru dibuat setelah gesture, mengikuti pengaturan suara, dan bersih saat disposisi', async () => {
  const { context, page, errors, pageErrors } = await openAudioPage();
  try {
    await waitForStart(page);
    const beforeGesture = await readAudio(page);
    assert.equal(beforeGesture.contexts, 0, 'AudioContext belum dibuat sebelum interaksi');
    assert.equal(beforeGesture.resumes, 0);
    assert.equal(beforeGesture.oscillators, 0);
    assert.equal(beforeGesture.buffers, 0);

    await page.locator('#btn-primary').click();
    await page.waitForSelector('#hud:not([hidden])');
    await page.waitForFunction(
      () => window.__audio.contexts.length >= 1 && window.__audio.resumes >= 1,
    );

    const playing = await readAudio(page);
    assert.ok(playing.contexts >= 1, 'klik mulai membuat AudioContext');
    assert.ok(playing.resumes >= 1, 'AudioContext dilanjutkan setelah gesture');
    assert.ok(playing.oscillators >= 2, `osilator prosedural dibuat (${playing.oscillators})`);
    assert.ok(playing.buffers >= 1, `buffer noise boost dibuat (${playing.buffers})`);

    await page.locator('#pause-button').click();
    await page.waitForSelector('#pause-menu:not([hidden])');
    await page.locator('#btn-settings-pause').click();
    await page.waitForSelector('#settings-panel:not([hidden])');

    await page.locator('#setting-sound').uncheck();
    await page.waitForFunction(() => {
      const stored = JSON.parse(localStorage.getItem('playerSettings'));
      return stored?.soundEnabled === false;
    });
    const muted = await readAudio(page);
    assert.equal(muted.masterLastTarget, 0, 'gain master diarahkan ke 0 saat suara dimatikan');
    assert.equal(muted.masterCurrent, 0, 'nilai gain master saat ini 0');

    await page.locator('#setting-sound').check();
    await page.waitForFunction(() => {
      const stored = JSON.parse(localStorage.getItem('playerSettings'));
      return stored?.soundEnabled === true;
    });
    const unmuted = await readAudio(page);
    assert.ok(unmuted.masterLastTarget > 0, 'gain master kembali > 0 saat suara dinyalakan');
    assert.ok(unmuted.masterCurrent > 0, 'nilai gain master saat ini > 0');
    assert.equal(unmuted.contexts, playing.contexts, 'tidak membuat AudioContext kedua');

    const disposed = await page.evaluate(async () => {
      const { createAudio } = await import('/js/audio.js');
      const instance = createAudio();
      instance.setEnabled(true);
      instance.unlock();
      instance.update({ active: true, speedRatio: 0.5, boosting: true });
      const contextCount = window.__audio.contexts.length;
      const context = window.__audio.contexts[contextCount - 1];
      instance.dispose();
      const stateAfterDispose = context.state;
      instance.update({ active: true, speedRatio: 1, boosting: false });
      instance.setEnabled(false);
      return {
        contextCount,
        stateAfterDispose,
        contextCountAfterUpdate: window.__audio.contexts.length,
      };
    });
    assert.equal(disposed.stateAfterDispose, 'closed', 'dispose menutup AudioContext');
    assert.equal(disposed.contextCount, playing.contexts + 1);
    assert.equal(
      disposed.contextCountAfterUpdate,
      disposed.contextCount,
      'update setelah dispose tidak membuat context baru',
    );

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('suara nonaktif tersimpan tidak membuat AudioContext sampai pengguna menyalakannya', async () => {
  const { context, page, errors, pageErrors } = await openAudioPage({
    selectedShip: 'ship_01',
    soundEnabled: false,
    hudOpacity: 0.8,
  });
  try {
    await waitForStart(page);
    await page.locator('#btn-primary').click();
    await page.waitForSelector('#hud:not([hidden])');

    await page.keyboard.down('KeyW');
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyW');
    const whileMuted = await readAudio(page);
    assert.equal(whileMuted.contexts, 0, 'tidak membuat context saat suara mati');
    assert.equal(whileMuted.resumes, 0);
    assert.equal(whileMuted.oscillators, 0);
    assert.equal(whileMuted.buffers, 0);

    await page.locator('#pause-button').click();
    await page.waitForSelector('#pause-menu:not([hidden])');
    await page.locator('#btn-settings-pause').click();
    await page.waitForSelector('#settings-panel:not([hidden])');
    assert.equal(await page.locator('#setting-sound').isChecked(), false);

    await page.locator('#setting-sound').check();
    await page.waitForFunction(
      () => window.__audio.contexts.length >= 1 && window.__audio.resumes >= 1,
    );
    await page.waitForFunction(() => {
      const stored = JSON.parse(localStorage.getItem('playerSettings'));
      return stored?.soundEnabled === true;
    });
    const afterEnable = await readAudio(page);
    assert.ok(afterEnable.contexts >= 1, 'menyalakan suara lewat pengaturan membuat context');
    assert.ok(afterEnable.resumes >= 1, 'context langsung dilanjutkan dari gesture');
    assert.ok(afterEnable.oscillators >= 2, 'graf audio dibuat saat diaktifkan');
    assert.ok(afterEnable.buffers >= 1);
    assert.ok(
      afterEnable.masterCurrent > 0 || afterEnable.masterLastTarget > 0,
      'master langsung aktif',
    );

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('tanpa AudioContext di browser permainan tetap berjalan tanpa error', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(() => {
    Object.defineProperty(window, 'AudioContext', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'webkitAudioContext', {
      value: undefined,
      configurable: true,
      writable: true,
    });
  });
  const page = await context.newPage();
  const errors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  try {
    await page.goto(server.url, { waitUntil: 'load' });
    await waitForStart(page);
    await page.locator('#btn-primary').click();
    await page.waitForSelector('#hud:not([hidden])');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(300);
    await page.keyboard.up('KeyW');
    await page.locator('#pause-button').click();
    await page.waitForSelector('#pause-menu:not([hidden])');
    await page.locator('#btn-settings-pause').click();
    await page.waitForSelector('#settings-panel:not([hidden])');
    await page.locator('#setting-sound').uncheck();
    await page.locator('#setting-sound').check();
    await page.waitForTimeout(100);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});
