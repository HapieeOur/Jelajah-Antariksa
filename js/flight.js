import { LIMITS, WORLD, SURFACE, EARTH_APPROACH, EARTH } from './config.js';
import { surfaceDistance } from './navigation.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finiteOrZero = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

export function createFlightState(
  position = WORLD.spawn,
  yaw = WORLD.spawnYaw,
  pitch = WORLD.spawnPitch,
) {
  return {
    position: { x: position.x, y: position.y, z: position.z },
    velocity: { x: 0, y: 0, z: 0 },
    yaw,
    pitch,
    bank: 0,
  };
}

export function forwardVector(yaw, pitch) {
  const cosPitch = Math.cos(pitch);
  return {
    x: Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: Math.cos(yaw) * cosPitch,
  };
}

export function rightVector(yaw) {
  return {
    x: -Math.cos(yaw),
    y: 0,
    z: Math.sin(yaw),
  };
}

export function stepFlight(state, input = {}, dt = 0, bodies = []) {
  const h = clamp(finiteOrZero(dt), 0, LIMITS.deltaClamp);
  const controls = input ?? {};
  const forward = clamp(finiteOrZero(controls.forward), -1, 1);
  const strafe = clamp(finiteOrZero(controls.strafe), -1, 1);
  const vertical = clamp(finiteOrZero(controls.vertical), -1, 1);
  const yawDelta = finiteOrZero(controls.yawDelta);
  const pitchDelta = finiteOrZero(controls.pitchDelta);
  const boost = Boolean(controls.boost);

  let yaw = state.yaw;
  let pitch = state.pitch;
  const fwd = forwardVector(yaw, pitch);
  const right = rightVector(yaw);

  const lateralMax = boost ? LIMITS.boostSpeed : LIMITS.maxNormalSpeed;
  const fwdMax = forward >= 0 ? lateralMax : LIMITS.reverseSpeed;

  let rawX = fwd.x * forward * fwdMax + right.x * strafe * lateralMax;
  let rawY = fwd.y * forward * fwdMax + vertical * lateralMax;
  let rawZ = fwd.z * forward * fwdMax + right.z * strafe * lateralMax;
  const rawLength = Math.hypot(rawX, rawY, rawZ);
  if (rawLength > lateralMax) {
    const scale = lateralMax / rawLength;
    rawX *= scale;
    rawY *= scale;
    rawZ *= scale;
  }

  const rate = rawLength > 1e-9 ? LIMITS.acceleration : LIMITS.damping;
  const blend = 1 - Math.exp(-rate * h);
  let vx = state.velocity.x + (rawX - state.velocity.x) * blend;
  let vy = state.velocity.y + (rawY - state.velocity.y) * blend;
  let vz = state.velocity.z + (rawZ - state.velocity.z) * blend;

  yaw += yawDelta;
  pitch = clamp(pitch + pitchDelta, -LIMITS.pitchLimit, LIMITS.pitchLimit);

  const yawRate = h > 1e-6 ? yawDelta / h : 0;
  const bankTarget = clamp(-yawRate * 0.2 + strafe * 0.12, -LIMITS.bankMax, LIMITS.bankMax);
  const bank = state.bank + (bankTarget - state.bank) * (1 - Math.exp(-LIMITS.bankSmoothing * h));

  let px = state.position.x + vx * h;
  let py = state.position.y + vy * h;
  let pz = state.position.z + vz * h;

  let collided = false;
  for (const body of bodies) {
    let dx = px - body.position.x;
    let dy = py - body.position.y;
    let dz = pz - body.position.z;
    const dist = Math.hypot(dx, dy, dz);
    const minDist = body.radius + WORLD.collisionMargin;
    if (dist < minDist) {
      let nx;
      let ny;
      let nz;
      if (dist < 1e-6) {
        nx = 0;
        ny = 1;
        nz = 0;
      } else {
        nx = dx / dist;
        ny = dy / dist;
        nz = dz / dist;
      }
      px = body.position.x + nx * minDist;
      py = body.position.y + ny * minDist;
      pz = body.position.z + nz * minDist;

      const vn = vx * nx + vy * ny + vz * nz;
      if (vn < 0) {
        vx -= nx * vn;
        vy -= ny * vn;
        vz -= nz * vn;
      }
      collided = true;
    }
  }

  return {
    position: { x: px, y: py, z: pz },
    velocity: { x: vx, y: vy, z: vz },
    yaw,
    pitch,
    bank,
    collided,
  };
}

export function createSurfaceFlightState(terrain) {
  const spawn = SURFACE.spawn;
  const sampled =
    terrain && typeof terrain.heightAt === 'function'
      ? terrain.heightAt(spawn.x, spawn.z)
      : SURFACE.seaLevel;
  const ground = Math.max(finiteOrZero(sampled), SURFACE.seaLevel);
  return {
    position: { x: spawn.x, y: ground + spawn.heightOffset, z: spawn.z },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: spawn.yaw,
    pitch: spawn.pitch,
    bank: 0,
  };
}

