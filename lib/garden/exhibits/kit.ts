import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createRandom } from "@/lib/environment/random";

/**
 * Pecas basicas dos itens do jardim. Tudo vai para uma so geometria com cor por
 * vertice: cada item custa uma chamada de desenho, com um material comum.
 */

type V3 = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0);

export class Sink {
  private parts: THREE.BufferGeometry[] = [];
  readonly random: () => number;

  constructor(
    seed: number,
    readonly high: boolean,
  ) {
    this.random = createRandom(seed);
  }

  /** quantidade cheia de perto, um terco de longe */
  n(count: number) {
    return this.high ? count : Math.max(1, Math.ceil(count / 3));
  }

  private push(source: THREE.BufferGeometry, color: string, matrix?: THREE.Matrix4) {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    if (matrix) geometry.applyMatrix4(matrix);
    geometry.deleteAttribute("uv");
    const count = geometry.getAttribute("position").count;
    const tone = new THREE.Color(color).offsetHSL(0, 0, (this.random() - 0.5) * 0.05);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) colors.set([tone.r, tone.g, tone.b], i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, ry = 0, rz = 0, rx = 0) {
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")).setPosition(x, y, z);
    this.push(new THREE.BoxGeometry(w, h, d), color, matrix);
  }

  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: string) {
    const seg = this.high ? 14 : 6;
    this.push(new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)).scale(rx, ry, rz).translate(x, y, z), color);
  }

  /** cilindro afilado entre dois pontos */
  rod(from: V3, to: V3, r0: number, r1: number, color: string) {
    const a = new THREE.Vector3(...from);
    const axis = new THREE.Vector3(...to).sub(a);
    const length = axis.length();
    const geometry = new THREE.CylinderGeometry(r1, r0, length, this.high ? 10 : 4).translate(0, length / 2, 0);
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, axis.normalize());
    this.push(geometry, color, new THREE.Matrix4().compose(a, turn, new THREE.Vector3(1, 1, 1)));
  }

  /** folha ou petala: losango curvo que sai de (x,y,z) */
  blade(x: number, y: number, z: number, turn: number, tilt: number, length: number, width: number, color: string, curl = -0.2) {
    const steps = this.high ? 6 : 2;
    const geometry = new THREE.PlaneGeometry(1, 1, 2, steps);
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i += 1) {
      const t = position.getY(i) + 0.5;
      const side = position.getX(i) * 2;
      const half = (width / 2) * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07));
      position.setXYZ(i, side * half, curl * length * t * t + Math.abs(side) * half * 0.3, length * t);
    }
    geometry.computeVertexNormals();
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-tilt, turn, 0, "YXZ")).setPosition(x, y, z);
    this.push(geometry, color, matrix);
  }

  /** pedra: bola amassada */
  rock(x: number, y: number, z: number, r: number, color: string, flat = 0.65) {
    const source = new THREE.IcosahedronGeometry(r, this.high ? 4 : 1);
    source.deleteAttribute("uv");
    source.deleteAttribute("normal");
    // vertices unidos: a pedra sai lisa, sem facetas
    const geometry = mergeVertices(source);
    source.dispose();
    const position = geometry.getAttribute("position");
    const phase = this.random() * 9;
    for (let i = 0; i < position.count; i += 1) {
      const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
      const bump = 1 + 0.16 * Math.sin((px / r) * 3.1 + phase) * Math.sin((pz / r) * 2.7 + phase) + 0.08 * Math.sin((py / r) * 7 + phase);
      position.setXYZ(i, px * bump, py * bump * flat, pz * bump);
    }
    geometry.computeVertexNormals();
    this.push(geometry.translate(x, y, z), color);
  }

  /** peca torneada: pares [raio, altura] */
  lathe(profile: [number, number][], x: number, y: number, z: number, color: string) {
    const points = profile.map(([r, h]) => new THREE.Vector2(r, h));
    this.push(new THREE.LatheGeometry(points, this.high ? 24 : 8).translate(x, y, z), color);
  }

  build() {
    const merged = mergeGeometries(this.parts)!;
    for (const part of this.parts) part.dispose();
    this.parts = [];
    return merged;
  }
}

export type Build = (s: Sink) => void;

export function buildGeometry(build: Build, seed: number, high: boolean) {
  const sink = new Sink(seed, high);
  build(sink);
  return sink.build();
}

export type Motion = "sway" | "spin" | "bob" | "flow" | "fall" | "rise" | "pulse";

export type ExhibitDef = {
  id: string;
  name: string;
  /** lugar desejado; o posicionamento procura o ponto livre mais perto */
  at: [number, number];
  radius: number;
  /** altura em metros, para a camera da lupa */
  height: number;
  build: Build;
  /** parte que se mexe quando a pessoa liga a animacao na lupa */
  move?: { kind: Motion; label: string; build: Build; /** so aparece quando ligado */ onlyOn?: boolean };
  /** distancia em que deixa de ser desenhado */
  far?: number;
};

/** angulo aureo: espalha sem formar fileiras */
export const GOLD = 2.39996;

/** pedestal de bancada da estufa; devolve a altura do tampo */
export function pedestal(s: Sink) {
  s.box(0, 0.4, 0, 0.46, 0.06, 0.62, "#8d6438");
  for (const x of [-0.18, 0.18]) for (const z of [-0.26, 0.26]) s.box(x, 0.19, z, 0.05, 0.38, 0.05, "#4e3520");
  return 0.43;
}
