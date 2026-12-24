import { PLANETS } from './config.js';

const RAD_TO_DEG = 180 / Math.PI;
const formatters = new Map();

export function distance3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function surfaceDistance(position, planet) {
  return Math.max(0, distance3(position, planet.position) - planet.radius);
}

export function nearestPlanet(position, planets = PLANETS) {
  let nearest = null;
  for (const planet of planets) {
    const centerDistance = distance3(position, planet.position);
    if (!nearest || centerDistance < nearest.centerDistance) {
      nearest = {
        planet,
        centerDistance,
        surfaceDistance: Math.max(0, centerDistance - planet.radius),
      };
    }
  }
  return nearest;
}

export function compassHeading(yaw) {
  const degrees = (-yaw * 180) / Math.PI;
  return ((degrees % 360) + 360) % 360;
}

export function relativeBearing(from, yaw, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const targetHeading = (Math.atan2(-dx, dz) * 180) / Math.PI;
  const diff = targetHeading - compassHeading(yaw);
  let relative = ((((diff + 540) % 360) + 360) % 360) - 180;
  if (relative === -180) relative = 180;
  if (Object.is(relative, -0)) relative = 0;
  return relative;
}

function fallbackFormat(value, decimals) {
  if (!Number.isFinite(value)) return '0';
  const fixed = Math.abs(value).toFixed(decimals);
  const [integer, fraction] = fixed.split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value < 0 ? '-' : '';
  return `${sign}${grouped}${fraction ? `,${fraction}` : ''}`;
}

export function formatNumber(value, decimals = 0) {
  const digits = Math.max(0, Math.min(10, Math.trunc(Number.isFinite(decimals) ? decimals : 0)));
  const numeric = Number.isFinite(value) ? value : 0;
  try {
    let formatter = formatters.get(digits);
    if (!formatter) {
      formatter = new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
      formatters.set(digits, formatter);
    }
    return formatter.format(numeric);
  } catch {
    return fallbackFormat(numeric, digits);
  }
}

export function formatKm(value, decimals = 0) {
  return `${formatNumber(value, decimals)} km`;
}

export function formatHeading(degrees) {
  const numeric = Number.isFinite(degrees) ? degrees : 0;
  const wrapped = (((numeric % 360) + 360) % 360);
  const rounded = Math.round(wrapped) % 360;
  return `${String(rounded).padStart(3, '0')}°`;
}