export function stepSurfaceFlight(state, input = {}, dt = 0, heightAt = () => SURFACE.seaLevel) {
  const h = clamp(finiteOrZero(dt), 0, LIMITS.deltaClamp);
  const controls = input ?? {};
  const forward = clamp(finiteOrZero(controls.forward), -1, 1);
  const strafe = clamp(finiteOrZero(controls.strafe), -1, 1);
  const vertical = clamp(finiteOrZero(controls.vertical), -1, 1);
  const yawDelta = finiteOrZero(controls.yawDelta);
  const pitchDelta = finiteOrZero(controls.pitchDelta);
  const boost = Boolean(controls.boost);

  const currentPosition = state.position ?? {};
  const currentVelocity = state.velocity ?? {};

  let yaw = finiteOrZero(state.yaw);
  let pitch = finiteOrZero(state.pitch);
  const fwd = forwardVector(yaw, pitch);
  const right = rightVector(yaw);

  const lateralMax = boost ? SURFACE.boostSpeed : SURFACE.maxSpeed;
  const fwdMax = forward >= 0 ? lateralMax : SURFACE.reverseSpeed;

  let rawX = fwd.x * forward * fwdMax + right.x * strafe * lateralMax;
  let rawY = fwd.y * forward * fwdMax + vertical * lateralMax;
  let rawZ = fwd.z * forward * fwdMax + right.z * strafe * lateralMax;
  const rawLength = Math.hypot(rawX, rawY, rawZ);
  if (rawLength > lateralMax) {
    const scale = lateralMax / rawLength;
    rawX *= scale;
    rawY *= scale;
    rawZ *= scale;
  }

  const rate = rawLength > 1e-9 ? SURFACE.acceleration : SURFACE.damping;
  const blend = 1 - Math.exp(-rate * h);
  const prevVx = finiteOrZero(currentVelocity.x);
  const prevVy = finiteOrZero(currentVelocity.y);
  const prevVz = finiteOrZero(currentVelocity.z);
  let vx = prevVx + (rawX - prevVx) * blend;
  let vy = prevVy + (rawY - prevVy) * blend;
  let vz = prevVz + (rawZ - prevVz) * blend;

  yaw += yawDelta;
  pitch = clamp(pitch + pitchDelta, -LIMITS.pitchLimit, LIMITS.pitchLimit);

  const yawRate = h > 1e-6 ? yawDelta / h : 0;
  const bankTarget = clamp(-yawRate * 0.2 + strafe * 0.12, -LIMITS.bankMax, LIMITS.bankMax);
  const prevBank = finiteOrZero(state.bank);
  const bankRaw = prevBank + (bankTarget - prevBank) * (1 - Math.exp(-LIMITS.bankSmoothing * h));
  const bank = clamp(bankRaw, -LIMITS.bankMax, LIMITS.bankMax);

  let px = finiteOrZero(currentPosition.x) + vx * h;
  let py = finiteOrZero(currentPosition.y) + vy * h;
  let pz = finiteOrZero(currentPosition.z) + vz * h;

  let collided = false;
  let ground = SURFACE.seaLevel;
  if (typeof heightAt === 'function' && Number.isFinite(px) && Number.isFinite(pz)) {
    const sampled = heightAt(px, pz);
    ground = Number.isFinite(sampled) ? sampled : SURFACE.seaLevel;
  }
  const floor = Math.max(ground, SURFACE.seaLevel) + SURFACE.collisionHeight;
  if (py < floor) {
    py = floor;
    if (vy < 0) {
      vy = 0;
    }
    collided = true;
  }

  return {
    position: { x: px, y: py, z: pz },
    velocity: { x: vx, y: vy, z: vz },
    yaw,
    pitch,
    bank,
    collided,
  };
}

function isFinitePosition(position) {
  return (
    Boolean(position) &&
    Number.isFinite(position.x) &&
    Number.isFinite(position.y) &&
    Number.isFinite(position.z)
  );
}

function isValidEarth(earth) {
  return Boolean(earth) && isFinitePosition(earth.position) && Number.isFinite(earth.radius);
}

export function shouldEnterSurface(
  {
    mode,
    blocked,
    environment = 'orbit',
    position,
    failed = false,
    earth = EARTH,
  } = {},
) {
  if (mode !== 'playing' || blocked || environment !== 'orbit' || failed) {
    return false;
  }
  if (!isFinitePosition(position) || !isValidEarth(earth)) {
    return false;
  }
  return surfaceDistance(position, earth) <= EARTH_APPROACH.triggerRadius;
}

export function hasExitedTrigger(position, earth = EARTH) {
  if (!isFinitePosition(position) || !isValidEarth(earth)) {
    return false;
  }
  return surfaceDistance(position, earth) > EARTH_APPROACH.triggerRadius;
}

export function computeOrbitReturnPosition(position, earth = EARTH) {
  const center = earth && isFinitePosition(earth.position) ? earth.position : { x: 0, y: 0, z: 0 };
  const cx = finiteOrZero(center.x);
  const cy = finiteOrZero(center.y);
  const cz = finiteOrZero(center.z);
  const dx = finiteOrZero(position?.x) - cx;
  const dy = finiteOrZero(position?.y) - cy;
  const dz = finiteOrZero(position?.z) - cz;
  const distance = Math.hypot(dx, dy, dz);
  let nx;
  let ny;
  let nz;
  if (!Number.isFinite(distance) || distance < 1e-6) {
    nx = 0;
    ny = 1;
    nz = 0;
  } else {
    nx = dx / distance;
    ny = dy / distance;
    nz = dz / distance;
  }
  const radius = finiteOrZero(earth?.radius) + EARTH_APPROACH.returnRadius;
  return {
    x: cx + nx * radius,
    y: cy + ny * radius,
    z: cz + nz * radius,
  };
}

export function createOrbitReturnState(state, earth = EARTH) {
  const source = state ?? {};
  return {
    position: computeOrbitReturnPosition(source.position, earth),
    velocity: { x: 0, y: 0, z: 0 },
    yaw: finiteOrZero(source.yaw),
    pitch: finiteOrZero(source.pitch),
    bank: 0,
  };
}
