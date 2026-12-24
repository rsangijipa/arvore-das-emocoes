import { expect, test } from "vitest";

import { trailDistance } from "@/lib/environment/landmarks";
import { MILLS, stepMill } from "@/lib/garden/places/mills";

test("o catavento ganha velocidade com o vento e para sem ele", () => {
  const spin = { angle: 0, speed: 0 };
  for (let i = 0; i < 600; i += 1) stepMill(spin, 1, 1 / 60);
  expect(spin.speed).toBeCloseTo(3, 1);
  for (let i = 0; i < 900; i += 1) stepMill(spin, 0, 1 / 60);
  expect(spin.speed).toBeLessThan(0.01);
});

test("cataventos ficam ao lado da trilha, e nao em cima dela", () => {
  for (const mill of MILLS) expect(trailDistance(mill.x, mill.z), mill.id).toBeGreaterThan(0.8);
});
