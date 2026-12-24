import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

import { createRandom, fbm2 } from "@/lib/environment/random";

/**
 * Pedra: esfera fina LASCADA por planos (fraturas) e depois erodida por ruido.
 *
 * Os vertices sao soldados antes de deformar. Com o icosaedro cru cada face tem
 * os proprios vertices, e deslocar um por um abria rachaduras na malha.
 */
export function buildRockGeometry(seed: number, detail: number): THREE.BufferGeometry {
  const random = createRandom(seed);
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const geometry = mergeVertices(raw, 1e-4);
  raw.dispose();

  const cuts = Array.from({ length: 11 }, () => {
    const normal = new THREE.Vector3(random() * 2 - 1, random() * 1.5 - 0.5, random() * 2 - 1).normalize();
    return { normal, depth: 0.56 + random() * 0.3 };
  });
  const stretch = new THREE.Vector3(0.9 + random() * 0.45, 0.58 + random() * 0.26, 0.8 + random() * 0.35);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  const direction = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 1) {
    direction.fromBufferAttribute(position, i).normalize();
    point.copy(direction);
    for (const cut of cuts) {
      const over = point.dot(cut.normal) - cut.depth;
      // quina gasta: o corte nao e perfeito
      if (over > 0) point.addScaledVector(cut.normal, -over * 0.94);
    }
    const rough =
      fbm2(direction.x * 2.3 + direction.y * 1.1 + 9, direction.z * 2.3 - direction.y * 1.7, 4, seed & 255) - 0.5;
    const grit = fbm2(direction.x * 8 + direction.y * 3, direction.z * 8 + direction.y * 5, 3, 19) - 0.5;
    point.addScaledVector(direction, rough * 0.24 + grit * 0.05).multiply(stretch);
    position.setXYZ(i, point.x, point.y, point.z);
  }

  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
