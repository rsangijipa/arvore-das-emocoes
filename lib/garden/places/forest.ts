import { clump, type Place } from "@/lib/garden/places/kit";

/** Volta pela mata: arvores altas, troncos caidos e o que vive neles. */
const FALLEN = { x: -30.3, z: -6.8, yaw: 0.35 };
const PINE = { x: -29.4, z: 11.4 };

/** galhos do pinheiro em espiral, menores perto da ponta */
const BRANCHES: Place[] = Array.from({ length: 24 }, (_, i) => {
  const t = i / 23;
  const yaw = i * 2.39996 + 0.9;
  const scale = 0.052 * (1 - t * 0.55);
  // o recorte tem a base do galho em -x: anda meio comprimento para fora do tronco
  const reach = 9 * scale;
  return {
    id: i ? `pinha-${i + 1}` : "pinha",
    name: "Pinheiro e pinha",
    model: "pinha",
    x: PINE.x + Math.cos(yaw) * reach,
    z: PINE.z - Math.sin(yaw) * reach,
    yaw,
    scale,
    height: 13.9 * scale,
    radius: 0.6,
    lift: 0.95 + t * 3.3,
    far: 60,
    sway: 0.2,
    copy: i > 0,
    scenes: [["43-engrenagem-natural-da-pinha", "Engrenagem da pinha"]],
  };
});

export const FOREST: readonly Place[] = [
  { id: "arvore-gigante", name: "Sob a copa", model: "arvore-gigante", x: -28, z: -2.4, scale: 0.4, height: 14.6, radius: 1, solid: 0.8, far: 90, sway: 0.08, scenes: [["62-sob-a-copa", "Sob a copa"], ["45-cartografia-da-casca", "Cartografia da casca"]] },
  ...([[-39.5, -4, 1.3, 0.42], [-37.5, 5.5, 2.6, 0.36], [-23.5, 14.2, 4, 0.34], [-38.5, -13.5, 5.2, 0.38], [-26.5, -13, 0.7, 0.36]] as const).map(
    ([x, z, yaw, scale], i): Place => ({ id: `arvore-gigante-${i + 2}`, name: "Árvore da mata", model: "arvore-gigante", x, z, yaw, scale, height: 36.7 * scale, radius: 1, solid: 0.7, far: 90, sway: 0.08, copy: true }),
  ),
  ...BRANCHES,
  { id: "jatai", name: "Cidade de cera das jataís", model: "jatai", x: -20.8, z: 5.4, scale: 0.09, height: 2.25, radius: 1, solid: 0.95, yaw: -Math.PI / 4, scenes: [["53-cidade-de-cera", "Cidade de cera"]] },
  { id: "castanha", name: "Ouriço da castanha", model: "castanha", x: -22.6, z: 10.8, scale: 0.12, height: 0.28, radius: 0.7, solid: 0.5, lift: -0.04, scenes: [["49-o-ourico-da-castanha", "O ouriço da castanha"]] },
  { id: "tronco-musgo", name: "Tronco com musgo estrelado", model: "tronco-musgo", x: FALLEN.x, z: FALLEN.z, scale: 0.34, height: 0.8, radius: 1.3, solid: 1, yaw: FALLEN.yaw, stretch: [0.58, 1, 1], lying: true, lift: -0.42, scenes: [["03-tronco-com-rosetas-de-musgo-estrelado", "Rosetas de musgo"], ["19-tronco-com-musgo", "Tronco com musgo"]] },
  ...clump({ id: "bromelia", name: "Bromélias", model: "bromelia", scale: 0.5, height: 0.22, radius: 0.4, sway: 0.4, scenes: [["jardim-suspenso-de-bromelias", "Jardim suspenso de bromélias"]] }, [[-29.4, -9.4, 0], [-30.4, -9.6, 1.6, 0.8], [-29.9, -10.3, 3, 1.1]]),
  ...clump({ id: "cogumelo", name: "Cogumelos e lamelas", model: "cogumelo", scale: 0.045, height: 0.42, radius: 0.3, lift: -0.07, scenes: [["42-arquitetura-das-lamelas", "Arquitetura das lamelas"]] }, [[-29.4, -3.4, 0], [-29.1, -3.9, 2, 0.6], [-29.8, -3.8, 4, 0.75]]),
  { id: "teia", name: "Teia de aranha", model: "teia", x: -28.9, z: 3.2, scale: 0.55, height: 1.5, radius: 0.9, solid: [0.9, 0.3], yaw: -0.65, sway: 0.2, scenes: [["51-a-engenharia-da-teia-de-aranha", "Engenharia da teia"], ["48-um-mundo-dentro-do-orvalho", "Um mundo dentro do orvalho"]] },
  { id: "galho-seco", name: "Galho seco", model: "galho-seco", x: -36.4, z: -8.6, scale: 0.32, height: 0.95, radius: 1.1, solid: 0.7, yaw: 1.2, lift: -0.06, scenes: [["46-galho-seco-geometria-organica", "Galho seco"]] },
  ...clump({ id: "samambaia", name: "Báculo da samambaia", model: "samambaia", scale: 1, height: 0.9, radius: 0.35, sway: 1, lift: -0.08, scenes: [["54-o-baculo-que-se-desenrola", "O báculo que se desenrola"]] }, [[-31.1, -12.8, 0], [-30.6, -13.6, 2, 1.1], [-35.4, -13.2, 4, 1.15], [-26, -4, 1, 1], [-19.2, 5.2, 3, 0.9], [-34.9, -15.6, 5, 0.95], [-12.4, 9.8, 2.6, 0.9]]),
  { id: "orquidario", name: "Ripado das orquídeas", model: "orquidario", x: -18.5, z: 13.6, scale: 0.96, height: 2.7, radius: 3, solid: [3.6, 2.9], yaw: Math.PI, far: 60, scenes: [["36-jardim-de-orquideas", "Jardim de orquídeas"]] },
  { id: "cattleya", name: "Cattleya", model: "cattleya", x: -14.85, z: 10.3, scale: 0.016, height: 0.2, radius: 0.15, lift: 1.35, yaw: Math.PI, sway: 0.5, scenes: [["47-orquidea-exploracao-botanica-macro", "Orquídea macro"]] },
];

export const PINE_TRUNK = PINE;
export const FALLEN_TRUNK = FALLEN;
