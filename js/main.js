import { EARTH, EARTH_APPROACH, LIMITS, PLANETS, SURFACE, SUN, WORLD } from './config.js';
import { createAudio } from './audio.js';
import { createControls } from './controls.js';
import {
  createFlightState,
  createOrbitReturnState,
  createSurfaceFlightState,
  hasExitedTrigger,
  shouldEnterSurface,
  stepFlight,
  stepSurfaceFlight,
} from './flight.js';
import { createHud } from './hud.js';
import { formatKm, surfaceDistance } from './navigation.js';
import { createPlanets, loadPlanetTextures } from './planets.js';
import { createScene } from './scene.js';
import { createSurface } from './surface.js';
import { createShip } from './ship.js';
import { createStorage, sanitizeSettings } from './storage.js';
import { createUI } from './ui.js';

const canvas = document.getElementById('scene');
const touchControlsEl = document.getElementById('touch-controls');
const pauseButton = document.getElementById('pause-button');
const COLLISION_BODIES = [SUN, ...PLANETS];
const STORAGE_TOAST =
  'Penyimpanan lokal tidak tersedia. Progres hanya disimpan selama tab ini terbuka.';

const storage = createStorage();
let settings = storage.loadPlayerSettings();
const audio = createAudio();
audio.setEnabled(settings.soundEnabled);

let ui = null;
let world = null;
let planets = null;
let ship = null;
let hud = null;
let controls = null;
let flight = null;
let mode = 'loading';
let blocked = false;
let targetId = null;
let infoFromPlay = false;
let hintShown = false;
let lastFrame = null;
let autosaveAcc = 0;
let storageToastShown = false;
let hasSave = false;
let lastSaved = null;
let environment = 'orbit';
let transitioning = false;
let orbitReturn = null;
let surface = null;
let surfaceBlocked = false;
let surfaceHintShown = false;
let earthDetailRequested = false;

function hasWebGL() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function buildPlanetRows(position) {
  return PLANETS.map((planet) => ({
    id: planet.id,
    name: planet.name,
    distanceText: formatKm(surfaceDistance(position, planet), 0),
  }));
}

function notifyStorageOnce() {
  if (storageToastShown) return;
  storageToastShown = true;
  ui.toast(STORAGE_TOAST);
}

function applyEnvironment(next) {
  environment = next;
  world?.setEnvironment(next);
  if (planets) planets.group.visible = next === 'orbit';
  if (surface) surface.group.visible = next === 'surface';
  if (ship?.object) {
    const parent = next === 'surface' && surface ? surface.group : world?.scene;
    if (parent) parent.add(ship.object);
  }
  hud?.setEnvironment(next);
  hud?.setTarget(next === 'orbit' ? targetId : null);
}

function fadeScene(opaque, durationMs) {
  return new Promise((resolve) => {
    const fade = document.getElementById('scene-fade');
    if (!fade) {
      resolve();
      return;
    }
    let reducedMotion = false;
    try {
      reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      reducedMotion = false;
    }
    if (reducedMotion || durationMs <= 0) {
      fade.style.transitionDuration = '0ms';
      fade.classList.toggle('is-opaque', opaque);
      resolve();
      return;
    }
    fade.style.transitionDuration = `${durationMs}ms`;
    fade.classList.toggle('is-opaque', opaque);
    let settled = false;
    let timerId = null;
    const onTransitionEnd = (event) => {
      if (event.target === fade && event.propertyName === 'opacity') finish();
    };
    const finish = () => {
      if (settled) return;
      settled = true;
      fade.removeEventListener('transitionend', onTransitionEnd);
      if (timerId !== null) window.clearTimeout(timerId);
      resolve();
    };
    fade.addEventListener('transitionend', onTransitionEnd);
    timerId = window.setTimeout(finish, durationMs + 80);
  });
}

function maybeLoadEarthDetail(position) {
  if (environment !== 'orbit' || earthDetailRequested || !position || !planets) return;
  if (surfaceDistance(position, EARTH) > EARTH_APPROACH.detailDistance) return;
  earthDetailRequested = true;
  planets.loadEarthDetail({ timeoutMs: EARTH_APPROACH.detailTimeoutMs })?.catch(() => {});
}

