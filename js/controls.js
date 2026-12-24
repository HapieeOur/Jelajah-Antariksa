import { LIMITS } from './config.js';

const ARROW_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

function detectTouch() {
  try {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    return coarse || navigator.maxTouchPoints > 0;
  } catch {
    return (navigator.maxTouchPoints || 0) > 0;
  }
}

function isTextInput(target) {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('input, textarea, select'));
}

function zeroInput() {
  return {
    forward: 0,
    strafe: 0,
    vertical: 0,
    yawDelta: 0,
    pitchDelta: 0,
    boost: false,
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function applyDeadzone(nx, ny) {
  const magnitude = Math.hypot(nx, ny);
  if (magnitude <= LIMITS.joystickDeadzone) return { x: 0, y: 0 };
  const scaled = Math.min(1, (magnitude - LIMITS.joystickDeadzone) / (1 - LIMITS.joystickDeadzone));
  return { x: (nx / magnitude) * scaled, y: (ny / magnitude) * scaled };
}

function createJoystickState(el) {
  return {
    el,
    knob: el ? el.querySelector('.joystick-knob') : null,
    pointerId: null,
    nx: 0,
    ny: 0,
  };
}

export function createControls(
  canvas,
  {
    onPointerLockLost = () => {},
    onGesture = () => {},
    onBoostChange = () => {},
  } = {},
) {
  const touch = detectTouch();
  document.documentElement.classList.toggle('touch-mode', touch);

  const keys = new Set();
  let enabled = false;
  let pendingYaw = 0;
  let pendingPitch = 0;
  let locked = false;
  let hadLock = false;
  let gestureFired = false;

  const touchListeners = [];
  const addTouchListener = (target, type, handler) => {
    target.addEventListener(type, handler);
    touchListeners.push({ target, type, handler });
  };

  const isPointerLocked = () => document.pointerLockElement === canvas;

  const fireGesture = () => {
    if (gestureFired) return;
    gestureFired = true;
    try {
      onGesture();
    } catch {
      // Callback gesture tidak boleh menghentikan input.
    }
  };

  const touchPointers = {
    up: new Set(),
    down: new Set(),
    boost: new Set(),
  };

  const isBoostActive = () =>
    keys.has('ShiftLeft') || keys.has('ShiftRight') || touchPointers.boost.size > 0;
  const isBoostKey = (code) => code === 'ShiftLeft' || code === 'ShiftRight';

  const notifyBoost = () => {
    try {
      onBoostChange(isBoostActive());
    } catch {
      // Callback boost tidak boleh menghentikan input.
    }
  };

  const joyLeft = createJoystickState(touch ? document.getElementById('joystick-left') : null);
  const joyRight = createJoystickState(touch ? document.getElementById('joystick-right') : null);

  const buttonConfigs = [];
  if (touch) {
    for (const [id, set] of [
      ['btn-up', touchPointers.up],
      ['btn-down', touchPointers.down],
      ['btn-boost', touchPointers.boost],
    ]) {
      const el = document.getElementById(id);
      if (el) buttonConfigs.push({ el, set });
    }
  }

  const updateJoystick = (state, event) => {
    if (!state.el || !state.knob) return;
    const rect = state.el.getBoundingClientRect();
    const knobWidth = state.knob.offsetWidth || 40;
    const maxTravel = Math.max(0, rect.width / 2 - knobWidth / 2);
    let dx = event.clientX - (rect.left + rect.width / 2);
    let dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    if (distance > maxTravel && distance > 0) {
      dx = (dx / distance) * maxTravel;
      dy = (dy / distance) * maxTravel;
    }
    if (maxTravel > 0) {
      state.nx = dx / maxTravel;
      state.ny = dy / maxTravel;
    } else {
      state.nx = 0;
      state.ny = 0;
    }
    state.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  const clearJoystick = (state) => {
    const pointerId = state.pointerId;
    state.pointerId = null;
    state.nx = 0;
    state.ny = 0;
    if (state.knob) state.knob.style.transform = '';
    if (pointerId !== null && state.el) {
      try {
        if (state.el.hasPointerCapture?.(pointerId)) state.el.releasePointerCapture(pointerId);
      } catch {
        // Pointer capture mungkin sudah dilepas browser.
      }
    }
  };

  const attachJoystick = (state) => {
    if (!state.el || !state.knob) return;
    const onDown = (event) => {
      if (!enabled || state.pointerId !== null) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      state.pointerId = event.pointerId;
      try {
        state.el.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture dapat ditolak; drag tetap dilacak lewat event.
      }
      updateJoystick(state, event);
    };
    const onMove = (event) => {
      if (!enabled || state.pointerId !== event.pointerId) return;
      event.preventDefault();
      updateJoystick(state, event);
    };
    const onEnd = (event) => {
      if (state.pointerId !== event.pointerId) return;
      clearJoystick(state);
    };
    addTouchListener(state.el, 'pointerdown', onDown);
    addTouchListener(state.el, 'pointermove', onMove);
    addTouchListener(state.el, 'pointerup', onEnd);
    addTouchListener(state.el, 'pointercancel', onEnd);
    addTouchListener(state.el, 'lostpointercapture', onEnd);
  };

  const syncButton = (config) => {
    config.el.classList.toggle('is-active', config.set.size > 0);
  };

  const attachButton = (config) => {
    const { el, set } = config;
    const onDown = (event) => {
      if (!enabled) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      set.add(event.pointerId);
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture dapat ditolak; tombol tetap aktif sampai pointerup.
      }
      syncButton(config);
      notifyBoost();
    };
    const onEnd = (event) => {
      if (!set.delete(event.pointerId)) return;
      try {
        if (el.hasPointerCapture?.(event.pointerId)) el.releasePointerCapture(event.pointerId);
      } catch {
        // Abaikan kegagalan pelepasan pointer capture.
      }
      syncButton(config);
      notifyBoost();
    };
    addTouchListener(el, 'pointerdown', onDown);
    addTouchListener(el, 'pointerup', onEnd);
    addTouchListener(el, 'pointercancel', onEnd);
    addTouchListener(el, 'lostpointercapture', onEnd);
  };

  if (touch) {
    attachJoystick(joyLeft);
    attachJoystick(joyRight);
    for (const config of buttonConfigs) attachButton(config);
    const touchControlsEl = document.getElementById('touch-controls');
    if (touchControlsEl) {
      addTouchListener(touchControlsEl, 'contextmenu', (event) => event.preventDefault());
    }
  }

  const reset = () => {
    keys.clear();
    pendingYaw = 0;
    pendingPitch = 0;
    clearJoystick(joyLeft);
    clearJoystick(joyRight);
    for (const config of buttonConfigs) {
      config.set.clear();
      syncButton(config);
    }
    notifyBoost();
  };

  const requestPointerLock = () => {
    if (touch || isPointerLocked()) return;
    try {
      const result = canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') {
        result.catch(() => {});
      }
    } catch {
      // Pointer lock dapat ditolak browser; permainan tetap berjalan tanpa itu.
    }
  };

  const exitPointerLock = () => {
    if (!isPointerLocked()) return;
    try {
      document.exitPointerLock();
    } catch {
      // Abaikan kegagalan pelepasan pointer lock.
    }
  };

  const onKeyDown = (event) => {
    fireGesture();
    if (!enabled || event.repeat) return;
    if (isTextInput(event.target)) return;
    keys.add(event.code);
    if (isBoostKey(event.code)) notifyBoost();
    if (event.code === 'Space' || ARROW_CODES.has(event.code)) {
      event.preventDefault();
    }
  };

  const onKeyUp = (event) => {
    keys.delete(event.code);
    if (isBoostKey(event.code)) notifyBoost();
  };

  const onPointerDown = () => {
    fireGesture();
  };

  const onCanvasClick = () => {
    if (enabled && !touch && !locked) requestPointerLock();
  };

  const onMouseMove = (event) => {
    if (document.pointerLockElement !== canvas) return;
    pendingYaw -= (event.movementX || 0) * LIMITS.mouseSensitivity;
    pendingPitch -= (event.movementY || 0) * LIMITS.mouseSensitivity;
  };

  const onPointerLockChange = () => {
    const nowLocked = isPointerLocked();
    if (hadLock && !nowLocked && enabled) {
      try {
        onPointerLockLost();
      } catch {
        // Callback tidak boleh merusak pelacakan pointer lock.
      }
    }
    hadLock = nowLocked;
    locked = nowLocked;
  };

  const onVisibilityChange = () => {
    if (document.hidden) reset();
  };

  const onBlur = () => reset();
  const onPageHide = () => reset();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('click', onCanvasClick);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pagehide', onPageHide);

  const setEnabled = (value) => {
    enabled = Boolean(value);
    reset();
    if (!enabled) exitPointerLock();
  };

  const getInput = (dt) => {
    if (!enabled) {
      pendingYaw = 0;
      pendingPitch = 0;
      return zeroInput();
    }
    const seconds = typeof dt === 'number' && Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const held = (code) => (keys.has(code) ? 1 : 0);
    let forward = held('KeyW') - held('KeyS');
    let strafe = held('KeyD') - held('KeyA');
    let vertical = held('Space') - held('KeyC');
    let yawDelta =
      pendingYaw + (held('ArrowLeft') - held('ArrowRight')) * LIMITS.turnSpeed * seconds;
    let pitchDelta =
      pendingPitch + (held('ArrowUp') - held('ArrowDown')) * LIMITS.turnSpeed * seconds;
    let boost = isBoostActive();

    if (touch) {
      const left = applyDeadzone(joyLeft.nx, joyLeft.ny);
      const right = applyDeadzone(joyRight.nx, joyRight.ny);
      forward = clamp(forward - left.y, -1, 1);
      strafe = clamp(strafe + left.x, -1, 1);
      vertical = clamp(
        vertical + (touchPointers.up.size > 0 ? 1 : 0) - (touchPointers.down.size > 0 ? 1 : 0),
        -1,
        1,
      );
      boost = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchPointers.boost.size > 0;
      yawDelta -= right.x * LIMITS.turnSpeed * seconds;
      pitchDelta -= right.y * LIMITS.turnSpeed * seconds;
    }

    pendingYaw = 0;
    pendingPitch = 0;
    return { forward, strafe, vertical, yawDelta, pitchDelta, boost };
  };

  const dispose = () => {
    reset();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('click', onCanvasClick);
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('pointerlockchange', onPointerLockChange);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('pagehide', onPageHide);
    for (const { target, type, handler } of touchListeners) {
      target.removeEventListener(type, handler);
    }
    touchListeners.length = 0;
  };

  return {
    setEnabled,
    isTouch: () => touch,
    isPointerLocked,
    requestPointerLock,
    exitPointerLock,
    getInput,
    reset,
    dispose,
  };
}
