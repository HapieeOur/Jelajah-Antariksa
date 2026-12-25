const SILENT_GAIN = 0.0001;
const PAD_LEVEL = 0.06;
const PAD_LFO_DEPTH = 0.015;
const ENGINE_MIN = 0.012;
const ENGINE_RANGE = 0.05;
const BOOST_LEVEL = 0.09;
const SMOOTH_TIME = 0.12;
const MUTE_TIME = 0.08;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finiteOrZero = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

function resumeContext(context) {
  try {
    const result = context.resume();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {
    // Browser dapat menolak resume di luar gesture pengguna.
  }
}

function stopAndDisconnect(sources, nodes) {
  for (const source of sources) {
    try {
      source.stop();
    } catch {
      // Sumber mungkin belum pernah dimulai atau sudah berhenti.
    }
  }
  for (const node of nodes) {
    try {
      node.disconnect();
    } catch {
      // Node mungkin sudah terputus.
    }
  }
}

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let padGain = null;
  let lfoGain = null;
  let engineGain = null;
  let engineFilter = null;
  let boostGain = null;
  let sources = [];
  let nodes = [];
  let enabled = true;
  let targets = {
    pad: null,
    lfo: null,
    engine: null,
    filter: null,
    boost: null,
  };

  function ensureContext() {
    if (ctx) return ctx;
    let created = null;
    const localSources = [];
    const localNodes = [];
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (typeof Ctor !== 'function') return null;
      created = new Ctor();

      const makeOscillator = (type, frequency, detune) => {
        const osc = created.createOscillator();
        osc.type = type;
        osc.frequency.value = frequency;
        if (osc.detune) osc.detune.value = detune;
        localSources.push(osc);
        return osc;
      };
      const makeFilter = (type, frequency, q) => {
        const filter = created.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = frequency;
        filter.Q.value = q;
        localNodes.push(filter);
        return filter;
      };
      const makeGain = (value) => {
        const gain = created.createGain();
        gain.gain.value = value;
        localNodes.push(gain);
        return gain;
      };

      const localMasterGain = makeGain(enabled ? 1 : 0);
      localMasterGain.connect(created.destination);

      // Ambient pad: two slow detuned oscillators through a gentle lowpass.
      const padFilter = makeFilter('lowpass', 320, 0.5);
      const localPadGain = makeGain(SILENT_GAIN);
      padFilter.connect(localPadGain);
      localPadGain.connect(localMasterGain);
      const padLow = makeOscillator('sine', 55, -4);
      const padHigh = makeOscillator('triangle', 82.5, 4);
      padLow.connect(padFilter);
      padHigh.connect(padFilter);

      // Slow LFO modulates the pad gain; its depth is muted together with the pad.
      const lfo = makeOscillator('sine', 0.07, 0);
      const localLfoGain = makeGain(0);
      lfo.connect(localLfoGain);
      localLfoGain.connect(localPadGain.gain);

      // Engine: dual oscillator drone whose brightness follows speed.
      const localEngineFilter = makeFilter('lowpass', 120, 0.8);
      const localEngineGain = makeGain(SILENT_GAIN);
      localEngineFilter.connect(localEngineGain);
      localEngineGain.connect(localMasterGain);
      const engineSaw = makeOscillator('sawtooth', 46, 0);
      const engineTriangle = makeOscillator('triangle', 92, 3);
      engineSaw.connect(localEngineFilter);
      engineTriangle.connect(localEngineFilter);

      // Boost: looped filtered noise.
      const sampleRate = created.sampleRate || 48000;
      const noiseLength = Math.max(1, Math.floor(sampleRate));
      const noiseBuffer = created.createBuffer(1, noiseLength, sampleRate);
      const channel = noiseBuffer.getChannelData(0);
      for (let i = 0; i < channel.length; i += 1) {
        channel[i] = Math.random() * 2 - 1;
      }
      const noise = created.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      localSources.push(noise);
      const boostFilter = makeFilter('bandpass', 700, 0.7);
      const localBoostGain = makeGain(SILENT_GAIN);
      noise.connect(boostFilter);
      boostFilter.connect(localBoostGain);
      localBoostGain.connect(localMasterGain);

      for (const source of localSources) {
        try {
          source.start();
        } catch {
          // Abaikan sumber yang gagal dimulai; node lain tetap dapat berbunyi.
        }
      }

      ctx = created;
      masterGain = localMasterGain.gain;
      padGain = localPadGain.gain;
      lfoGain = localLfoGain.gain;
      engineGain = localEngineGain.gain;
      engineFilter = localEngineFilter.frequency;
      boostGain = localBoostGain.gain;
      sources = localSources;
      nodes = [localMasterGain, padFilter, localPadGain, localLfoGain, localEngineFilter, localEngineGain, boostFilter, localBoostGain];
      targets = { pad: null, lfo: null, engine: null, filter: null, boost: null };
      return ctx;
    } catch {
      if (created) {
        stopAndDisconnect(localSources, localNodes);
        try {
          const closing = created.close();
          if (closing && typeof closing.catch === 'function') closing.catch(() => {});
        } catch {
          // Context yang gagal dibuat tidak perlu ditutup.
        }
      }
      return null;
    }
  }

  function unlock() {
    try {
      if (!enabled) return;
      const context = ensureContext();
      if (!context) return;
      if (
        context.state !== 'running' &&
        context.state !== 'closed' &&
        typeof context.resume === 'function'
      ) {
        resumeContext(context);
      }
    } catch {
      // Audio opsional: kegagalan apa pun tidak boleh menghentikan permainan.
    }
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!ctx || !masterGain) return;
    try {
      masterGain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, MUTE_TIME);
    } catch {
      // Parameter gain dapat tidak tersedia pada implementasi AudioContext minimal.
    }
  }

  function schedule(param, key, target, now) {
    if (!param || targets[key] === target) return;
    try {
      param.setTargetAtTime(target, now, SMOOTH_TIME);
      targets[key] = target;
    } catch {
      // Lewati pembaruan parameter yang gagal.
    }
  }

  function update({ active = false, speedRatio = 0, boosting = false } = {}) {
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const ratio = clamp(finiteOrZero(speedRatio), 0, 1);
      const live = Boolean(enabled && active);
      schedule(padGain, 'pad', live ? PAD_LEVEL : SILENT_GAIN, now);
      schedule(lfoGain, 'lfo', live ? PAD_LFO_DEPTH : 0, now);
      schedule(
        engineGain,
        'engine',
        live ? ENGINE_MIN + ENGINE_RANGE * ratio : SILENT_GAIN,
        now,
      );
      schedule(engineFilter, 'filter', 120 + 380 * ratio, now);
      schedule(
        boostGain,
        'boost',
        live && boosting ? BOOST_LEVEL : SILENT_GAIN,
        now,
      );
    } catch {
      // Update audio tidak boleh mengganggu loop utama.
    }
  }

  function dispose() {
    const context = ctx;
    stopAndDisconnect(sources, nodes);
    ctx = null;
    masterGain = null;
    padGain = null;
    lfoGain = null;
    engineGain = null;
    engineFilter = null;
    boostGain = null;
    sources = [];
    nodes = [];
    targets = { pad: null, lfo: null, engine: null, filter: null, boost: null };
    if (context) {
      try {
        const closing = context.close();
        if (closing && typeof closing.catch === 'function') closing.catch(() => {});
      } catch {
        // Context mungkin sudah tertutup.
      }
    }
  }

  return {
    unlock,
    setEnabled,
    update,
    dispose,
  };
}
