/** Mola amortecida que inclina a planta: o vento empurra, quem passa afasta. */
export type Lean = { x: number; z: number; vx: number; vz: number };

const STIFFNESS = 38;
const DAMPING = 5;
/** distancia a partir da borda em que o corpo encosta nas folhas */
const REACH = 0.55;

export const createLean = (): Lean => ({ x: 0, z: 0, vx: 0, vz: 0 });

type Push = { dx: number; dz: number; radius: number; wind: number; time: number; phase: number };

export function stepLean(lean: Lean, { dx, dz, radius, wind, time, phase }: Push, dt: number) {
  const step = Math.min(dt, 0.05);
  const distance = Math.hypot(dx, dz) || 1;
  // `dx, dz` vao de quem passa ate a planta: ela se inclina para longe
  const touch = Math.max(0, 1 - Math.max(0, distance - radius) / REACH) * 0.3;
  const goalX = (dx / distance) * touch + (Math.sin(time * 1.3 + phase) * 0.6 + Math.sin(time * 2.9 + phase * 1.7) * 0.25) * wind;
  const goalZ = (dz / distance) * touch + Math.sin(time * 1.05 + phase * 2.3) * 0.5 * wind;
  lean.vx += ((goalX - lean.x) * STIFFNESS - lean.vx * DAMPING) * step;
  lean.vz += ((goalZ - lean.z) * STIFFNESS - lean.vz * DAMPING) * step;
  lean.x += lean.vx * step;
  lean.z += lean.vz * step;
}
