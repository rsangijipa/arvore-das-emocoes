/**
 * Forma e nervuras da folha-mensagem.
 *
 * Uma folha e descrita por duas curvas de borda em volta de uma nervura central.
 * Destas curvas saem o contorno vetorial do cartao, a malha 3D que voa e as
 * nervuras: por construcao a folha clicada e a folha aberta sao a mesma.
 *
 * Coordenadas do desenho: viewBox 1600 x 700, base a esquerda, ponta a direita.
 */

export type LeafShape = "oval" | "lanceolada" | "cordada" | "serrilhada" | "ondulada";

/**
 * Padroes reais de venacao:
 *  - penada: laterais retas ate a borda (faia, castanheira)
 *  - arqueada: laterais que sobem e correm junto da borda (corniso)
 *  - palmada: varias nervuras fortes saindo da base (tilia)
 *  - paralela: fios da base a ponta (bambu, lirio)
 *  - reticulada: laterais que se ligam em malha fechada (salvia)
 *  - bifurcada: cada fio se divide em dois (ginkgo)
 */
export type Venation = "penada" | "arqueada" | "palmada" | "paralela" | "reticulada" | "bifurcada";

export const LEAF_SHAPES: LeafShape[] = ["oval", "serrilhada", "cordada", "ondulada", "lanceolada"];
export const VENATIONS: Venation[] = ["penada", "arqueada", "reticulada", "palmada", "bifurcada", "paralela"];

const BASE_X = 219;
const TIP_X = 1529;
const SPAN = TIP_X - BASE_X;

type Point = [number, number];

export const leafX = (t: number) => BASE_X + SPAN * t;
/** nervura central: arco suave que cai ate a ponta */
export const midribY = (t: number) => 359 - 4 * Math.sin(Math.PI * t) + 35 * t * t;

type Profile = { peak: number; fullness: number; reach: number; base: number };

const PROFILES: Record<LeafShape, Profile> = {
  oval: { peak: 0.6, fullness: 0.72, reach: 252, base: 0 },
  serrilhada: { peak: 0.62, fullness: 0.7, reach: 246, base: 0 },
  cordada: { peak: 0.46, fullness: 0.66, reach: 264, base: 0.15 },
  ondulada: { peak: 0.68, fullness: 0.6, reach: 240, base: 0 },
  lanceolada: { peak: 0.68, fullness: 0.78, reach: 236, base: 0 },
};

/** onde o corpo da folha cordada atinge a largura maxima: ali o lobulo emenda liso */
const LOBE_END = Math.pow(0.5, 1 / PROFILES.cordada.peak);

function saw(value: number) {
  const f = value - Math.floor(value);
  // dente de serra inclinado para a ponta
  return f < 0.78 ? f / 0.78 : 1 - (f - 0.78) / 0.22;
}

/** meia largura da lamina em `t`, em unidades do desenho; `side` = -1 em cima, +1 embaixo */
export function leafHalfWidth(shape: LeafShape, t: number, side: 1 | -1) {
  if (t <= 0 || t >= 1) return 0;
  const { peak, fullness, reach } = PROFILES[shape];
  const body = Math.pow(Math.sin(Math.PI * Math.pow(t, peak)), fullness);
  // nenhuma folha e simetrica: um lado sempre cresce um pouco mais
  const lopsided = 1 + side * 0.035 * Math.cos(t * 4.2);
  let width = reach * body * lopsided;
  // meia elipse: sai do peciolo para tras, contorna o lobulo e encontra o corpo
  if (shape === "cordada" && t < LOBE_END) width = reach * lopsided * 0.5 * (1 - Math.cos((Math.PI * t) / LOBE_END));
  const alive = Math.min(1, t / 0.08) * Math.min(1, (1 - t) / 0.05);
  if (shape === "serrilhada") width *= 1 + (saw(t * 21 + (side > 0 ? 0.4 : 0)) - 0.6) * 0.075 * alive;
  if (shape === "ondulada") width *= 1 + Math.sin(t * Math.PI * 11 + side * 0.9) * 0.062 * alive;
  return width;
}

