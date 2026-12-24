import * as THREE from "three";

import type { PlantInstances } from "@/lib/environment/scatter";
import { REFLECTED_MASK } from "@/lib/environment/waterReflection";
import { ATMOSPHERE } from "@/lib/graphics/atmosphere";

/** Fabrica das malhas repetidas do cenario: nada aqui recebe clique. */

type InstanceOptions = {
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** aparece no espelho do lago */
  reflected?: boolean;
};

export function instances(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  matrices: THREE.Matrix4[],
  { castShadow = false, receiveShadow = true, reflected = false }: InstanceOptions = {},
) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, matrices.length));
  mesh.count = matrices.length;
  matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  mesh.raycast = () => null;
  if (reflected) mesh.layers.mask = REFLECTED_MASK;
  return mesh;
}

/** plantas com o atributo `aPlant` que `createPlantMaterial` espera */
export function plantInstances(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  plants: PlantInstances,
  options?: InstanceOptions,
) {
  geometry.setAttribute("aPlant", new THREE.InstancedBufferAttribute(plants.traits, 3));
  return instances(geometry, material, plants.matrices, options);
}

/** 0 de dia, 1 quando o sol ja esta baixo ou se foi: a hora de acender as luzes */
export function lampGlow() {
  return Math.max(ATMOSPHERE.night, 1 - THREE.MathUtils.smoothstep(ATMOSPHERE.elevation, 10, 21));
}
