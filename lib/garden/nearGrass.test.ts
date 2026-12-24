import { expect, test } from "vitest";

import { trailDistance } from "@/lib/environment/landmarks";
import { isDry } from "@/lib/environment/scatter";
import { bedAt } from "@/lib/garden/beds";
import { scatterNearGrass } from "@/lib/garden/nearGrass";

const spots = (cx: number, cz: number, count = 3000) =>
  scatterNearGrass(cx, cz, 7, count, 7).matrices.map((m) => ({ x: m.elements[12], y: m.elements[13], z: m.elements[14] }));

test("respeita o teto e o raio", () => {
  const all = spots(-2, -9);
  expect(all.length).toBeGreaterThan(1000);
  expect(all.length).toBeLessThanOrEqual(3000);
  for (const s of all) expect(Math.hypot(s.x + 2, s.z + 9)).toBeLessThanOrEqual(7);
});

test("nao nasce em canteiro, trilha ou agua", () => {
  for (const s of spots(2, -12)) {
    expect(bedAt(s.x, s.z)).toBeNull();
    expect(trailDistance(s.x, s.z)).toBeGreaterThan(0.45);
    expect(isDry({ ...s, r: Math.hypot(s.x, s.z) })).toBe(true);
  }
});

test("andar nao muda as touceiras que continuam perto", () => {
  const key = (s: { x: number; z: number }) => `${s.x.toFixed(5)},${s.z.toFixed(5)}`;
  const shared = (s: { x: number; z: number }) => Math.hypot(s.x, s.z - 8) < 4.9 && Math.hypot(s.x - 2, s.z - 8) < 4.9;
  const a = spots(0, 8).filter(shared).map(key).sort();
  expect(a.length).toBeGreaterThan(100);
  expect(spots(2, 8).filter(shared).map(key).sort()).toEqual(a);
});

test("sem orcamento, nada", () => {
  expect(spots(0, 8, 0)).toHaveLength(0);
});
