import { DECK, GREENHOUSE, greenhouseGap } from "@/lib/environment/landmarks";
import { blockedByFurniture } from "@/lib/garden/greenhouse";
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

const onDeck = (x: number, z: number) => x > DECK.x0 + 0.2 && x < DECK.x1 - 0.2 && z > DECK.z0 + 0.2 && z < DECK.z1;

/** onde os pes pisam: terra ou a madeira do tablado */
export function floorHeight(x: number, z: number) {
  const ground = terrainHeight(x, z);
  return onDeck(x, z) ? Math.max(ground, DECK.y) : ground;
}

/** paredes de vidro, com o vao da porta, e os moveis de dentro */
function hitsGreenhouse(x: number, z: number) {
  const dx = x - GREENHOUSE.x;
  const dz = z - GREENHOUSE.z;
  const inside = Math.abs(dx) < GREENHOUSE.halfX - 0.25 && Math.abs(dz) < GREENHOUSE.halfZ - 0.25;
  if (inside) return blockedByFurniture(x, z);
  if (greenhouseGap(x, z) > 0.25) return false;
  return !(dx > 0 && Math.abs(dz) < GREENHOUSE.door / 2 - 0.2);
}

export function canStand(x: number, z: number) {
  if (onDeck(x, z)) return true;
  if (hitsGreenhouse(x, z)) return false;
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
