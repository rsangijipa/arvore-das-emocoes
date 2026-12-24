import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";
import { scatterBed, type Bed } from "@/lib/garden/beds";
import { createGardenFlower } from "@/lib/garden/flowerGeometry";

/** pontos sobre a parte de cima das plantas de um canteiro: gotas, polen e abelhas */
export function flowerPoints(bed: Bed, count: number, seed: number, amount: number): THREE.Vector3[] {
  const geometry = createGardenFlower(bed.species, 11, "high");
  geometry.computeBoundingBox();
  const top = geometry.boundingBox!.max.y;
  const position = geometry.getAttribute("position");
  const crown: number[] = [];
  for (let i = 0; i < position.count; i += 1) if (position.getY(i) > top * 0.6) crown.push(i);
  const plants = scatterBed(bed, count, seed).matrices;
  const random = createRandom(seed ^ 0x2545f491);
  const points = Array.from({ length: amount }, () =>
    new THREE.Vector3()
      .fromBufferAttribute(position, crown[Math.floor(random() * crown.length)])
      .applyMatrix4(plants[Math.floor(random() * plants.length)]),
  );
  geometry.dispose();
  return points;
}

/** tamanho da planta `age` segundos depois de pedir para florescer */
export function growth(age: number) {
  const t = Math.min(1, Math.max(0, age / 5));
  return 0.25 + 0.75 * t * t * (3 - 2 * t);
}