/**
 * Quanto da folha serve para texto quando ela esta em pe: a parte mais estreita da
 * faixa central, menos uma margem. Fracao do comprimento do desenho (1600).
 */
export function leafReadingWidth(shape: LeafShape) {
  let narrowest = Infinity;
  for (let t = 0.3; t <= 0.6; t += 0.02) {
    narrowest = Math.min(narrowest, leafHalfWidth(shape, t, 1) + leafHalfWidth(shape, t, -1));
  }
  return (narrowest * 0.87) / 1600;
}

/** recuo da base: na folha cordada os lobulos passam para tras do peciolo */
function baseSetback(shape: LeafShape, t: number) {
  return t < LOBE_END ? -PROFILES[shape].base * Math.sin((Math.PI * t) / LOBE_END) * SPAN : 0;
}

export function edgePoint(shape: LeafShape, t: number, side: 1 | -1): Point {
  return [leafX(t) + baseSetback(shape, t), midribY(t) + side * leafHalfWidth(shape, t, side)];
}

const f = (value: number) => value.toFixed(1);

/** pontos viram curva de Bezier passando por todos eles (Catmull-Rom) */
export function smoothPath(points: Point[], tension = 6) {
  let path = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    path +=
      `C${f(p1[0] + (p2[0] - p0[0]) / tension)} ${f(p1[1] + (p2[1] - p0[1]) / tension)} ` +
      `${f(p2[0] - (p3[0] - p1[0]) / tension)} ${f(p2[1] - (p3[1] - p1[1]) / tension)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return path;
}

export function leafOutline(shape: LeafShape) {
  const steps = shape === "serrilhada" ? 190 : 72;
  // mais pontos perto da base e da ponta, onde a curva fecha
  const at = (i: number) => (1 - Math.cos((i / steps) * Math.PI)) / 2;
  const upper = Array.from({ length: steps + 1 }, (_, i) => edgePoint(shape, at(i), -1));
  const lower = Array.from({ length: steps }, (_, i) => edgePoint(shape, at(steps - 1 - i), 1));
  return `${smoothPath([...upper, ...lower], shape === "serrilhada" ? 9 : 6)}Z`;
}

export function leafMidrib(offset = 0) {
  return smoothPath(Array.from({ length: 13 }, (_, i): Point => [leafX(i / 12), midribY(i / 12) + offset]));
}

export type VeinStroke = { path: string; width: number };
export type VeinSet = {
  /** nervuras grossas, em sulco */
  primary: VeinStroke[];
  secondary: string[];
  /** malha fina entre elas */
  mesh: string[];
  /** faixas entre nervuras, onde a lamina estufa */
  quilt: string[];
};

const SIDES = [-1, 1] as const;

/** ponto a uma fracao `out` (0 nervura central, 1 borda) */
function inside(shape: LeafShape, t: number, out: number, side: 1 | -1): Point {
  const [x, y] = edgePoint(shape, t, side);
  const middle: Point = [leafX(t), midribY(t)];
  return [middle[0] + (x - middle[0]) * out, middle[1] + (y - middle[1]) * out];
}

type Lateral = (out: number) => { t: number; out: number };

function strokeOf(shape: LeafShape, side: 1 | -1, lateral: Lateral, from = 0, to = 1, steps = 9): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const at = lateral(from + ((to - from) * i) / steps);
    return inside(shape, Math.min(0.995, at.t), at.out, side);
  });
}

function pinnate(shape: LeafShape, random: () => number, style: "penada" | "arqueada" | "reticulada"): VeinSet {
  const set: VeinSet = { primary: [], secondary: [], mesh: [], quilt: [] };
  const count = style === "arqueada" ? 7 : style === "reticulada" ? 9 : 12;

  for (const side of SIDES) {
    const laterals: Lateral[] = [];
    for (let i = 0; i < count; i += 1) {
      const start = 0.008 + (i + (side > 0 ? 0.45 : 0)) * (0.9 / count) + (random() - 0.5) * 0.01;
      // junto ao peciolo a nervura sai quase reta; mais adiante, inclinada para a ponta
      const opened = 0.16 + 0.84 * Math.min(1, start / 0.2);
      const lean = (style === "arqueada" ? 0.36 : 0.15) * (1 - start * 0.55) * (style === "arqueada" ? 0.5 + opened * 0.5 : opened);
      const limit = style === "arqueada" ? 0.86 : 0.965;
      laterals.push((s) =>
        style === "arqueada"
          ? { t: start + lean * Math.pow(s, 1.7), out: limit * Math.sin(Math.min(1, s * 1.12) * Math.PI * 0.5) }
          : { t: start + lean * (s * 0.72 + s * s * 0.28), out: limit * s },
      );
    }

    laterals.forEach((lateral, i) => {
      const taper = 1 - (i / count) * 0.45;
      set.primary.push({ path: smoothPath(strokeOf(shape, side, lateral)), width: 4.8 * taper });
      const next = laterals[i + 1];
      if (!next) return;

      const between = (mix: number): Lateral => (s) => {
        const a = lateral(s);
        const b = next(s);
        return { t: a.t + (b.t - a.t) * mix, out: a.out + (b.out - a.out) * mix };
      };
      set.quilt.push(smoothPath(strokeOf(shape, side, between(0.5), 0.1, 0.92, 6)));

      // terciarias em escada: cruzam de uma lateral para a vizinha
      const rungs = style === "reticulada" ? 13 : 9;
      for (let k = 1; k < rungs; k += 1) {
        const s = (k + (random() - 0.5) * 0.55) / rungs;
        const bow = (random() - 0.5) * 0.05 + 0.03;
        set.secondary.push(
          smoothPath(
            [0, 0.34, 0.68, 1].map((mix) => {
              const at = between(mix)(Math.min(0.985, s + bow * Math.sin(mix * Math.PI)));
              return inside(shape, at.t, at.out, side);
            }),
          ),
        );
        // quaternarias: fecham a malha entre dois degraus
        const links = style === "reticulada" ? 3 : 2;
        for (let m = 1; m <= links; m += 1) {
          const mix = m / (links + 1) + (random() - 0.5) * 0.12;
          const a = between(mix)(s);
          const b = between(mix + (random() - 0.5) * 0.16)(Math.min(0.985, s + 0.95 / rungs));
          set.mesh.push(smoothPath([inside(shape, a.t, a.out, side), inside(shape, b.t, b.out, side)]));
        }
      }
    });
  }
  return set;
}

function palmate(shape: LeafShape, random: () => number): VeinSet {
  const set: VeinSet = { primary: [], secondary: [], mesh: [], quilt: [] };
  for (const side of SIDES) {
    // tres mestras por lado abrindo em leque desde o peciolo
    const masters = [0.30, 0.56, 0.86].map((out, i): Lateral => {
      const end = [0.97, 0.80, 0.46][i];
      return (s) => ({ t: 0.004 + (end - 0.004) * Math.pow(s, 1.05), out: out * Math.pow(Math.sin(Math.min(1, s * 1.25) * Math.PI * 0.5), 0.8) });
    });
    masters.forEach((master, i) => {
      set.primary.push({ path: smoothPath(strokeOf(shape, side, master, 0, 1, 12)), width: 6.2 - i * 0.9 });
    });
    const rails: Lateral[] = [(s) => ({ t: s * 0.99, out: 0 }), ...masters, (s) => ({ t: s * 0.62, out: 0.975 })];
    for (let r = 0; r < rails.length - 1; r += 1) {
      const rungs = 17 - r * 2;
      for (let k = 2; k < rungs; k += 1) {
        const s = (k + (random() - 0.5) * 0.5) / rungs;
        const a = rails[r](s);
        const b = rails[r + 1](Math.min(0.98, s + 0.03));
        const mid: { t: number; out: number } = { t: (a.t + b.t) / 2 + 0.012, out: (a.out + b.out) / 2 };
        set.secondary.push(smoothPath([a, mid, b].map((at) => inside(shape, at.t, at.out, side))));
        const c = rails[r](Math.min(0.98, s + 0.9 / rungs));
        const d = rails[r + 1](Math.min(0.98, s + 0.9 / rungs));
        for (const m of [0.33, 0.67]) {
          set.mesh.push(
            smoothPath([
              inside(shape, a.t + (b.t - a.t) * m, a.out + (b.out - a.out) * m, side),
              inside(shape, c.t + (d.t - c.t) * m, c.out + (d.out - c.out) * m, side),
            ]),
          );
        }
      }
      const a = rails[r];
      const b = rails[r + 1];
      set.quilt.push(
        smoothPath(strokeOf(shape, side, (s) => ({ t: (a(s).t + b(s).t) / 2, out: (a(s).out + b(s).out) / 2 }), 0.15, 0.9, 8)),
      );
    }
  }
  return set;
}

function parallel(shape: LeafShape, random: () => number): VeinSet {
  const set: VeinSet = { primary: [], secondary: [], mesh: [], quilt: [] };
  const lines = 9;
  for (const side of SIDES) {
    for (let i = 1; i <= lines; i += 1) {
      const out = i / (lines + 0.6);
      const rail = (value: number): Lateral => (s) => ({ t: 0.006 + s * 0.985, out: value });
      const strong = i % 3 === 0;
      const path = smoothPath(strokeOf(shape, side, rail(out), 0, 1, 20));
      if (strong) set.primary.push({ path, width: 4 });
      else set.secondary.push(path);
      set.secondary.push(smoothPath(strokeOf(shape, side, rail(out - 0.5 / (lines + 0.6)), 0.03, 0.96, 18)));
      if (i % 2 === 0) set.quilt.push(smoothPath(strokeOf(shape, side, rail(out - 0.02), 0.06, 0.92, 12)));
      // travessas curtas e raras, como na lamina do lirio
      for (let k = 0; k < 13; k += 1) {
        const t = 0.06 + ((k + random()) / 13) * 0.86;
        set.mesh.push(
          smoothPath([inside(shape, t, out - 1 / (lines + 0.6), side), inside(shape, t + 0.006, out, side)]),
        );
      }
    }
  }
  return set;
}

function forked(shape: LeafShape, random: () => number): VeinSet {
  const set: VeinSet = { primary: [], secondary: [], mesh: [], quilt: [] };
  const grow = (side: 1 | -1, t: number, out: number, reach: number, spread: number, level: number) => {
    const length = (level === 0 ? 0.1 : 0.215 - level * 0.02) * (0.86 + random() * 0.28);
    const endT = Math.min(0.99, t + length);
    const endOut = Math.min(0.97, Math.max(0.02, out + (reach - out) * (level === 0 ? 0.8 : 0.72)));
    const bend = { t: (t + endT) / 2, out: out + (endOut - out) * 0.58 };
    const path = smoothPath([
      inside(shape, t, out, side),
      inside(shape, bend.t, bend.out, side),
      inside(shape, endT, endOut, side),
    ]);
    if (level <= 2) set.primary.push({ path, width: 4.6 - level * 1.0 });
    else set.secondary.push(path);
    if (level === 3) set.quilt.push(path);
    if (endT < 0.97 && level < 5) {
      grow(side, endT, endOut, Math.min(0.98, reach + spread), spread * 0.56, level + 1);
      grow(side, endT, endOut, Math.max(0.02, reach - spread), spread * 0.56, level + 1);
    }
  };
  for (const side of SIDES) {
    for (const [reach, spread] of [
      [0.12, 0.07],
      [0.34, 0.08],
      [0.56, 0.08],
      [0.77, 0.08],
      [0.94, 0.05],
    ]) {
      grow(side, 0.006, 0.02, reach, spread, 0);
    }
  }
  return set;
}

const cache = new Map<string, VeinSet>();

export function leafVeins(shape: LeafShape, venation: Venation, createRandom: (seed: number) => () => number): VeinSet {
  const key = `${shape}/${venation}`;
  const known = cache.get(key);
  if (known) return known;
  const random = createRandom(key.length * 7919 + key.charCodeAt(0) * 131 + key.charCodeAt(key.length - 2));
  const veins =
    venation === "palmada"
      ? palmate(shape, random)
      : venation === "paralela"
        ? parallel(shape, random)
        : venation === "bifurcada"
          ? forked(shape, random)
          : pinnate(shape, random, venation);
  cache.set(key, veins);
  return veins;
}
