import { GREENHOUSE, greenhouseGap, HOUSE, POOL } from "@/lib/environment/landmarks";
import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";
import { BEDS, type GardenSpecies } from "@/lib/garden/beds";
import { FOUNTAIN, GREENHOUSE_BEDS, LAB, NURSERY } from "@/lib/garden/greenhouse";
import { PLACES } from "@/lib/garden/places";
import { MILLS } from "@/lib/garden/places/mills";
import { scatterVictorias } from "@/lib/garden/victoria";

/** O que pode ser visto de perto com a lupa. */

export type ViewId = "front" | "side" | "close" | "top";
export type ActionId =
  | "rain" | "tap" | "breeze" | "dew" | "pollen" | "pollinate" | "bloom" | "mist" | "dry" | "ripple"
  | "lure" | "feed" | "glow" | "metamorphosis" | "flock" | "slow" | "lamp";

export const ACTION_LABELS: Record<ActionId, string> = {
  rain: "Chuva",
  tap: "Tocar folha",
  breeze: "Brisa",
  dew: "Orvalho",
  pollen: "Pólen",
  pollinate: "Polinização",
  bloom: "Florescer",
  mist: "Borrifar",
  dry: "Secar",
  ripple: "Tocar a água",
  lure: "Chamar borboletas",
  feed: "Alimentar",
  glow: "Peixe luminoso",
  metamorphosis: "Metamorfose",
  flock: "Revoada",
  slow: "Câmera lenta",
  lamp: "Acender a luminária",
};

/** os controles de cada cena original que fazem sentido dentro do jardim */
const BED_ACTIONS: Record<string, ActionId[]> = {
  rosas: ["breeze", "dew", "pollen", "bloom"],
  hibiscos: ["breeze", "pollinate", "pollen", "bloom"],
  orquideas: ["mist", "dry", "bloom"],
  cosmos: ["breeze", "dew", "pollen"],
  suculentas: ["mist", "dry"],
  "flor-rosa": ["breeze", "dew", "pollen", "bloom"],
  espinhosas: ["mist", "dry"],
  "primavera-1": ["breeze", "dew", "bloom"],
  "primavera-2": ["breeze", "dew", "bloom"],
  "hibiscos-estufa": ["breeze", "pollinate", "pollen", "bloom"],
  "roseiras-estufa": ["breeze", "dew", "pollen", "bloom"],
};
export type Specimen = {
  id: string;
  name: string;
  x: number;
  z: number;
  /** altura da planta, em metros */
  height: number;
  radius: number;
  actions: ActionId[];
  /** para onde a camera olha, em fracao da altura */
  aim?: number;
  /** cenas originais que se abrem daqui: pasta e rotulo */
  scenes?: readonly (readonly [string, string])[];
};

const BED_SCENES: Partial<Record<GardenSpecies, Specimen["scenes"]>> = {
  rose: [["30-rosa-de-jardim", "Rosa de jardim"]],
  hibiscus: [["08-hibiscus-rosa-sinensis", "Hibiscus rosa-sinensis"]],
  orchid: [["36-jardim-de-orquideas", "Jardim de orquídeas"]],
  cosmos: [["13-cosmos-e-hesperiidae", "Cosmos e borboleta"]],
  succulent: [["58-jardim-de-suculentas", "Jardim de suculentas"]],
  pinkbloom: [["09-flor-macro", "Flor macro"]],
  spiny: [["10-suculenta-espinhosa-macro", "Suculenta espinhosa"]],
  bougainvillea: [["11-bougainvillea", "Buganvília"]],
};

const BED_NAMES: Record<string, [string, number]> = {
  rosas: ["Roseiras", 0.75],
  hibiscos: ["Hibiscos", 1.15],
  orquideas: ["Orquídeas", 0.55],
  cosmos: ["Cosmos", 0.95],
  suculentas: ["Suculentas", 0.15],
  "flor-rosa": ["Flor rosa", 0.55],
  espinhosas: ["Suculentas espinhosas", 0.3],
  "primavera-1": ["Primavera (buganvília)", 1.6],
  "primavera-2": ["Primavera (buganvília)", 1.6],
  "hibiscos-estufa": ["Hibiscos da estufa", 1.15],
  "roseiras-estufa": ["Roseiras da estufa", 0.75],
};

// a folha mais perto da arvore: e a que se alcanca pela margem
const pad = scatterVictorias(9, 7).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];

