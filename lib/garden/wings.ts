import * as THREE from "three";

import { fbm2 } from "@/lib/environment/random";

/**
 * Asas das seis especies da Estufa das Borboletas. A forma sai do alfa da
 * textura: uma asa anterior e uma posterior, do lado direito (u cresce para a
 * ponta); o outro lado e o espelho.
 */

export type WingKind = "monarch" | "morpho" | "heliconius" | "caligo" | "dryas" | "papilio";

export const WINGS: Record<WingKind, { name: string; span: number; base: string; edge: string; mark: string }> = {
  monarch: { name: "Monarca", span: 0.11, base: "#E8781C", edge: "#160E0A", mark: "#FFFDF4" },
  morpho: { name: "Morpho azul", span: 0.14, base: "#1E8CF0", edge: "#08121F", mark: "#BEE6FF" },
  heliconius: { name: "Heliconius", span: 0.085, base: "#171114", edge: "#0C0809", mark: "#E2312E" },
  caligo: { name: "Borboleta-coruja", span: 0.15, base: "#6A5446", edge: "#2A1E18", mark: "#E8B23A" },
  dryas: { name: "Júlia", span: 0.095, base: "#F59A18", edge: "#3A1C06", mark: "#FFD36B" },
  papilio: { name: "Rabo-de-andorinha", span: 0.125, base: "#F2D53C", edge: "#141008", mark: "#3E6FD8" },
};

/** contorno em (u ao longo da envergadura, v para a frente) */
const FORE: [number, number][] = [[0, 0.5], [0.3, 0.86], [0.75, 0.99], [0.99, 0.9], [0.92, 0.66], [0.68, 0.44], [0.3, 0.36], [0, 0.42]];
const HIND: [number, number][] = [[0, 0.5], [0.34, 0.56], [0.68, 0.46], [0.78, 0.26], [0.62, 0.07], [0.34, 0.03], [0.1, 0.2], [0, 0.42]];

function inside(outline: [number, number][], u: number, v: number) {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function rim(outline: [number, number][], u: number, v: number) {
  let best = 1;
  // a raiz (ultimo lado) nao tem moldura
  for (let i = 1; i < outline.length; i += 1) {
    const [x0, y0] = outline[i - 1];
    const dx = outline[i][0] - x0;
    const dy = outline[i][1] - y0;
    const t = Math.min(1, Math.max(0, ((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(u - x0 - dx * t, v - y0 - dy * t));
  }
  return best;
}

export function createWingTexture(kind: WingKind, size = 256) {
  const { base, edge, mark } = WINGS[kind];
  const [ground, dark, light] = [base, edge, mark].map((hex) => new THREE.Color(hex).convertLinearToSRGB());
  const data = new Uint8Array(size * size * 4);
  const color = new THREE.Color();
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const fore = inside(FORE, u, v);
      if (!fore && !inside(HIND, u, v)) continue;
      const border = rim(fore ? FORE : HIND, u, v);
      const angle = Math.atan2(v - 0.46, u);
      const vein = Math.abs(Math.sin(angle * 11 + Math.sin(u * 7) * 0.6)) < 0.11 + 0.05 * (1 - u);
      color.copy(ground).multiplyScalar(0.82 + fbm2(u * 40, v * 40, 3, 7) * 0.4);
      if (kind === "heliconius" && fore && u > 0.42 && u < 0.7) color.copy(light);
      if (kind === "heliconius" && !fore && Math.abs(v - 0.3 - u * 0.12) < 0.035) color.copy(dark).set(0.95, 0.92, 0.82);
      if (kind === "caligo" && !fore) {
        const eye = Math.hypot(u - 0.45, v - 0.24);
        if (eye < 0.13) color.copy(eye < 0.075 ? dark : light);
        if (Math.hypot(u - 0.47, v - 0.27) < 0.022) color.set(1, 1, 1);
      }
      if (kind === "morpho") color.multiplyScalar(0.7 + 0.6 * Math.sin(u * 2.6));
      if (kind === "papilio" && fore && Math.sin(u * 19 - v * 7) > 0.72) color.copy(dark);
      if (kind === "papilio" && !fore && border > 0.05 && border < 0.1) color.copy(light);
      if (vein && (kind === "monarch" || kind === "papilio" || kind === "dryas")) color.copy(dark);
      if (border < 0.045) {
        color.copy(dark);
        // fileira de pintas claras na moldura
        if (border > 0.012 && border < 0.032 && Math.sin(u * 74 + v * 61) > 0.72) color.copy(light);
      }
      data.set([Math.min(255, color.r * 255), Math.min(255, color.g * 255), Math.min(255, color.b * 255), 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
