import * as THREE from "three";

import { trailDistance } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { isDry, type PlantInstances } from "@/lib/environment/scatter";
import { terrainHeight } from "@/lib/environment/terrain";
import { bedAt } from "@/lib/garden/beds";
import { exhibitAt } from "@/lib/garden/exhibits";

/**
 * Capim miudo em volta de quem caminha. Cada celula de 1 m tem a propria semente:
 * andar acrescenta celulas na frente e tira atras, sem mexer no que ja esta ali.
 */

const UP = new THREE.Vector3(0, 1, 0);

export function scatterNearGrass(cx: number, cz: number, radius: number, count: number, seed: number): PlantInstances {
  const matrices: THREE.Matrix4[] = [];
  const traits: number[] = [];
  // dividido pela area de um disco um pouco maior: o total nunca passa de `count`
  const perCell = Math.floor(count / (Math.PI * (radius + 1) ** 2));
  if (perCell === 0) return { matrices, traits: new Float32Array(0) };

  for (let ix = Math.floor(cx - radius); ix <= Math.floor(cx + radius); ix += 1) {
    for (let iz = Math.floor(cz - radius); iz <= Math.floor(cz + radius); iz += 1) {
      const random = createRandom(seed ^ Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263));
      for (let i = 0; i < perCell; i += 1) {
        const x = ix + random();
        const z = iz + random();
        const turn = random() * Math.PI * 2;
        const scale = 0.45 + random() * 0.45;
        const trait = [random(), 0.3 + random() * 0.6, 0.7 + random() * 0.5];
        if (Math.hypot(x - cx, z - cz) > radius || Math.hypot(x, z) < 0.9) continue;
        if (bedAt(x, z) || exhibitAt(x, z) || trailDistance(x, z) <= 0.45) continue;
        const y = terrainHeight(x, z);
        if (!isDry({ x, y, z, r: Math.hypot(x, z) })) continue;
        matrices.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromAxisAngle(UP, turn),
            new THREE.Vector3(scale, scale, scale),
          ),
        );
        traits.push(...trait);
      }
    }
  }
  return { matrices, traits: new Float32Array(traits) };
}
