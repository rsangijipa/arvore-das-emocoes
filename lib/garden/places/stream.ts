import { BOARDWALK, BRIDGE } from "@/lib/environment/landmarks";
import type { Place } from "@/lib/garden/places/kit";

/** Riacho: passarela, ponte de bambu, o bambuzal e as pedras da margem. */
export const STREAMSIDE: readonly Place[] = [
  { id: "passarela", name: "Passarela na mata", model: "passarela", x: BOARDWALK.x, z: BOARDWALK.z, y: BOARDWALK.deck - 0.35, scale: 0.79, height: 1.1, radius: 1.4, detail: 10, far: 60, scenes: [["14-passarela-na-mata-tropical", "Passarela na mata"], ["27-beira-do-igarape", "Beira do igarapé"]] },
  { id: "pedras-empilhadas", name: "Pedras da corredeira", model: "pedras-empilhadas", x: -34.7, z: -18.4, scale: 0.42, height: 0.55, radius: 0.55, solid: 0.45, lift: -0.04, yaw: 0.4, scenes: [["59-pedras-da-corredeira", "Pedras da corredeira"]] },
  { id: "rocha", name: "Rocha com sulcos", model: "rocha", x: -29.6, z: -19.6, scale: 0.17, height: 0.4, radius: 1.1, solid: 1, lying: true, lift: -0.56, yaw: 0.6, scenes: [["16-rocha-com-sulcos", "Rocha com sulcos"]] },
  { id: "ponte-bambu", name: "Ponte de bambu", model: "ponte-bambu", x: BRIDGE.x, z: BRIDGE.z, y: BRIDGE.foot - 0.6, scale: 0.85, height: 1.8, radius: 1.8, detail: 8, yaw: -BRIDGE.heading, far: 60, scenes: [["floresta-de-bambu-ao-amanhecer", "Floresta de bambu"]] },
  { id: "bambuzal", name: "Bambuzal", model: "bambuzal", x: -25.6, z: -40.6, scale: 0.5, height: 9.6, radius: 3, solid: [2.6, 3.4], far: 80, sway: 0.12, scenes: [["floresta-de-bambu-ao-amanhecer", "Floresta de bambu"]] },
  { id: "bambuzal-2", name: "Bambuzal", model: "bambuzal", x: -14.6, z: -41, scale: 0.46, height: 8.9, radius: 3, solid: [2.6, 3.2], yaw: 2.4, far: 80, sway: 0.12, copy: true },
  { id: "lanterna-pedra", name: "Lanterna de pedra", model: "lanterna-pedra", x: -19.4, z: -38, scale: 0.55, height: 1.4, radius: 0.6, solid: 0.5, yaw: 2.6, scenes: [["floresta-de-bambu-ao-amanhecer", "Floresta de bambu"]] },
];
