import { expect, test } from "vitest";

import { LAKE_CENTER } from "@/lib/environment/terrain";
import { canStand, CLEARING_RADIUS, stepWalk, WALK_SPEED } from "@/lib/garden/walk";

const at = (x: number, z: number, yaw = 0) => ({ x, z, yaw, pitch: 0 });
const go = { forward: 1, strafe: 0, run: false };

test("yaw 0 anda para -Z na velocidade de caminhada", () => {
  const next = stepWalk(at(0, 8), go, 0.05);
  expect(next.x).toBeCloseTo(0);
  expect(next.z).toBeCloseTo(8 - WALK_SPEED * 0.05);
});

test("diagonal nao e mais rapida", () => {
  const next = stepWalk(at(0, 8), { forward: 1, strafe: 1, run: false }, 0.05);
  expect(Math.hypot(next.x, next.z - 8)).toBeCloseTo(WALK_SPEED * 0.05);
});

test("quadro longo conta como no maximo 0.05 s", () => {
  expect(stepWalk(at(0, 8), go, 3).z).toBeCloseTo(8 - WALK_SPEED * 0.05);
});

test("nao sai da clareira, nao entra no tronco nem no lago", () => {
  expect(canStand(0, CLEARING_RADIUS + 0.1)).toBe(false);
  expect(canStand(0, 0.2)).toBe(false);
  expect(canStand(LAKE_CENTER.x, LAKE_CENTER.y)).toBe(false);
  expect(canStand(0, 8)).toBe(true);
});

test("na borda desliza no eixo livre", () => {
  const next = stepWalk(at(25.99, 0), { forward: 1, strafe: 1, run: false }, 0.05);
  expect(next.z).toBeLessThan(0);
  expect(Math.hypot(next.x, next.z)).toBeLessThanOrEqual(CLEARING_RADIUS);
});
