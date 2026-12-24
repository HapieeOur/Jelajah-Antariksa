import { PLANETS, SHIPS } from './config.js';
import { sanitizeSettings } from './storage.js';

const ACTION_KEYS = [
  'onNewGame',
  'onContinue',
  'onResume',
  'onRestart',
  'onBackToMenu',
  'onPause',
  'onSelectShip',
  'onSettingsChange',
  'onSelectTarget',
  'onInfoClose',
];

const TOAST_DURATION_MS = 5000;

const FACT_LABELS = [
  ['Diameter', 'diameter'],
  ['Jarak dari Matahari', 'distanceFromSun'],
  ['Panjang hari', 'dayLength'],
  ['Panjang tahun', 'yearLength'],
];

function byId(id) {
  return document.getElementById(id);
}

function isElementVisible(el) {
  if (!el || !el.isConnected) return false;
  if (el.hidden) return false;
  return el.getClientRects().length > 0;
}

let lastSavedFormatter = null;

function formatLastSaved(value) {
  const raw = typeof value === 'string' ? value : '';
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  try {
    lastSavedFormatter ??= new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    return lastSavedFormatter.format(date);
  } catch {
    return raw;
  }
}

export function createUI(actions = {}) {
  const handler = {};
  for (const key of ACTION_KEYS) {
    handler[key] = typeof actions?.[key] === 'function' ? actions[key] : () => {};
  }

  const loadingScreen = byId('loading-screen');
  const loadingBar = byId('loading-bar');
  const loadingProgress = byId('loading-progress');

  const startScreen = byId('start-screen');
  const btnPrimary = byId('btn-primary');
  const btnNew = byId('btn-new');
  const btnSettingsStart = byId('btn-settings-start');
  const startSaveMeta = byId('start-save-meta');

  const settingsPanel = byId('settings-panel');
  const settingsClose = byId('settings-close');
  const settingSound = byId('setting-sound');
  const settingHudOpacity = byId('setting-hud-opacity');
  const hudOpacityValue = byId('hud-opacity-value');

  const pauseMenu = byId('pause-menu');
  const btnResume = byId('btn-resume');
  const btnRestart = byId('btn-restart');
  const btnMenu = byId('btn-menu');
  const btnSettingsPause = byId('btn-settings-pause');
  const planetList = byId('planet-list');
  const pauseButton = byId('pause-button');

  const infoPanel = byId('info-panel');
  const infoName = byId('info-name');
  const infoDescription = byId('info-description');
  const infoFacts = byId('info-facts');
  const infoClose = byId('info-close');

  const confirmDialog = byId('confirm-dialog');
  const confirmTitle = byId('confirm-title');
  const confirmMessage = byId('confirm-message');
  const confirmOk = byId('confirm-ok');
  const confirmCancel = byId('confirm-cancel');

  const hint = byId('hint');
  const hintText = byId('hint-text');
  const hintDismiss = byId('hint-dismiss');

  const toastEl = byId('toast');
  const rotateOverlay = byId('rotate-overlay');

  const triggers = new WeakMap();
  let currentSettings = sanitizeSettings(null);
  let hasSave = false;
  let confirmCallback = null;
  let confirmLocked = false;
  let toastTimer = null;

  function openOverlay(el, focusTarget) {
    if (!el) return;
    if (el.hidden) {
      const active = document.activeElement;
      const trigger =
        active && active !== document.body && typeof active.focus === 'function' ? active : null;
      triggers.set(el, trigger);
      el.hidden = false;
    }
    if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
  }

  function closeOverlay(el) {
    if (!el || el.hidden) return false;
    const active = document.activeElement;
    const trigger = triggers.get(el) ?? null;
    triggers.delete(el);
    if (active && el.contains(active)) {
      if (trigger && isElementVisible(trigger)) trigger.focus();
      else if (typeof active.blur === 'function') active.blur();
    }
    el.hidden = true;
    return true;
  }

  function showLoadingProgress(fraction) {
    if (!loadingBar) return;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
    const percent = Math.round(clamped * 100);
    loadingBar.style.width = `${percent}%`;
    loadingProgress?.setAttribute('aria-valuenow', String(percent));
  }

  function hideLoading() {
    if (loadingScreen) loadingScreen.hidden = true;
  }

  const shipButtons = [];
  for (const picker of document.querySelectorAll('.ship-picker')) {
    if (!picker.querySelector('.ship-option')) {
      for (const ship of SHIPS) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ship-option';
        button.dataset.ship = ship.id;
        button.textContent = ship.name;
        button.setAttribute('aria-pressed', 'false');
        picker.appendChild(button);
      }
    }
    for (const button of picker.querySelectorAll('.ship-option[data-ship]')) {
      shipButtons.push(button);
      button.addEventListener('click', () => handler.onSelectShip(button.dataset.ship));
    }
  }

  function setSettings(settings) {
    currentSettings = sanitizeSettings(settings);
    for (const button of shipButtons) {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.ship === currentSettings.selectedShip),
      );
    }
    if (settingSound) settingSound.checked = currentSettings.soundEnabled;
    if (settingHudOpacity) settingHudOpacity.value = String(currentSettings.hudOpacity);
    if (hudOpacityValue) {
      hudOpacityValue.textContent = `${Math.round(currentSettings.hudOpacity * 100)}%`;
    }
  }

  function showStart({ hasSave: saved = false, lastSaved = null, settings = null } = {}) {
    hasSave = Boolean(saved);
    if (settings) setSettings(settings);
    if (btnPrimary) {
      btnPrimary.textContent = hasSave ? 'Lanjutkan Petualangan' : 'Mulai Penjelajahan';
    }
    if (btnNew) btnNew.hidden = !hasSave;
    if (startSaveMeta) {
      if (hasSave) {
        startSaveMeta.textContent = `Terakhir disimpan: ${formatLastSaved(lastSaved)}`;
        startSaveMeta.hidden = false;
      } else {
        startSaveMeta.textContent = '';
        startSaveMeta.hidden = true;
      }
    }
    openOverlay(startScreen, btnPrimary);
  }

  function hideStart() {
    return closeOverlay(startScreen);
  }

  function updatePausePlanets(rows = [], targetId = null) {
    if (!planetList) return;
    planetList.textContent = '';
    for (const row of rows) {
      const isTarget = targetId === row.id;
      const item = document.createElement('div');
      item.className = 'planet-row';
      item.setAttribute('role', 'listitem');
      item.dataset.planet = row.id;

      const name = document.createElement('span');
      name.className = 'planet-name';
      name.textContent = row.name;

      const distance = document.createElement('span');
      distance.className = 'planet-distance';
      distance.textContent = row.distanceText;

      const targetButton = document.createElement('button');
      targetButton.type = 'button';
      targetButton.className = 'btn btn-small btn-target';
      targetButton.dataset.planet = row.id;
      targetButton.setAttribute('aria-pressed', String(isTarget));
      targetButton.textContent = isTarget ? 'Batalkan Tujuan' : 'Jadikan Tujuan';

      const infoButton = document.createElement('button');
      infoButton.type = 'button';
      infoButton.className = 'btn btn-small btn-info';
      infoButton.dataset.planet = row.id;
      infoButton.textContent = 'Info';
      infoButton.setAttribute('aria-label', `Info ${row.name}`);

      item.append(name, distance, targetButton, infoButton);
      planetList.appendChild(item);
    }
  }

  function setTarget(targetId) {
    if (!planetList) return;
    for (const button of planetList.querySelectorAll('.btn-target')) {
      const active = button.dataset.planet === targetId;
      button.setAttribute('aria-pressed', String(active));
      button.textContent = active ? 'Batalkan Tujuan' : 'Jadikan Tujuan';
    }
  }

  function showPause({ rows = [], targetId = null, settings = null } = {}) {
    if (settings) setSettings(settings);
    updatePausePlanets(rows, targetId);
    openOverlay(pauseMenu, btnResume);
  }

  function hidePause() {
    return closeOverlay(pauseMenu);
  }

  function openInfo(planetId) {
    const planet = PLANETS.find((item) => item.id === planetId);
    if (!planet) return false;
    if (infoName) infoName.textContent = planet.name;
    if (infoDescription) infoDescription.textContent = planet.description;
    if (infoFacts) {
      infoFacts.textContent = '';
      for (const [label, key] of FACT_LABELS) {
        const fact = document.createElement('div');
        fact.className = 'fact';
        const term = document.createElement('dt');
        term.textContent = label;
        const value = document.createElement('dd');
        value.textContent = planet.facts[key];
        fact.append(term, value);
        infoFacts.appendChild(fact);
      }
    }
    openOverlay(infoPanel, infoClose);
    return true;
  }

  function closeInfo() {
    if (!closeOverlay(infoPanel)) return false;
    handler.onInfoClose();
    return true;
  }

  function openSettings(settings) {
    if (settings) setSettings(settings);
    openOverlay(settingsPanel, settingsClose);
  }

  function closeSettings() {
    return closeOverlay(settingsPanel);
  }

  function openConfirm(options = {}) {
    if (!confirmDialog || !confirmDialog.hidden) return false;
    const { title = '', message = '', confirmLabel = '', onConfirm = null } = options ?? {};
    confirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    confirmLocked = false;
    if (confirmTitle) confirmTitle.textContent = title;
    if (confirmMessage) confirmMessage.textContent = message;
    if (confirmOk) confirmOk.textContent = confirmLabel;
    openOverlay(confirmDialog, confirmCancel);
    return true;
  }

  function closeConfirm() {
    if (!confirmDialog || confirmDialog.hidden) return false;
    confirmCallback = null;
    confirmLocked = false;
    closeOverlay(confirmDialog);
    return true;
  }

  function handleEscape() {
    if (confirmDialog && !confirmDialog.hidden) {
      closeConfirm();
      return true;
    }
    if (settingsPanel && !settingsPanel.hidden) {
      closeSettings();
      return true;
    }
    if (infoPanel && !infoPanel.hidden) {
      closeInfo();
      return true;
    }
    return false;
  }

  function showHint(text) {
    if (!hint) return;
    if (hintText) hintText.textContent = text;
    hint.hidden = false;
  }

  function hideHint() {
    if (hint) hint.hidden = true;
  }

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      toastTimer = null;
    }, TOAST_DURATION_MS);
  }

  function setRotateOverlay(visible) {
    if (rotateOverlay) rotateOverlay.hidden = !visible;
  }

  function emitSettings(next) {
    handler.onSettingsChange(next);
    setSettings(next);
  }

  if (btnPrimary) {
    btnPrimary.addEventListener('click', () => {
      if (hasSave) handler.onContinue();
      else handler.onNewGame();
    });
  }

  if (btnNew) {
    btnNew.addEventListener('click', () => {
      openConfirm({
        title: 'Mulai dari awal?',
        message:
          'Posisi tersimpan saat ini akan diganti dengan posisi awal di dekat Bumi. Pengaturan dan pilihan pesawat tetap dipertahankan.',
        confirmLabel: 'Mulai Baru',
        onConfirm: () => handler.onNewGame(),
      });
    });
  }

  if (btnSettingsStart) {
    btnSettingsStart.addEventListener('click', () => openSettings(currentSettings));
  }

  if (btnSettingsPause) {
    btnSettingsPause.addEventListener('click', () => openSettings(currentSettings));
  }

  if (settingsClose) settingsClose.addEventListener('click', () => closeSettings());

  if (settingSound) {
    settingSound.addEventListener('change', () => {
      emitSettings({ ...currentSettings, soundEnabled: settingSound.checked });
    });
  }

  if (settingHudOpacity) {
    settingHudOpacity.addEventListener('input', () => {
      emitSettings({ ...currentSettings, hudOpacity: Number(settingHudOpacity.value) });
    });
  }

  if (btnResume) btnResume.addEventListener('click', () => handler.onResume());

  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      openConfirm({
        title: 'Mulai ulang posisi?',
        message: 'Pesawat akan dikembalikan ke posisi awal di dekat Bumi.',
        confirmLabel: 'Mulai Ulang',
        onConfirm: () => handler.onRestart(),
      });
    });
  }

  if (btnMenu) {
    btnMenu.addEventListener('click', () => {
      openConfirm({
        title: 'Kembali ke menu?',
        message: 'Progres posisi saat ini sudah tersimpan dan bisa dilanjutkan lagi.',
        confirmLabel: 'Kembali ke Menu',
        onConfirm: () => handler.onBackToMenu(),
      });
    });
  }

  if (planetList) {
    planetList.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target.closest('button[data-planet]') : null;
      if (!target || !planetList.contains(target)) return;
      const id = target.dataset.planet;
      if (target.classList.contains('btn-target')) handler.onSelectTarget(id);
      else if (target.classList.contains('btn-info')) openInfo(id);
    });
  }

  if (infoClose) infoClose.addEventListener('click', () => closeInfo());

  if (confirmOk) {
    confirmOk.addEventListener('click', () => {
      if (!confirmDialog || confirmDialog.hidden || confirmLocked) return;
      confirmLocked = true;
      const callback = confirmCallback;
      confirmCallback = null;
      closeOverlay(confirmDialog);
      if (callback) callback();
    });
  }

  if (confirmCancel) confirmCancel.addEventListener('click', () => closeConfirm());

  if (hintDismiss) hintDismiss.addEventListener('click', () => hideHint());

  if (pauseButton) pauseButton.addEventListener('click', () => handler.onPause());

  return {
    showLoadingProgress,
    hideLoading,
    showStart,
    hideStart,
    showPause,
    hidePause,
    updatePausePlanets,
    setTarget,
    openInfo,
    closeInfo,
    openSettings,
    closeSettings,
    openConfirm,
    closeConfirm,
    handleEscape,
    setSettings,
    showHint,
    hideHint,
    toast,
    setRotateOverlay,
  };
}
