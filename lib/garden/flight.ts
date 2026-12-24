import { GREENHOUSE } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";

/**
 * Voo de borboleta, adaptado de `FlightPhysics.js` da Estufa das Borboletas:
 * empuxo ate o alvo, arrasto, sustentacao pulsando a cada batida, planeio e
 * turbulencia, presos ao volume da estufa.
 */

export const FLIGHT_BOUNDS = {
  minX: GREENHOUSE.x - GREENHOUSE.halfX + 0.3,
  maxX: GREENHOUSE.x + GREENHOUSE.halfX - 0.3,
  minY: GREENHOUSE.floor + 0.35,
  maxY: GREENHOUSE.floor + GREENHOUSE.wall + 0.6,
  minZ: GREENHOUSE.z - GREENHOUSE.halfZ + 0.3,
  maxZ: GREENHOUSE.z + GREENHOUSE.halfZ - 0.3,
};

export type Point = { x: number; y: number; z: number };

export type Butterfly = Point & {
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  /** fase da batida e abertura, 0..1 */
  flap: number;
  amplitude: number;
  glide: number;
  seed: number;
};

export function createButterfly(seed: number): Butterfly {
  const random = createRandom(seed ^ 0x6a09e667);
  return {
    x: GREENHOUSE.x + (random() - 0.5) * GREENHOUSE.halfX,
    y: GREENHOUSE.floor + 1 + random(),
    z: GREENHOUSE.z + (random() - 0.5) * GREENHOUSE.halfZ,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: random() * Math.PI * 2,
    flap: random() * Math.PI * 2,
    amplitude: 1,
    glide: 0,
    seed: random() * 100,
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function stepButterfly(b: Butterfly, target: Point, time: number, delta: number) {
  const dt = clamp(delta, 0.001, 0.05);
  const dx = target.x - b.x;
  const dy = target.y - b.y;
  const dz = target.z - b.z;
  const distance = Math.hypot(dx, dy, dz) || 1e-4;
  // chega devagar na flor
  const speed = 1.1 * Math.min(1, distance / 0.8);
  const ax = ((dx / distance) * speed - b.vx) * 2.6;
  const ay = ((dy / distance) * speed - b.vy) * 2.6;
  const az = ((dz / distance) * speed - b.vz) * 2.6;

  // planeia de vez em quando: as asas param abertas
  if (b.glide > 0) b.glide -= dt;
  else if (Math.sin(time * 0.7 + b.seed) > 0.985 && distance > 1) b.glide = 0.5;
  const gliding = b.glide > 0;
  b.amplitude += ((gliding ? 0.12 : 1) - b.amplitude) * Math.min(1, dt * 8);
  b.flap += dt * (gliding ? 4 : 34);

  const near = Math.min(1, distance / 0.6);
  const wander = 1.7 * near;
  b.vx += (ax + Math.sin(time * 3.1 + b.seed) * wander) * dt;
  b.vy += (ay + Math.sin(b.flap) * 2.2 * near - (gliding ? 0.25 : 0)) * dt;
  b.vz += (az + Math.cos(time * 2.7 + b.seed * 1.3) * wander) * dt;

  b.x = clamp(b.x + b.vx * dt, FLIGHT_BOUNDS.minX, FLIGHT_BOUNDS.maxX);
  b.y = clamp(b.y + b.vy * dt, FLIGHT_BOUNDS.minY, FLIGHT_BOUNDS.maxY);
  b.z = clamp(b.z + b.vz * dt, FLIGHT_BOUNDS.minZ, FLIGHT_BOUNDS.maxZ);
  if (Math.hypot(b.vx, b.vz) > 0.08) {
    const turn = Math.atan2(b.vx, b.vz) - b.yaw;
    b.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
  }
}
