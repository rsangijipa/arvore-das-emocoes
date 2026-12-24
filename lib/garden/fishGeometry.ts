import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Peixes portados de `lago-3d-interativo.html`: corpo por secoes, pele com
 * escamas e manchas, nadadeiras em membrana com raios.
 */

export type FishKind = "kohaku" | "yamabuki" | "angel" | "glowing";

type Profile = {
  size: [number, number, number];
  colors: [string, string, string];
  fin: string;
  tail: [number, number];
  style: "koi" | "angel";
  /** escala para o tamanho no jardim */
  scale: number;
};

export const FISH: Record<FishKind, Profile> = {
  kohaku: { size: [0.29, 0.3, 0.92], colors: ["#ece6d8", "#fff9e9", "#cf3a18"], fin: "#f9cdb0", tail: [0.62, 0.31], style: "koi", scale: 0.34 },
  yamabuki: { size: [0.26, 0.28, 0.83], colors: ["#c59133", "#fff3b1", "#efbd43"], fin: "#e9b44e", tail: [0.56, 0.31], style: "koi", scale: 0.32 },
  angel: { size: [0.115, 0.4, 0.6], colors: ["#949fac", "#f1ead5", "#272d31"], fin: "#a8b5bd", tail: [0.42, 0.24], style: "angel", scale: 0.28 },
  glowing: { size: [0.28, 0.3, 0.9], colors: ["#93e6d5", "#fff4c3", "#ffb963"], fin: "#a8ffdd", tail: [0.65, 0.34], style: "koi", scale: 0.38 },
};

/** secoes da cauda (t = 0) ao focinho (t = 1) */
function surface(t: number, around: number, profile: Profile) {
  const broad = profile.style === "angel";
  const tailTaper = THREE.MathUtils.smoothstep(t, 0, 0.38);
  const head = Math.pow(Math.max(0, Math.cos((Math.PI * 0.5 * Math.max(0, t - 0.76)) / 0.24)), 0.54);
  const taper = (0.14 + 0.86 * Math.pow(tailTaper, broad ? 0.65 : 0.92)) * head;
  const skull = Math.exp(-Math.pow((t - 0.77) / 0.29, 2));
  const waist = Math.max(0.001, taper * (0.4 + 0.4 * skull + (broad ? 0.65 : 0.32) * Math.sin(Math.PI * t)));
  const height = waist * (1 + (broad ? 0.35 : 0.12) * Math.sin(Math.PI * t));
  return [Math.sin(around) * waist * profile.size[0], Math.cos(around) * height * profile.size[1], (t * 2 - 1) * profile.size[2]];
}