async function enterSurfaceMode() {
  if (transitioning || environment !== 'orbit' || !flight || mode !== 'playing' || blocked) return;
  transitioning = true;
  controls.reset();
  hud?.setBoosting(false);
  syncPlayChrome();
  const returnState = createOrbitReturnState(flight, EARTH);
  await fadeScene(true, 120);
  try {
    if (!surface) surface = createSurface(world.scene);
    if (!surface) throw new Error('surface unavailable');
  } catch {
    surface = null;
    surfaceBlocked = true;
    transitioning = false;
    await fadeScene(false, 120);
    controls.reset();
    syncPlayChrome();
    ui.toast('Mode permukaan Bumi tidak dapat dimuat di perangkat ini.');
    return;
  }
  orbitReturn = returnState;
  flight = returnState;
  applyEnvironment('surface');
  saveSnapshot();
  flight = createSurfaceFlightState(surface.terrain);
  ship.sync(flight);
  ship.resetCamera();
  controls.reset();
  ship.updateChaseCamera(world.camera, flight, 0, {
    boosting: false,
    groundHeightAt: surface.terrain.heightAt,
  });
  hud.update({
    flight,
    camera: world.camera,
    viewport: { width: canvas.clientWidth, height: canvas.clientHeight },
    boosting: false,
  });
  world.render();
  if (!surfaceHintShown) {
    surfaceHintShown = true;
    ui.showHint(
      controls.isTouch()
        ? 'Pesawat berada di atmosfer Bumi · menu jeda untuk Kembali ke Orbit'
        : 'Pesawat berada di atmosfer Bumi · Esc atau menu jeda untuk Kembali ke Orbit',
    );
  }
  await fadeScene(false, 300);
  transitioning = false;
  controls.reset();
  lastFrame = null;
  autosaveAcc = 0;
  syncPlayChrome();
  updateOrientation();
}

function exitSurfaceToOrbit() {
  if (mode !== 'paused' || environment !== 'surface' || !orbitReturn || blocked) return;
  flight = { ...orbitReturn, velocity: { x: 0, y: 0, z: 0 } };
  orbitReturn = null;
  applyEnvironment('orbit');
  ui.hidePause();
  mode = 'playing';
  blocked = false;
  controls.reset();
  controls.setEnabled(true);
  ship.sync(flight);
  ship.resetCamera();
  hud.setEnvironment('orbit');
  hud.setTarget(targetId);
  syncPlayChrome();
  lastFrame = null;
  autosaveAcc = 0;
  saveSnapshot();
}

function applySettingsToDom() {
  const opacity = String(settings.hudOpacity);
  document.documentElement.style.setProperty('--hud-opacity', opacity);
  hud?.setOpacity(settings.hudOpacity);
  ship?.setVariant(settings.selectedShip);
  ui.setSettings(settings);
}

function applySettingsAndPersist() {
  applySettingsToDom();
  audio.setEnabled(settings.soundEnabled);
  const result = storage.savePlayerSettings(settings);
  if (!result.persisted) notifyStorageOnce();
}

function refreshSave() {
  const saved = storage.loadGameState();
  hasSave = Boolean(saved);
  lastSaved = saved?.lastSaved ?? null;
}

function isPortraitViewport() {
  try {
    return window.matchMedia('(orientation: portrait)').matches;
  } catch {
    return window.innerHeight > window.innerWidth;
  }
}

function syncPlayChrome() {
  const playing = mode === 'playing';
  touchControlsEl.hidden = !(controls?.isTouch() && playing && !blocked && !transitioning);
  if (pauseButton) pauseButton.hidden = !(playing && !blocked && !transitioning);
}

function updateOrientation() {
  if (!controls) return;
  const blockedPortrait = Boolean(controls.isTouch() && isPortraitViewport());
  if (blockedPortrait && mode === 'playing' && !blocked) {
    pauseGame();
  }
  ui?.setRotateOverlay(blockedPortrait);
}

