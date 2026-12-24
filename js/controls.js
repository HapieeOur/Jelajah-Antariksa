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

  const isBoostActive = () => keys.has('ShiftLeft') || keys.has('ShiftRight');
  const isBoostKey = (code) => code === 'ShiftLeft' || code === 'ShiftRight';

  const notifyBoost = () => {
    try {
      onBoostChange(isBoostActive());
    } catch {
      // Callback boost tidak boleh menghentikan input.
    }
  };

  const reset = () => {
    keys.clear();
    pendingYaw = 0;
    pendingPitch = 0;
    notifyBoost();
  };

  const requestPointerLock = () => {
    if (isPointerLocked()) return;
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
    const forward = held('KeyW') - held('KeyS');
    const strafe = held('KeyD') - held('KeyA');
    const vertical = held('Space') - held('KeyC');
    const yawDelta =
      pendingYaw + (held('ArrowLeft') - held('ArrowRight')) * LIMITS.turnSpeed * seconds;
    const pitchDelta =
      pendingPitch + (held('ArrowUp') - held('ArrowDown')) * LIMITS.turnSpeed * seconds;
    const boost = isBoostActive();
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
