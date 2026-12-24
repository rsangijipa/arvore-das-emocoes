import { expect, test } from "vitest";

import { DECK, GREENHOUSE, POOL, trailDistance } from "@/lib/environment/landmarks";
import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";
import { createFish, stepFish } from "@/lib/garden/fish";
import { createButterfly, stepButterfly, FLIGHT_BOUNDS } from "@/lib/garden/flight";
import { GREENHOUSE_BEDS } from "@/lib/garden/greenhouse";
import { lensTargets, nearestSpecimen, SPECIMENS } from "@/lib/garden/specimens";
import { canStand, floorHeight, stepWalk } from "@/lib/garden/walk";

/** por onde se chega a pe saindo do ponto de partida */
function reachable(): [number, number][] {
  const STEP = 0.2;
  const seen = new Set(["0,45"]);
  const queue: [number, number][] = [[0, 45]];
  for (let head = 0; head < queue.length; head += 1) {
    const [i, j] = queue[head];
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (seen.has(`${a},${b}`) || Math.abs(a) > 180 || Math.abs(b) > 180 || !canStand(a * STEP, b * STEP)) continue;
      seen.add(`${a},${b}`);
      queue.push([a, b]);
    }
  }
  return queue.map(([i, j]) => [i * STEP, j * STEP]);
}

test("da entrada se anda ate a ponta do tablado e para dentro da estufa, e cada lupa aparece", () => {
  const spots = reachable();
  expect(spots.some(([x, z]) => z < DECK.z0 + 0.8 && x > DECK.x0 && x < DECK.x1)).toBe(true);
  expect(spots.some(([x, z]) => Math.abs(x - GREENHOUSE.x) < 1 && Math.abs(z - GREENHOUSE.z) < 1)).toBe(true);
  const found = new Set(spots.map(([x, z]) => nearestSpecimen(x, z)?.id));
  for (const specimen of SPECIMENS) expect(found.has(specimen.id), specimen.id).toBe(true);
});

test("a parede de vidro segura, a porta deixa passar", () => {
  const front = GREENHOUSE.x + GREENHOUSE.halfX;
  expect(canStand(front, GREENHOUSE.z)).toBe(true);
  expect(canStand(front, GREENHOUSE.z + 2.5)).toBe(false);
  expect(canStand(GREENHOUSE.x, GREENHOUSE.z + GREENHOUSE.halfZ)).toBe(false);
  expect(canStand(GREENHOUSE_BEDS[0].x, GREENHOUSE_BEDS[0].z)).toBe(false);
  const pushed = stepWalk({ x: front + 0.3, z: GREENHOUSE.z + 2.5, yaw: Math.PI / 2, pitch: 0 }, { forward: 1, strafe: 0, run: true }, 0.05);
  expect(pushed.x).toBeGreaterThan(front);
});

test("no tablado se pisa na madeira, acima da agua funda", () => {
  const x = (DECK.x0 + DECK.x1) / 2;
  expect(floorHeight(x, DECK.z0 + 0.5)).toBeCloseTo(DECK.y);
  expect(terrainHeight(POOL.x, POOL.z)).toBeLessThan(WATER_LEVEL - 0.5);
});

test("o caminho leva a porta e nada nasce dentro da estufa", () => {
  expect(trailDistance(GREENHOUSE.x + GREENHOUSE.halfX, GREENHOUSE.z)).toBeLessThan(0.3);
  expect(trailDistance(GREENHOUSE.x, GREENHOUSE.z + 2)).toBeLessThan(0.1);
  expect(terrainHeight(GREENHOUSE.x - 4, GREENHOUSE.z + 3)).toBeCloseTo(GREENHOUSE.floor);
});

test("os peixes nadam dentro do poco e sobem na comida", () => {
  const fish = createFish(12, 7);
  for (let i = 0; i < 1200; i += 1) stepFish(fish, i / 60, 1 / 60, null);
  for (const one of fish) {
    expect(Math.hypot(one.x - POOL.x, one.z - POOL.z)).toBeLessThan(POOL.radius + 0.3);
    expect(one.y).toBeLessThan(WATER_LEVEL - 0.05);
    expect(one.y).toBeGreaterThan(terrainHeight(one.x, one.z));
  }
  const food = { x: POOL.x + 1, z: POOL.z };
  const mean = () => fish.reduce((sum, f) => sum + Math.hypot(f.x - food.x, f.z - food.z), 0) / fish.length;
  const before = mean();
  for (let i = 0; i < 600; i += 1) stepFish(fish, i / 60, 1 / 60, food);
  expect(mean()).toBeLessThan(before * 0.75);
});

test("a borboleta voa dentro da estufa e chega a flor", () => {
  const body = createButterfly(3);
  const target = { x: GREENHOUSE_BEDS[0].x, y: GREENHOUSE.floor + 1.4, z: GREENHOUSE_BEDS[0].z };
  let closest = Infinity;
  for (let i = 0; i < 900; i += 1) {
    stepButterfly(body, target, i / 60, 1 / 60);
    closest = Math.min(closest, Math.hypot(body.x - target.x, body.y - target.y, body.z - target.z));
    expect(body.x).toBeGreaterThanOrEqual(FLIGHT_BOUNDS.minX);
    expect(body.x).toBeLessThanOrEqual(FLIGHT_BOUNDS.maxX);
    expect(body.y).toBeLessThanOrEqual(FLIGHT_BOUNDS.maxY);
    expect(body.y).toBeGreaterThanOrEqual(FLIGHT_BOUNDS.minY);
  }
  expect(closest).toBeLessThan(0.3);
});

test("dentro da estufa cada elemento tem a propria lupa; fora, so o mais proximo", () => {
  const inside = lensTargets(GREENHOUSE.x + 4, GREENHOUSE.z).map((specimen) => specimen.id);
  expect(inside).toHaveLength(10);
  expect(inside).toContain("fonte");
  expect(inside).not.toContain("rosas");
  expect(lensTargets(-2, -9).map((specimen) => specimen.id)).toHaveLength(1);
  expect(lensTargets(20, 20)).toEqual([]);
});