function enterStart() {
  if (environment === 'surface') {
    saveSnapshot();
    applyEnvironment('orbit');
    orbitReturn = null;
  }
  transitioning = false;
  surfaceBlocked = false;
  mode = 'start';
  blocked = false;
  infoFromPlay = false;
  targetId = null;
  ui.setTarget(null);
  hud?.setTarget(null);
  flight = createFlightState();
  ship?.sync(flight);
  ship?.resetCamera();
  controls?.setEnabled(false);
  hud?.setVisible(false);
  syncPlayChrome();
  ui.hidePause();
  ui.hideHint();
  ui.closeInfo();
  ui.closeConfirm();
  ui.closeSettings();
  refreshSave();
  ui.showStart({ hasSave, lastSaved, settings });
  ui.setSettings(settings);
}

function beginPlay(state) {
  flight = state;
  mode = 'playing';
  blocked = false;
  infoFromPlay = false;
  controls.setEnabled(true);
  controls.reset();
  ship.sync(flight);
  ship.resetCamera();
  ui.hideStart();
  ui.hidePause();
  ui.hideHint();
  hud.setVisible(true);
  hud.setEnvironment(environment);
  hud.setTarget(environment === 'orbit' ? targetId : null);
  if (environment === 'orbit') maybeLoadEarthDetail(flight.position);
  syncPlayChrome();
  document.activeElement?.blur?.();
  lastFrame = null;
  autosaveAcc = 0;
  if (!hintShown) {
    const touchHint =
      'Joystick kiri bergerak · joystick kanan mengarahkan · Naik/Turun mengatur ketinggian';
    const desktopHint =
      'W A S D bergerak · Spasi naik · C turun · Shift boost · Mouse mengarahkan · Esc jeda';
    ui.showHint(controls.isTouch() ? touchHint : desktopHint);
    hintShown = true;
  }
  updateOrientation();
}

function startNew() {
  if (environment !== 'orbit') {
    applyEnvironment('orbit');
    orbitReturn = null;
  }
  targetId = null;
  ui.setTarget(null);
  beginPlay(createFlightState());
}

function continueGame() {
  const saved = storage.loadGameState();
  if (!saved) {
    startNew();
    return;
  }
  if (environment !== 'orbit') {
    applyEnvironment('orbit');
    orbitReturn = null;
  }
  const state = createFlightState(saved.position, saved.rotation.y, saved.rotation.x);
  beginPlay(state);
}

function saveSnapshot() {
  const state = environment === 'surface' ? orbitReturn : flight;
  if (!state) return null;
  const result = storage.saveGameState({
    position: state.position,
    rotation: { x: state.pitch, y: state.yaw, z: 0 },
  });
  if (!result.persisted) notifyStorageOnce();
  return result.state;
}

function pauseGame() {
  if (mode !== 'playing' || blocked || transitioning) return;
  mode = 'paused';
  flight = { ...flight, velocity: { x: 0, y: 0, z: 0 } };
  controls.setEnabled(false);
  syncPlayChrome();
  hud?.setBoosting(false);
  ui.hideHint();
  saveSnapshot();
  ui.showPause({
    rows: environment === 'orbit' ? buildPlanetRows(flight.position) : [],
    targetId: environment === 'orbit' ? targetId : null,
    settings,
    environment,
  });
}

function resumeGame() {
  if (mode !== 'paused' || blocked) return;
  if (controls?.isTouch() && isPortraitViewport()) {
    updateOrientation();
    return;
  }
  ui.hidePause();
  mode = 'playing';
  blocked = false;
  flight = { ...flight, velocity: { x: 0, y: 0, z: 0 } };
  controls.setEnabled(true);
  syncPlayChrome();
  ship.resetCamera();
  lastFrame = null;
  autosaveAcc = 0;
}

function restartRun() {
  if (environment === 'surface' && surface) {
    flight = createSurfaceFlightState(surface.terrain);
    targetId = null;
    ui.setTarget(null);
    saveSnapshot();
    ui.hidePause();
    beginPlay(flight);
    return;
  }
  flight = createFlightState();
  targetId = null;
  ui.setTarget(null);
  saveSnapshot();
  ui.hidePause();
  beginPlay(flight);
}

