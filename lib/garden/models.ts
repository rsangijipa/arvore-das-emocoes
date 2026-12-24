import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import { attachAtmosphere } from "@/lib/graphics/atmosphere";

/**
 * Modelos recortados das cenas originais.
 *
 * Cada arquivo e baixado uma vez so; as copias dividem geometria e textura. Quem
 * ninguem mais usa sai da memoria da placa.
 */
/** cenas com luz propria deixaram a cor escura ou lavada: corrige na luz do jardim */
const TONES: Record<string, [number, number, number]> = {
  cogumelo: [0.52, 0.27, 0.12],
  passarela: [2.6, 2.3, 2],
  samambaia: [2.4, 2.4, 1.3],
};

type Entry = { users: number; ready: Promise<THREE.Group> };

const loader = new GLTFLoader();
const cache = new Map<string, Entry>();

function prepare(root: THREE.Group, file: string) {
  const detailed = !file.endsWith("-leve");
  const tone = TONES[file.replace(/-leve$/, "")];
  const toned = new Set<THREE.Material>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = detailed;
    mesh.receiveShadow = true;
    // quem recebe clique sao as lupas: varrer milhares de folhas por clique seria caro
    mesh.raycast = () => {};
    const material = mesh.material as THREE.MeshStandardMaterial;
    if (tone && !toned.has(material)) {
      toned.add(material);
      material.color.setRGB(material.color.r * tone[0], material.color.g * tone[1], material.color.b * tone[2]);
    }
    material.onBeforeCompile = attachAtmosphere;
    if (material.map) material.map.anisotropy = 8;
  });
  return root;
}

function dispose(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const material = mesh.material as THREE.MeshStandardMaterial;
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
    material.dispose();
  });
}

export async function borrowModel(file: string) {
  let entry = cache.get(file);
  if (!entry) {
    entry = {
      users: 0,
      ready: loader.loadAsync(`/modelos/${file}.glb`).then((gltf) => prepare(gltf.scene, file)),
    };
    cache.set(file, entry);
  }
  entry.users += 1;
  try {
    return (await entry.ready).clone();
  } catch (error) {
    if (cache.get(file) === entry) cache.delete(file);
    throw error;
  }
}

export function returnModel(file: string) {
  const entry = cache.get(file);
  if (!entry) return;
  entry.users -= 1;
  if (entry.users > 0) return;
  cache.delete(file);
  void entry.ready.then(dispose, () => {});
}
