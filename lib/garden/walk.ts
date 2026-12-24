import { lakeDistance, terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";

/** Caminhada em primeira pessoa: so a conta, sem cena. */

export const EYE_HEIGHT = 1.6;
export const WALK_SPEED = 1.8;
export const RUN_SPEED = 3.6;
/** alem disto comeca o bosque, onde as arvores sao planas */
export const CLEARING_RADIUS = 26;
/** tronco mais o pe das raizes */
export const TRUNK_RADIUS = 0.75;
/** quadro longo (janela minimizada, cena refeita) nao vira salto */
const MAX_STEP = 0.05;

export type WalkPose = { x: number; z: number; yaw: number; pitch: number };
/** `forward` e `strafe` em -1..1 */
export type WalkInput = { forward: number; strafe: number; run: boolean };

export function canStand(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r > CLEARING_RADIUS || r < TRUNK_RADIUS) return false;
  return terrainHeight(x, z) > WATER_LEVEL + 0.12 || lakeDistance(x, z) > 1.7;
}

export function stepWalk(pose: WalkPose, input: WalkInput, dt: number): WalkPose {
  const length = Math.hypot(input.forward, input.strafe);
  if (length === 0) return pose;
  const reach = ((input.run ? RUN_SPEED : WALK_SPEED) * Math.min(dt, MAX_STEP)) / Math.max(1, length);
  const sin = Math.sin(pose.yaw);
  const cos = Math.cos(pose.yaw);
  const x = pose.x + (-sin * input.forward + cos * input.strafe) * reach;
  const z = pose.z + (-cos * input.forward - sin * input.strafe) * reach;
  if (canStand(x, z)) return { ...pose, x, z };
  // encostou: desliza no eixo que ainda esta livre
  if (canStand(x, pose.z)) return { ...pose, x };
  if (canStand(pose.x, z)) return { ...pose, z };
  return pose;
}