function openInfoFromPlay(planetId) {
  if (mode !== 'playing' || blocked || transitioning || environment !== 'orbit') return;
  blocked = true;
  infoFromPlay = true;
  flight = { ...flight, velocity: { x: 0, y: 0, z: 0 } };
  controls.setEnabled(false);
  syncPlayChrome();
  hud?.setBoosting(false);
  ui.openInfo(planetId);
}

function handleInfoClose() {
  if (!infoFromPlay) return;
  infoFromPlay = false;
  blocked = false;
  if (mode === 'playing') {
    controls.setEnabled(true);
    ship.resetCamera();
    lastFrame = null;
    autosaveAcc = 0;
  }
  syncPlayChrome();
  updateOrientation();
}

function handlePointerLockLost() {
  if (transitioning) return;
  if (mode === 'playing' && !blocked) pauseGame();
}

function onGlobalKeyDown(event) {
  if (event.code !== 'Escape' || event.repeat) return;
  if (transitioning) return;
  if (ui.handleEscape()) {
    event.preventDefault();
    return;
  }
  if (mode === 'playing' && !blocked) {
    event.preventDefault();
    pauseGame();
  } else if (mode === 'paused' && !blocked) {
    event.preventDefault();
    resumeGame();
  }
}

function onVisibilityChange() {
  if (!document.hidden) return;
  controls?.reset();
  if (mode === 'playing') saveSnapshot();
}

function saveOnLeave() {
  if (flight && (mode === 'playing' || mode === 'paused')) saveSnapshot();
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!world || !controls || !planets || !ship) return;
  const rawDt = lastFrame == null ? 0 : Math.max(0, (now - lastFrame) / 1000);
  const dt = Math.min(rawDt, LIMITS.deltaClamp);
  lastFrame = now;

  if (mode === 'start') {
    audio.update({ active: false, speedRatio: 0, boosting: false });
    planets.update(dt);
    ship.updateMenuCamera(world.camera, now / 1000);
    world.render();
    return;
  }

  if (mode === 'playing' && !blocked && !transitioning && flight) {
    const input = controls.getInput(dt);
    if (environment === 'orbit') {
      flight = stepFlight(flight, input, dt, COLLISION_BODIES);
      ship.sync(flight);
      if (surfaceBlocked && hasExitedTrigger(flight.position, EARTH)) surfaceBlocked = false;
      if (
        shouldEnterSurface({
          mode,
          blocked,
          environment,
          position: flight.position,
          failed: surfaceBlocked,
        })
      ) {
        enterSurfaceMode().catch(() => {
          transitioning = false;
          fadeScene(false, 0);
          syncPlayChrome();
        });
        return;
      }
      maybeLoadEarthDetail(flight.position);
      const speed = Math.hypot(flight.velocity.x, flight.velocity.y, flight.velocity.z);
      const boosting = Boolean(input.boost && speed > 1);
      ship.updateChaseCamera(world.camera, flight, dt, { boosting });
      hud.update({
        flight,
        camera: world.camera,
        viewport: { width: canvas.clientWidth, height: canvas.clientHeight },
        boosting,
      });
      audio.update({
        active: true,
        speedRatio: Math.min(speed / LIMITS.boostSpeed, 1),
        boosting,
      });
      planets.update(dt);
      world.render();
      autosaveAcc += dt;
      if (autosaveAcc >= LIMITS.autosaveMs / 1000) {
        autosaveAcc = 0;
        saveSnapshot();
      }
      return;
    }
    flight = stepSurfaceFlight(flight, input, dt, surface.terrain.heightAt);
    ship.sync(flight);
    const speed = Math.hypot(flight.velocity.x, flight.velocity.y, flight.velocity.z);
    const boosting = Boolean(input.boost && speed > 1);
    ship.updateChaseCamera(world.camera, flight, dt, {
      boosting,
      groundHeightAt: surface.terrain.heightAt,
    });
    hud.update({
      flight,
      camera: world.camera,
      viewport: { width: canvas.clientWidth, height: canvas.clientHeight },
      boosting,
    });
    audio.update({
      active: true,
      speedRatio: Math.min(speed / SURFACE.boostSpeed, 1),
      boosting,
    });
    surface.update(dt, world.camera);
    world.render();
    autosaveAcc += dt;
    if (autosaveAcc >= LIMITS.autosaveMs / 1000) {
      autosaveAcc = 0;
      saveSnapshot();
    }
    return;
  }

  audio.update({ active: false, speedRatio: 0, boosting: false });
  if (environment === 'surface' && surface) {
    surface.update(dt, world.camera);
    world.render();
  } else {
    planets.update(dt * 0.35);
    world.render();
  }
}

