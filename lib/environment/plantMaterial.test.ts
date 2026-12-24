import { expect, test } from "vitest";

import { createPlantMaterial } from "@/lib/environment/plantMaterial";
import { WALKER } from "@/lib/garden/walker";

test("toda planta le a mesma posicao de quem caminha", () => {
  const grass = createPlantMaterial({ meadow: true, glow: "#ffffff", roughness: 1 });
  const flower = createPlantMaterial({ meadow: false, glow: "#ffffff", roughness: 1 });
  expect(grass.uniforms.uWalker).toBe(WALKER.uWalker);
  expect(flower.uniforms.uWalker).toBe(WALKER.uWalker);
});