export function createFishBody(kind: FishKind, rings = 36, sides = 24) {
  const profile = FISH[kind];
  const positions: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= rings; i += 1) {
    for (let j = 0; j <= sides; j += 1) {
      positions.push(...surface(i / rings, (j / sides) * Math.PI * 2, profile));
      uv.push(i / rings, j / sides);
      if (i < rings && j < sides) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function createFishSkin(kind: FishKind) {
  const { colors, style } = FISH[kind];
  const width = 256;
  const height = 128;
  const data = new Uint8Array(width * height * 4);
  const [back, belly, accent] = colors.map((value) => new THREE.Color(value).convertLinearToSRGB());
  const color = new THREE.Color();
  for (let y = 0; y < height; y += 1) {
    const around = (y / height) * Math.PI * 2;
    const top = Math.cos(around);
    const flank = Math.sin(around);
    for (let x = 0; x < width; x += 1) {
      const t = x / width;
      color.copy(back).lerp(belly, 0.5 - 0.45 * top);
      let marking = 0.42 + 0.26 * top;
      if (kind === "kohaku") {
        const wobble = 0.075 * Math.sin(t * 62 + around * 4) + 0.045 * Math.sin(t * 105 - around * 7);
        const islands = Math.max(
          1 - Math.pow((t - 0.78) / 0.125, 2) - Math.pow((flank + 0.24) / 0.8, 2),
          1 - Math.pow((t - 0.5) / 0.105, 2) - Math.pow((flank - 0.44) / 0.91, 2),
          1 - Math.pow((t - 0.25) / 0.087, 2) - Math.pow((flank + 0.38) / 0.79, 2),
        );
        marking = THREE.MathUtils.smoothstep(islands + wobble + Math.min(0, top) * 2.8, -0.03, 0.11);
      } else if (style === "angel") {
        const stripe = Math.cos(t * 30 + top * 0.64 + Math.sin(t * 10) * 0.28);
        marking = THREE.MathUtils.smoothstep(stripe, 0.48, 0.81) * THREE.MathUtils.smoothstep(t, 0.1, 0.21);
      }
      const rows = y / 2.9;
      const cells = x / 5.5 + Math.floor(rows) * 0.5;
      const edge = Math.abs((cells % 1) - 0.5);
      const scale = Math.exp(-Math.pow(((rows % 1) - 0.18 - edge * edge * 1.8) * 8, 2));
      const grain = THREE.MathUtils.smoothstep(t, 0.08, 0.23) * (1 - THREE.MathUtils.smoothstep(t, 0.73, 0.87));
      color.lerp(accent, marking).multiplyScalar(0.91 + grain * (scale * 0.2 + 0.055 * Math.sin(cells * 6.28)));
      const i = (y * width + x) * 4;
      data[i] = Math.min(255, color.r * 255);
      data[i + 1] = Math.min(255, color.g * 255);
      data[i + 2] = Math.min(255, color.b * 255);
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** membrana curva entre a raiz e o contorno, com os raios em tom alternado */
function fin(anchor: number[], outline: number[][], billow: number, color: THREE.Color, rays = 9) {
  const curve = new THREE.CatmullRomCurve3(outline.map((p) => new THREE.Vector3(...p)));
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const across = rays * 4;
  const along = 8;
  const point = new THREE.Vector3();
  const root = new THREE.Vector3(...anchor);
  for (let i = 0; i <= across; i += 1) {
    const u = i / across;
    const edge = curve.getPoint(u);
    for (let j = 0; j <= along; j += 1) {
      const t = 0.005 + (0.995 * j) / along;
      const ridge = 0.5 + 0.5 * Math.cos(u * rays * Math.PI * 2);
      point.copy(root).lerp(edge, t);
      point.x += billow * Math.sin(t * Math.PI * 0.86) * (Math.sin(u * 10) + ridge * 0.27) * Math.sin(u * Math.PI);
      positions.push(point.x, point.y, point.z);
      const shade = 0.57 + 0.29 * ridge + 0.39 * Math.sin(t * 2.65);
      colors.push(color.r * shade, color.g * shade, color.b * shade);
      if (i < across && j < along) {
        const a = i * (along + 1) + j;
        const b = a + along + 1;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** cauda (com a raiz na origem, para abanar) e as demais nadadeiras */
export function createFishFins(kind: FishKind) {
  const profile = FISH[kind];
  const [length, height] = profile.tail;
  const color = new THREE.Color(profile.fin);
  const [, y, z] = profile.size;
  const angel = profile.style === "angel";
  const tail = fin([0, 0, 0], [[0, 0.065, 0], [0, height * 0.6, -length * 0.64], [0, height, -length], [0, 0, -length * 0.63], [0, -height * 0.92, -length * 0.91], [0, -0.065, 0]], 0.062, color, 10);
  const top = angel ? 0.85 : y * 1.32;
  const parts = [
    fin([0, y * 0.79, z * 0.12], [[0, y * 0.88, z * 0.4], [0, top, z * 0.13], [0, top * 0.88, -z * 0.24], [0, y * 0.58, -z * 0.64]], 0.041, color),
    fin([0, -y * 0.7, -z * 0.12], [[0, -y * 0.77, z * 0.18], [0, angel ? -0.75 : -top * 0.9, -z * 0.2], [0, angel ? -0.87 : -top * 0.98, -z * 0.72], [0, -y * 0.33, -z * 0.8]], 0.045, color),
    ...[1, -1].map((side) =>
      fin([0, 0, 0], [[0, 0, 0], [side * y * 0.79, 0.008, -z * 0.12], [side * y * 1.18, -0.035, -z * 0.36], [side * y * 0.56, -0.075, -z * 0.46], [0, -0.012, -z * 0.12]], side * 0.025, color, 7)
        .translate(side * profile.size[0] * 0.55, -y * 0.2, z * 0.4),
    ),
  ];
  const body = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return { tail, body };
}