async function boot() {
  if (!hasWebGL()) {
    window.__showBootError('webgl');
    return;
  }
  ui.showLoadingProgress(0);
  const navNow =
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : 0;
  const sisaWaktu = Math.max(0, LIMITS.loadingTimeoutMs - navNow);
  ship = createShip();
  const [, textures] = await Promise.all([
    ship.loadModels({
      timeoutMs: sisaWaktu,
      onProgress: (p) => ui.showLoadingProgress(p * 0.5),
    }),
    loadPlanetTextures({
      onProgress: (p) => ui.showLoadingProgress(0.5 + p * 0.5),
      timeoutMs: sisaWaktu,
    }),
  ]);
  try {
    world = createScene(canvas, textures);
  } catch {
    window.__showBootError('webgl');
    return;
  }
  planets = createPlanets(world.scene, textures);
  world.scene.add(ship.object);
  ship.setVariant(settings.selectedShip);
  controls = createControls(canvas, {
    onPointerLockLost: handlePointerLockLost,
    onGesture: () => audio.unlock(),
    onBoostChange: (active) => {
      if (!active) hud?.setBoosting(false);
    },
  });
  hud = createHud({
    onOpenInfo: openInfoFromPlay,
    projectPlanet: planets.projectPlanet,
  });
  applyEnvironment('orbit');
  hud.setOpacity(settings.hudOpacity);
  updateOrientation();
  ui.hideLoading();
  enterStart();
  updateOrientation();
  if (storage.persistent === false) notifyStorageOnce();
  requestAnimationFrame(frame);
}

const actions = {
  onOrbit: () => exitSurfaceToOrbit(),
  onNewGame: () => startNew(),
  onContinue: () => continueGame(),
  onResume: () => resumeGame(),
  onRestart: () => restartRun(),
  onBackToMenu: () => enterStart(),
  onPause: () => pauseGame(),
  onSelectShip: (id) => {
    settings = sanitizeSettings({ ...settings, selectedShip: id });
    applySettingsAndPersist();
  },
  onSettingsChange: (next) => {
    settings = sanitizeSettings(next);
    applySettingsAndPersist();
    if (settings.soundEnabled) audio.unlock();
  },
  onSelectTarget: (id) => {
    if (environment !== 'orbit') return;
    targetId = targetId === id ? null : id;
    ui.setTarget(targetId);
    hud?.setTarget(targetId);
  },
  onInfoClose: () => handleInfoClose(),
};

ui = createUI(actions);
applySettingsToDom();
window.addEventListener('keydown', onGlobalKeyDown);
document.addEventListener('visibilitychange', onVisibilityChange);
window.addEventListener('pagehide', saveOnLeave);
window.addEventListener('beforeunload', saveOnLeave);
window.addEventListener('blur', () => controls?.reset());
window.addEventListener('resize', updateOrientation);
window.addEventListener('orientationchange', updateOrientation);
try {
  const portraitQuery = window.matchMedia('(orientation: portrait)');
  if (typeof portraitQuery.addEventListener === 'function') {
    portraitQuery.addEventListener('change', updateOrientation);
  } else if (typeof portraitQuery.addListener === 'function') {
    portraitQuery.addListener(updateOrientation);
  }
} catch {
  // MatchMedia tidak tersedia; resize tetap memicu pemeriksaan orientasi.
}

boot().catch(() => {
  window.__showBootError('cdn');
});