export const SPECIMENS: readonly Specimen[] = [
  { id: "cordyline", name: "Cordyline pós-chuva", x: 6.8, z: -8.5, height: 1.5, radius: 0.8, actions: ["rain", "tap"], scenes: [["63-folha-de-cordyline", "Folha de cordyline"]] },
  ...BEDS.map((bed) => ({
    id: bed.id,
    name: BED_NAMES[bed.id][0],
    x: bed.x,
    z: bed.z,
    height: BED_NAMES[bed.id][1],
    radius: bed.radius,
    actions: BED_ACTIONS[bed.id],
    scenes: BED_SCENES[bed.species],
  })),
  // na agua: quem caminha so chega ate a margem, por isso o alcance maior
  { id: "vitorias", name: "Vitórias-régias", x: pad.x, z: pad.z, height: 0.1, radius: 3.5, actions: ["ripple", "rain"], scenes: [["34-lago-das-vitorias-regias", "Lago das vitórias-régias"], ["52-vitoria-regia-a-face-oculta", "A face oculta"]] },
  { id: "peixes", name: "Peixes do tablado", x: POOL.x, z: POOL.z, height: 0.1, radius: POOL.radius, actions: ["feed", "ripple", "glow"] },
  ...GREENHOUSE_BEDS.map((bed): Specimen => ({ id: bed.id, name: bed.name, x: bed.x, z: bed.z, height: 1.15, radius: 0.62, actions: ["mist", "dry", "lure"], aim: 0.65 })),
  { id: "fonte", name: "Fonte", x: FOUNTAIN.x, z: FOUNTAIN.z, height: 1, radius: FOUNTAIN.radius, actions: ["ripple"], aim: 0.6 },
  { id: "viveiro", name: "Viveiro de crisálidas", x: NURSERY.x, z: NURSERY.z, height: 1.3, radius: NURSERY.radius, actions: ["metamorphosis"], aim: 0.92 },
  { id: "bancada", name: "Bancada do naturalista", x: LAB.x, z: LAB.z, height: 1.1, radius: LAB.radius, actions: ["lamp"], aim: 0.85 },
  { id: "borboletas", name: "Borboletas", x: GREENHOUSE.x + 0.6, z: GREENHOUSE.z, height: 1.9, radius: 0.3, actions: ["flock", "slow"], aim: 0.75 },
  // a porta da casa: clicar entra na cena completa
  { id: "casa", name: "Casa de meditação", x: HOUSE.x, z: HOUSE.z - HOUSE.halfZ, height: 2.2, radius: 1.2, actions: [], aim: 0.5, scenes: [["04-santuario-zen", "Entrar na casa"]] },
  { id: "cataventos", name: "Cataventos", x: MILLS[0].x, z: MILLS[0].z, height: 2.4, radius: 0.5, actions: ["breeze"], aim: 0.75, scenes: [["campo-dos-cataventos", "Campo dos cataventos"]] },
  ...PLACES.filter((item) => !item.copy).map((item): Specimen => {
    // mesa e galho: a lupa olha para o objeto, e nao para o chao embaixo dele
    const lift = item.lift ?? (item.y === undefined ? 0 : Math.max(0, item.y - Math.max(terrainHeight(item.x, item.z), WATER_LEVEL)));
    const visible = Math.min(item.height, 3.2);
    const height = Math.max(0.12, lift + visible);
    return { id: item.id, name: item.name, x: item.x, z: item.z, height, radius: item.radius, actions: item.sway ? ["breeze"] : [], aim: (lift + visible * 0.5) / height, scenes: item.scenes };
  }),
];

export const specimenById = (id: string | null) => SPECIMENS.find((specimen) => specimen.id === id);

const REACH = 2.4;

export function nearestSpecimen(x: number, z: number): Specimen | null {
  let best: Specimen | null = null;
  let bestGap = REACH;
  for (const specimen of SPECIMENS) {
    const gap = Math.hypot(x - specimen.x, z - specimen.z) - specimen.radius;
    if (gap < bestGap) {
      best = specimen;
      bestGap = gap;
    }
  }
  return best;
}

const INDOOR = SPECIMENS.filter((specimen) => greenhouseGap(specimen.x, specimen.z) === 0);

/** onde ha lupa agora: dentro da estufa em tudo, no jardim so no mais proximo */
export function lensTargets(x: number, z: number): readonly Specimen[] {
  if (greenhouseGap(x, z) === 0) return INDOOR;
  const near = nearestSpecimen(x, z);
  return near ? [near] : [];
}

/** true = alta qualidade; a folga entre entrar e sair evita piscar na fronteira */
export function detailLevel(high: boolean, distance: number) {
  return high ? distance < 8.5 : distance < 7;
}

type Point = [number, number, number];

/** enquadramento de uma vista, sempre pelo lado em que a pessoa esta */
export function viewPose(specimen: Specimen, view: ViewId, from: { x: number; z: number }) {
  const base = Math.max(terrainHeight(specimen.x, specimen.z), WATER_LEVEL);
  const size = Math.max(0.55, specimen.height, Math.min(1.4, specimen.radius));
  const heading = Math.atan2(from.z - specimen.z, from.x - specimen.x);
  const angle = view === "side" ? heading + Math.PI / 2 : heading;
  const distance = { front: 2.1, side: 2.1, close: 0.95, top: 0.55 }[view] * size;
  const lift = { front: 0.95, side: 0.9, close: 0.95, top: 2.1 }[view] * size;
  const target: Point = [specimen.x, base + specimen.height * (specimen.aim ?? (view === "close" ? 0.62 : 0.3)), specimen.z];
  const x = specimen.x + Math.cos(angle) * distance;
  const z = specimen.z + Math.sin(angle) * distance;
  const position: Point = [x, Math.max(base + lift, terrainHeight(x, z) + 0.25), z];
  return { position, target };
}
