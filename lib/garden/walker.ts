import * as THREE from "three";

import type { WalkPose } from "@/lib/garden/walk";

/** (x, z, raio de influencia) de quem caminha; raio 0 = ninguem caminhando */
export const WALKER = { uWalker: { value: new THREE.Vector3(0, 0, 0) } };

/** fora do componente: a cena pode se refazer sem mandar ninguem de volta ao inicio */
export const walkerPose: WalkPose = { x: 0, z: 9, yaw: 0, pitch: -0.05 };

export const MIN_FOV = 18;
export const MAX_FOV = 75;
/** zoom pela roda do mouse: fecha ou abre a lente */
export const zoomFov = (fov: number, deltaY: number) => Math.min(MAX_FOV, Math.max(MIN_FOV, fov + deltaY * 0.045));
