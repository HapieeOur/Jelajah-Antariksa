import { LIMITS, WORLD } from './config.js';
import { createPlanets, loadPlanetTextures } from './planets.js';
import { createScene } from './scene.js';

const canvas = document.getElementById('scene');
const loadingScreen = document.getElementById('loading-screen');
const loadingBar = document.getElementById('loading-bar');
const loadingProgress = document.getElementById('loading-progress');
const startScreen = document.getElementById('start-screen');

let world = null;
let created = null;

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

function setProgress(fraction) {
  const percent = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  loadingBar.style.width = `${percent}%`;
  loadingProgress?.setAttribute('aria-valuenow', String(percent));
}

async function boot() {
  if (!hasWebGL()) {
    window.__showBootError('webgl');
    return;
  }

  setProgress(0);
  const textures = await loadPlanetTextures({ onProgress: setProgress });

  try {
    world = createScene(canvas, textures);
    created = createPlanets(world.scene, textures);
  } catch {
    window.__showBootError('webgl');
    return;
  }

  loadingScreen.hidden = true;
  startScreen.hidden = false;

  let last = null;
  const frame = (time) => {
    const elapsed = time / 1000;
    const dt = last === null ? 0 : Math.min((time - last) / 1000, LIMITS.deltaClamp);
    last = time;

    const { spawn } = WORLD;
    world.camera.position.set(
      spawn.x + Math.sin(elapsed * 0.16) * 24,
      spawn.y + 7,
      spawn.z + Math.cos(elapsed * 0.16) * 24,
    );
    world.camera.lookAt(spawn.x, spawn.y, spawn.z);

    created.update(dt);
    world.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot().catch(() => {
  window.__showBootError('cdn');
});
