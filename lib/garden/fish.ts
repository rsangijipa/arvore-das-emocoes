import { POOL } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";

/** Cardume do tablado: nada em voltas, foge das bordas e sobe quando ha comida. */

export type Fish = {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  /** fase da cauda */
  beat: number;
  /** profundidade preferida, abaixo da superficie */
  depth: number;
  seed: number;
};

export function createFish(count: number, seed: number): Fish[] {
  const random = createRandom(seed ^ 0xbb67ae85);
  return Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2;
    const radius = random() * POOL.radius * 0.7;
    const depth = 0.18 + random() * 0.35;
    return {
      x: POOL.x + Math.cos(angle) * radius,
      y: WATER_LEVEL - depth,
      z: POOL.z + Math.sin(angle) * radius,
      heading: random() * Math.PI * 2,
      speed: 0.3 + random() * 0.25,
      beat: random() * Math.PI * 2,
      depth,
      seed: random() * 100,
    };
  });
}

/** `heading` segue a convencao do modelo: o focinho aponta para (sin, cos) */
export function stepFish(fish: Fish[], time: number, delta: number, food: { x: number; z: number } | null) {
  const dt = Math.min(0.05, delta);
  // um nao atravessa o outro: quem esta perto demais se afasta
  for (let i = 0; i < fish.length; i += 1) {
    for (let j = i + 1; j < fish.length; j += 1) {
      const dx = fish[j].x - fish[i].x;
      const dz = fish[j].z - fish[i].z;
      const gap = Math.hypot(dx, dz);
      if (gap >= 0.3 || gap < 1e-4) continue;
      const push = ((0.3 - gap) / gap) * Math.min(1, dt * 2);
      fish[i].x -= dx * push;
      fish[i].z -= dz * push;
      fish[j].x += dx * push;
      fish[j].z += dz * push;
    }
  }
  for (const f of fish) {
    let want = f.heading + Math.sin(time * 0.6 + f.seed) * 0.6;
    let pull = 0.8;
    const out = Math.hypot(f.x - POOL.x, f.z - POOL.z) / POOL.radius;
    if (food) {
      want = Math.atan2(food.x - f.x, food.z - f.z);
      pull = 2.4;
    }
    if (out > 0.72) {
      want = Math.atan2(POOL.x - f.x, POOL.z - f.z);
      pull = 1 + (out - 0.72) * 14;
    }
    const turn = Math.atan2(Math.sin(want - f.heading), Math.cos(want - f.heading));
    f.heading += turn * Math.min(1, dt * pull);
    // perto da comida desacelera em vez de atravessa-la
    const near = food ? Math.min(1, 0.15 + Math.hypot(food.x - f.x, food.z - f.z)) : 1;
    const speed = f.speed * (food ? 1.6 : 1) * near;
    f.x += Math.sin(f.heading) * speed * dt;
    f.z += Math.cos(f.heading) * speed * dt;
    f.beat += dt * (5 + speed * 14);
    const level = WATER_LEVEL - (food ? 0.12 : f.depth);
    f.y += (level + Math.sin(time * 0.5 + f.seed) * 0.03 - f.y) * Math.min(1, dt * 1.5);
    f.y = Math.max(f.y, terrainHeight(f.x, f.z) + 0.1);
  }
}
