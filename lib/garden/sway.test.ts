import { expect, test } from "vitest";

import { createLean, stepLean } from "@/lib/garden/sway";

const calm = { radius: 0.4, wind: 0, time: 0, phase: 0 };

test("planta se afasta de quem encosta e volta ao lugar depois", () => {
  const lean = createLean();
  for (let i = 0; i < 120; i += 1) stepLean(lean, { ...calm, dx: 0.5, dz: 0 }, 1 / 60);
  expect(lean.x).toBeGreaterThan(0.15);
  expect(Math.abs(lean.z)).toBeLessThan(0.01);
  for (let i = 0; i < 300; i += 1) stepLean(lean, { ...calm, dx: 9, dz: 0 }, 1 / 60);
  expect(Math.abs(lean.x)).toBeLessThan(0.01);
});

test("quadro longo nao faz a mola explodir", () => {
  const lean = createLean();
  for (let i = 0; i < 200; i += 1) stepLean(lean, { ...calm, dx: 0.1, dz: 0.1, wind: 0.2, time: i }, 2);
  expect(Math.hypot(lean.x, lean.z)).toBeLessThan(0.8);
});
