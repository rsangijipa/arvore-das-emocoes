import { clump, type Place } from "@/lib/garden/places/kit";
import { plant, PLANTERS } from "@/lib/garden/places/planters";

/** Clareira: canteiros ao lado das trilhas, o canto seco e o piquenique perto do lago. */
export const GARDEN: readonly Place[] = [
  // canteiro das rosas, na trilha do leste
  ...plant({ id: "rosa-jardim", name: "Rosa de jardim", model: "rosa-jardim", scale: 0.042, height: 0.35, radius: 0.5, sway: 1, scenes: [["30-rosa-de-jardim", "Rosa de jardim"], ["60-rosa-de-orvalho", "Rosa de orvalho"]] }, PLANTERS.roses, 4, 2),
  ...plant({ id: "rosa-vermelha", name: "Rosa vermelha", model: "rosa-vermelha", scale: 0.05, height: 0.63, radius: 0.45, sway: 1, scenes: [["61-rosa-macro", "Rosa macro"]] }, PLANTERS.redRoses, 4, 2),
  ...plant({ id: "cosmos-amarelo", name: "Cosmos-amarelo", model: "cosmos-amarelo", scale: 0.1, height: 0.76, radius: 0.45, sway: 1.3, scenes: [["28-cosmos-sulphureus", "Cosmos sulphureus"], ["29-cosmo-laranja", "Cosmo laranja"], ["13-cosmos-e-hesperiidae", "Cosmos e borboleta"]] }, PLANTERS.cosmos, 4, 2),
  ...plant({ id: "ixora", name: "Ixora vermelha", model: "ixora", scale: 0.075, height: 0.71, radius: 0.45, sway: 0.6, scenes: [["41-ixora-vermelha", "Ixora vermelha"]] }, PLANTERS.ixora, 3, 2),
  // canteiro de folhagens, na sombra da arvore
  ...plant({ id: "folhagem", name: "Folhagem reticulada", model: "folhagem", scale: 0.11, height: 0.55, radius: 0.45, sway: 0.7, scenes: [["02-folhagem-reticulada-e-inflorescencias", "Folhagem reticulada"], ["01-folha-em-contraluz", "Folha em contraluz"]] }, PLANTERS.foliage, 3, 2),
  ...plant({ id: "coleus", name: "Cóleus", model: "coleus", scale: 0.12, height: 0.42, radius: 0.4, sway: 0.7, scenes: [["07-coleus-macro-jardim", "Cóleus"]] }, PLANTERS.coleus, 3, 2),
  ...plant({ id: "flor-rosa-real", name: "Flor macro", model: "flor-rosa", scale: 0.04, height: 0.28, radius: 0.4, sway: 1, scenes: [["09-flor-macro", "Flor macro"], ["35-universo-dentro-de-uma-flor", "Universo dentro de uma flor"], ["18-flores-contra-o-ceu", "Flores contra o céu"]] }, PLANTERS.pink, 4, 2),
  // canto seco: mourao com cacto e euforbias
  { id: "mourao", name: "Mourão, raízes e cacto", model: "mourao", x: 9.6, z: 8, scale: 0.07, height: 1.95, radius: 0.4, solid: 0.35, yaw: 0.6, scenes: [["17-mourao-raizes-e-cacto", "Mourão e cacto"], ["38-deserto-que-floresce", "Deserto que floresce"]] },
  ...clump({ id: "euphorbia", name: "Euphorbia", model: "euphorbia", scale: 0.2, height: 1.08, radius: 0.45, solid: 0.35, sway: 0.3, scenes: [["26-euphorbia-sob-o-ceu", "Euphorbia sob o céu"], ["10-suculenta-espinhosa-macro", "Suculenta espinhosa"]] }, [[11.2, 8.4, 0], [8.3, 7.1, 2.4, 0.85]]),
  { id: "ipe", name: "Ipê-amarelo", model: "ipe", x: 20.6, z: 9.4, scale: 0.78, height: 6.9, radius: 0.6, solid: 0.4, yaw: 1, far: 80, sway: 0.15, scenes: [["33-arvore-fractal-viva", "Árvore fractal"], ["13-ipe-rosa", "Ipê-rosa"], ["06-copa-nuvens", "Copa e nuvens"]] },
  { id: "ipe-2", name: "Ipê-amarelo", model: "ipe", x: 12.6, z: 21.4, scale: 0.68, height: 6, radius: 0.6, solid: 0.4, yaw: 3.4, far: 80, sway: 0.15, copy: true },
  // descanso
  { id: "piquenique", name: "Piquenique na beira do lago", model: "piquenique", x: 11.6, z: -10.2, scale: 0.75, height: 1.1, radius: 1.9, solid: 1.3, yaw: 0.5, scenes: [["31-crepusculo-beira-rio", "Crepúsculo na beira do rio"], ["34-lago-das-vitorias-regias", "Lago das vitórias-régias"]] },
  { id: "banco", name: "Banco da praça", model: "banco", x: 4.9, z: 24.6, scale: 1, height: 1, radius: 0.8, solid: 0.6, yaw: -1.8, scenes: [["40-banco-na-praca", "Banco na praça"]] },
  { id: "banco-2", name: "Banco da praça", model: "banco", x: 17.6, z: 11.8, scale: 1, height: 1, radius: 0.8, solid: 0.6, yaw: 0.1, copy: true },
];
