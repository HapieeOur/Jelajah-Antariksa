import { LIMITS, PLANETS, SURFACE, WORLD } from './config.js';
import {
  compassHeading,
  distance3,
  formatHeading,
  formatKm,
  formatNumber,
  nearestPlanet,
  relativeBearing,
} from './navigation.js';

const CARDINALS = [
  { label: 'U', bearing: 0 },
  { label: 'T', bearing: 90 },
  { label: 'S', bearing: 180 },
  { label: 'B', bearing: 270 },
];

const TARGET_LABEL_SCALE = 0.7;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finiteOrZero = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const formatDegrees = (value) => {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
};

function normalizeDegrees(value) {
  return ((value % 360) + 360) % 360;
}

export function createHud({ onOpenInfo = () => {}, projectPlanet = null } = {}) {
  const hudEl = document.getElementById('hud');
  const speedPanel = document.getElementById('speed-panel');
  const speedValue = document.getElementById('speed-value');
  const speedBarFill = document.getElementById('speed-bar-fill');
  const coordX = document.getElementById('coord-x');
  const coordY = document.getElementById('coord-y');
  const coordZ = document.getElementById('coord-z');
  const coordUnit = document.getElementById('coord-unit');
  const nearestChip = document.getElementById('nearest-chip');
  const nearestName = document.getElementById('nearest-name');
  const nearestDistance = document.getElementById('nearest-distance');
  const labelsContainer = document.getElementById('planet-labels');
  const compassEl = document.getElementById('compass');
  const compassHeadingEl = document.getElementById('compass-heading');
  const compassMarkersEl = document.getElementById('compass-markers');
  const compassCardinalsEl = document.getElementById('compass-cardinals');
  const pitchIndicator = document.getElementById('pitch-indicator');
  const targetLabel = document.getElementById('compass-target-label');

  let compassRadius = 64;
  try {
    const parsed = parseFloat(getComputedStyle(compassEl).getPropertyValue('--compass-radius'));
    if (Number.isFinite(parsed) && parsed > 0) compassRadius = parsed;
  } catch {
    // Ukuran bawaan dipakai bila CSS belum tersedia.
  }

  if (compassMarkersEl) compassMarkersEl.textContent = '';
  if (compassCardinalsEl) compassCardinalsEl.textContent = '';
  if (labelsContainer) labelsContainer.textContent = '';

  const markers = new Map();
  for (const planet of PLANETS) {
    const marker = document.createElement('div');
    marker.className = 'compass-marker';
    marker.dataset.planet = planet.id;
    markers.set(planet.id, marker);
    compassMarkersEl?.appendChild(marker);
  }

  const cardinals = CARDINALS.map((cardinal) => {
    const el = document.createElement('div');
    el.className = 'compass-cardinal';
    el.dataset.bearing = String(cardinal.bearing);
    el.textContent = cardinal.label;
    compassCardinalsEl?.appendChild(el);
    return { ...cardinal, el };
  });

  const labels = PLANETS.map((planet) => {
    const el = document.createElement('div');
    el.className = 'planet-label';
    el.dataset.planet = planet.id;
    el.hidden = true;

    const nameEl = document.createElement('span');
    nameEl.className = 'planet-label-name';
    nameEl.textContent = planet.name;

    const distanceEl = document.createElement('span');
    distanceEl.className = 'planet-label-distance';

    el.append(nameEl, distanceEl);
    labelsContainer?.appendChild(el);
    return { planet, el, distanceEl };
  });

  if (targetLabel) {
    targetLabel.style.left = '50%';
    targetLabel.style.top = '50%';
    targetLabel.hidden = true;
  }

  let visible = !hudEl?.hidden;
  let targetId = null;
  let nearestId = null;
  let lastFlight = null;
  let environment = 'orbit';
  if (hudEl) hudEl.dataset.environment = environment;

  function syncNearestMarker() {
    for (const [id, marker] of markers) {
      marker.classList.toggle('is-nearest', id === nearestId);
    }
  }

  function positionTargetLabel(rel) {
    if (!targetLabel) return;
    const radians = (rel * Math.PI) / 180;
    const x = Math.sin(radians) * TARGET_LABEL_SCALE;
    const y = -Math.cos(radians) * TARGET_LABEL_SCALE;
    targetLabel.style.transform = `translate(-50%, -50%) translate(calc(var(--compass-radius) * ${x.toFixed(3)}), calc(var(--compass-radius) * ${y.toFixed(3)}))`;
  }

  function syncTarget() {
    for (const [id, marker] of markers) {
      marker.classList.toggle('is-target', id === targetId);
    }
    if (!targetLabel) return;
    const planet = PLANETS.find((item) => item.id === targetId);
    if (!planet) {
      targetLabel.hidden = true;
      targetLabel.textContent = '';
      return;
    }
    targetLabel.textContent = planet.name;
    targetLabel.hidden = false;
    const rel = lastFlight
      ? relativeBearing(lastFlight.position, lastFlight.yaw, planet.position)
      : 0;
    positionTargetLabel(rel);
  }

  function setTarget(id) {
    const next = PLANETS.some((planet) => planet.id === id) ? id : null;
    if (next === targetId) {
      syncTarget();
      return;
    }
    targetId = next;
    syncTarget();
  }

  function setVisible(value) {
    visible = Boolean(value);
    if (hudEl) hudEl.hidden = !visible;
    if (!visible) {
      for (const label of labels) label.el.hidden = true;
    }
  }

  function setBoosting(value) {
    speedPanel?.classList.toggle('is-boosting', Boolean(value));
  }

  function setOpacity(value) {
    if (!hudEl) return;
    const numeric = Number(value);
    const opacity = Number.isFinite(numeric) ? clamp(numeric, 0, 1) : LIMITS.hudOpacityDefault;
    hudEl.style.opacity = String(opacity);
  }

  function setEnvironment(next) {
    environment = next === 'surface' ? 'surface' : 'orbit';
    if (hudEl) hudEl.dataset.environment = environment;
    if (coordUnit) coordUnit.textContent = environment === 'surface' ? 'm' : 'km';
    if (environment === 'surface') {
      nearestId = null;
      syncNearestMarker();
      if (nearestChip) {
        nearestChip.hidden = true;
        nearestChip.classList.remove('is-nearest');
      }
      if (targetLabel) targetLabel.hidden = true;
      for (const label of labels) label.el.hidden = true;
    } else {
      syncTarget();
    }
  }

  function update({ flight, camera, viewport, boosting = false } = {}) {
    if (!flight || !camera) return;
    if (!visible || !hudEl || hudEl.hidden) return;

    lastFlight = flight;
    const speed = Math.hypot(
      finiteOrZero(flight.velocity?.x),
      finiteOrZero(flight.velocity?.y),
      finiteOrZero(flight.velocity?.z),
    );
    const isBoosting = Boolean(boosting) && speed > 1;

    if (coordX) coordX.textContent = formatNumber(flight.position.x, 0);
    if (coordY) coordY.textContent = formatNumber(flight.position.y, 0);
    if (coordZ) coordZ.textContent = formatNumber(flight.position.z, 0);

    const heading = compassHeading(flight.yaw);
    if (compassHeadingEl) compassHeadingEl.textContent = formatHeading(heading);

    if (environment === 'surface') {
      if (speedValue) speedValue.textContent = `${formatNumber(Math.round(speed * 3.6), 0)} km/j`;
      if (speedBarFill) {
        const ratio = clamp(speed / SURFACE.boostSpeed, 0, 1);
        speedBarFill.style.width = `${(ratio * 100).toFixed(2)}%`;
      }
      setBoosting(isBoosting);

      if (nearestChip) {
        nearestChip.hidden = true;
        nearestChip.classList.remove('is-nearest');
      }
      if (targetLabel) targetLabel.hidden = true;
      for (const label of labels) label.el.hidden = true;

      for (const cardinal of cardinals) {
        const rel = normalizeDegrees(cardinal.bearing - heading);
        const deg = formatDegrees(rel);
        cardinal.el.style.transform = `rotate(${deg}deg) translateY(calc(-1 * var(--compass-cardinal-radius))) rotate(${formatDegrees(-deg)}deg)`;
      }

      if (pitchIndicator) {
        const pitchNorm = clamp(finiteOrZero(flight.pitch) / LIMITS.pitchLimit, -1, 1);
        const offset = -pitchNorm * Math.max(0, compassRadius - 8);
        pitchIndicator.style.transform = `translateY(${offset.toFixed(1)}px)`;
      }
      return;
    }

    if (speedValue) speedValue.textContent = `${formatNumber(speed, 1)} km/s`;
    if (speedBarFill) {
      const ratio = clamp(speed / LIMITS.boostSpeed, 0, 1);
      speedBarFill.style.width = `${(ratio * 100).toFixed(2)}%`;
    }
    setBoosting(isBoosting);

    const nearest = nearestPlanet(flight.position, PLANETS);
    nearestId = nearest ? nearest.planet.id : null;
    syncNearestMarker();

    const nearestDistanceKm = nearest ? nearest.surfaceDistance : Infinity;
    const showChip = Boolean(nearest) && nearestDistanceKm <= WORLD.nearestChipSurfaceKm;
    if (nearestChip) nearestChip.hidden = !showChip;
    if (showChip) nearestChip?.classList.add('is-nearest');
    else nearestChip?.classList.remove('is-nearest');
    if (nearest && showChip) {
      const distanceText = `${formatKm(nearestDistanceKm, 0)} ke permukaan`;
      if (nearestName) nearestName.textContent = nearest.planet.name;
      if (nearestDistance) nearestDistance.textContent = distanceText;
      nearestChip?.setAttribute(
        'aria-label',
        `Buka info ${nearest.planet.name}, jarak ${formatKm(nearestDistanceKm, 0)} ke permukaan`,
      );
    }

    for (const planet of PLANETS) {
      const marker = markers.get(planet.id);
      if (!marker) continue;
      const rel = relativeBearing(flight.position, flight.yaw, planet.position);
      const deg = formatDegrees(rel);
      marker.style.transform = `rotate(${deg}deg) translateY(calc(-1 * var(--compass-radius)))`;
    }

    for (const cardinal of cardinals) {
      const rel = normalizeDegrees(cardinal.bearing - heading);
      const deg = formatDegrees(rel);
      cardinal.el.style.transform = `rotate(${deg}deg) translateY(calc(-1 * var(--compass-cardinal-radius))) rotate(${formatDegrees(-deg)}deg)`;
    }

    if (pitchIndicator) {
      const pitchNorm = clamp(finiteOrZero(flight.pitch) / LIMITS.pitchLimit, -1, 1);
      const offset = -pitchNorm * Math.max(0, compassRadius - 8);
      pitchIndicator.style.transform = `translateY(${offset.toFixed(1)}px)`;
    }

    const targetPlanet = PLANETS.find((planet) => planet.id === targetId);
    if (targetPlanet && targetLabel) {
      const rel = relativeBearing(flight.position, flight.yaw, targetPlanet.position);
      positionTargetLabel(rel);
    }

    const width = Number.isFinite(viewport?.width) ? viewport.width : window.innerWidth;
    const height = Number.isFinite(viewport?.height) ? viewport.height : window.innerHeight;
    camera.updateMatrixWorld?.();

    for (const label of labels) {
      const { planet, el, distanceEl } = label;
      const centerDistance = distance3(flight.position, planet.position);
      if (centerDistance > WORLD.labelCenterKm) {
        el.hidden = true;
        continue;
      }
      const projected = projectPlanet?.(planet.id, camera, width, height);
      if (!projected || !projected.visible) {
        el.hidden = true;
        continue;
      }
      el.style.transform = `translate(${projected.x.toFixed(1)}px, ${projected.y.toFixed(1)}px) translate(-50%, -140%)`;
      distanceEl.textContent = formatKm(Math.max(0, centerDistance - planet.radius), 0);
      el.hidden = false;
    }
  }

  const handleChipClick = () => {
    if (environment === 'surface') return;
    if (!nearestChip || nearestChip.hidden || !visible || hudEl?.hidden) return;
    if (!nearestId) return;
    onOpenInfo(nearestId);
  };
  nearestChip?.addEventListener('click', handleChipClick);

  return {
    setVisible,
    setOpacity,
    setTarget,
    setBoosting,
    setEnvironment,
    update,
    dispose() {
      nearestChip?.removeEventListener('click', handleChipClick);
    },
  };
}
