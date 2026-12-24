/** Um objeto real, recortado de uma cena original, e o lugar dele no jardim. */
export type Place = {
  id: string;
  name: string;
  /** arquivo em public/modelos, com um par "-leve" para a distancia */
  model: string;
  x: number;
  z: number;
  /** escala sobre o tamanho nativo da cena de origem */
  scale: number;
  /** altura do objeto ja no jardim, em metros */
  height: number;
  /** metade da largura: decide de onde se ve a lupa e onde comeca o detalhe */
  radius: number;
  /** base: metros acima do chao, ou cota absoluta em `y` */
  lift?: number;
  y?: number;
  /** giro em volta do eixo vertical */
  yaw?: number;
  /** deita o objeto: a frente da cena original vira o topo */
  lying?: boolean;
  /** estreita ou alarga o objeto antes da escala */
  stretch?: [number, number, number];
  /** o que o corpo nao atravessa: raio ou [meia largura, meia profundidade] */
  solid?: number | [number, number];
  /** distancia em que deixa de ser desenhado */
  far?: number;
  /** planta: balanca com o vento e se afasta de quem passa */
  sway?: number;
  /** construcao grande: detalha ja a esta distancia da borda */
  detail?: number;
  /** repeticao de um objeto que ja tem lupa ao lado */
  copy?: boolean;
  /** cenas originais que a lupa abre: pasta e rotulo */
  scenes?: readonly (readonly [string, string])[];
};

export const FAR = 44;

type Spot = [x: number, z: number, yaw: number, scale?: number];

/** varios pes da mesma planta: so o primeiro ganha lupa */
export function clump(base: Omit<Place, "x" | "z" | "yaw">, spots: Spot[]): Place[] {
  return spots.map(([x, z, yaw, scale = 1], i) => ({
    ...base,
    id: i ? `${base.id}-${i + 1}` : base.id,
    x,
    z,
    yaw,
    scale: base.scale * scale,
    height: base.height * scale,
    copy: i > 0,
  }));
}
