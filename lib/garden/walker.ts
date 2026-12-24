import * as THREE from "three";

import type { WalkPose } from "@/lib/garden/walk";

/** (x, z, raio de influencia) de quem caminha; raio 0 = ninguem caminhando */
export const WALKER = { uWalker: { value: new THREE.Vector3(0, 0, 0) } };

/** fora do componente: a cena pode se refazer sem mandar ninguem de volta ao inicio */
export const walkerPose: WalkPose = { x: 0, z: 9, yaw: 0, pitch: -0.05 };
