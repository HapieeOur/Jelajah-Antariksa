import { LIMITS, WORLD } from './config.js';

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
