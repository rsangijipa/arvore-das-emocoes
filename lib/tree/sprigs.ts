import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";
import { createLeafGeometry } from "@/lib/tree/leafGeometry";

/**
 * Raminho: a unidade real de uma copa.
 *
 * Arvore nenhuma tem folhas soltas espetadas no galho. Aqui cada instancia e um
 * raminho com varias folhas pequenas, alternadas, que abrem na base e fecham na
 * ponta. Com a mesma quantidade de instancias a copa ganha de 5 a 7 vezes mais
 * folhas, e a escala da arvore passa a ler como a de uma arvore adulta.
 *
 * Mesmo contrato da folha avulsa: pivo na base, eixo em +Y, face em +Z.
 */

export type SprigOptions = {
  leaves: number;
  segmentsU: number;
  segmentsV: number;
  seed: number;
  /** comprimento do cabinho */
  length: number;
  leafLength: number;
};

export const SPRIG_VARIANTS = 3;

type Sink = {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  flutter: number[];
  indices: number[];
};

const UP = new THREE.Vector3(0, 1, 0);

function stemPoint(t: number, length: number, bend: number, droop: number, target: THREE.Vector3) {
  return target.set(bend * t * t, t * length, -droop * t * t);
}

function appendLeaf(
  sink: Sink,
  blade: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  shade: number,
  warmth: number,
  phase: number,
) {
  const offset = sink.positions.length / 3;
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
  const { position, normal, uv } = blade.attributes;
  const point = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i).applyMatrix4(matrix);
    sink.positions.push(point.x, point.y, point.z);
    point.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
    sink.normals.push(point.x, point.y, point.z);
    sink.uvs.push(uv.getX(i), uv.getY(i));
    sink.colors.push(shade * (1 + warmth), shade, shade * (1 - warmth * 0.8));
    sink.flutter.push(uv.getY(i), phase);
  }

  const index = blade.getIndex() as THREE.BufferAttribute;
  for (let i = 0; i < index.count; i += 1) sink.indices.push(offset + index.getX(i));
}

function appendStem(sink: Sink, length: number, bend: number, droop: number) {
  const sides = 3;
  const steps = 3;
  const offset = sink.positions.length / 3;
  const point = new THREE.Vector3();

  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    stemPoint(t, length, bend, droop, point);
    const radius = 0.0052 * (1 - t * 0.72);
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const nx = Math.cos(angle);
      const nz = Math.sin(angle);
      sink.positions.push(point.x + nx * radius, point.y, point.z + nz * radius);
      sink.normals.push(nx, 0, nz);
      // cai sobre a nervura central da textura: tom claro e opaco
      sink.uvs.push(0.5, 0.05);
      sink.colors.push(0.62, 0.46, 0.36);
      sink.flutter.push(0, 0);
    }
  }
  for (let step = 0; step < steps; step += 1) {
    for (let side = 0; side < sides; side += 1) {
      const a = offset + step * sides + side;
      const b = offset + step * sides + ((side + 1) % sides);
      sink.indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
}

export function createSprigGeometry(options: SprigOptions): THREE.BufferGeometry {
  const { leaves, segmentsU, segmentsV, seed, length, leafLength } = options;
  const random = createRandom(seed);
  const sink: Sink = { positions: [], normals: [], uvs: [], colors: [], flutter: [], indices: [] };
  const bend = (random() - 0.5) * 0.09;
  const droop = 0.03 + random() * 0.05;

  appendStem(sink, length, bend, droop);

  // tres moldes de lamina bastam: a escala e a torcao fazem o resto
  const blades = [0, 1, 2].map((index) =>
    createLeafGeometry({
      length: 1,
      width: 0.5 + index * 0.05,
      segmentsU,
      segmentsV,
      cup: 0.07 + index * 0.02,
      midrib: 0.05,
      twist: 0.25 + index * 0.2,
      droop: -(0.10 + index * 0.06),
      waves: 0.03,
    }),
  );

  const anchor = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const face = new THREE.Vector3();
  const side = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  for (let i = 0; i < leaves; i += 1) {
    const terminal = i === leaves - 1;
    const t = terminal ? 1 : 0.16 + (i / Math.max(1, leaves - 1)) * 0.82;
    stemPoint(t, length, bend, droop, anchor);

    // filotaxia alterna (olmo, faia): duas fileiras num plano, com desvio
    const hand = i % 2 === 0 ? 1 : -1;
    const open = terminal ? (random() - 0.5) * 0.3 : 1.12 - t * 0.5 + (random() - 0.5) * 0.3;
    direction
      .set(Math.sin(open) * hand, Math.cos(open), -0.10 - random() * 0.22)
      .normalize();
    face.set((random() - 0.5) * 0.7 + hand * 0.18, 0.15 + (random() - 0.5) * 0.4, 1);
    face.addScaledVector(direction, -face.dot(direction)).normalize();
    side.crossVectors(direction, face).normalize();

    // folhas do meio sao as maiores
    const size = leafLength * (0.74 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1))) * (0.88 + random() * 0.26);
    basis.makeBasis(side, direction, face).scale(new THREE.Vector3(size, size, size)).setPosition(anchor);
    appendLeaf(sink, blades[i % 3], basis, 0.86 + random() * 0.26, (random() - 0.35) * 0.16, random() * Math.PI * 2);
  }

  blades.forEach((blade) => blade.dispose());

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(sink.positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(sink.normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(sink.uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(sink.colors, 3));
  geometry.setAttribute("aFlutter", new THREE.Float32BufferAttribute(sink.flutter, 2));
  geometry.setIndex(sink.indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function createSprigVariants(shape: { leaves: number; segmentsU: number; segmentsV: number }) {
  return Array.from({ length: SPRIG_VARIANTS }, (_, index) =>
    createSprigGeometry({
      ...shape,
      leaves: shape.leaves + (index === 1 ? 1 : 0),
      seed: 911 + index * 137,
      length: 0.25 + index * 0.035,
      leafLength: 0.152 - index * 0.008,
    }),
  );
}

export type PlantTransform = {
  position: THREE.Vector3;
  /** eixo de crescimento (+Y do molde) */
  direction: THREE.Vector3;
  /** para onde a face olha (+Z do molde) */
  normal: THREE.Vector3;
  scale: number;
};

const scratchY = new THREE.Vector3();
const scratchZ = new THREE.Vector3();
const scratchX = new THREE.Vector3();

/** monta a matriz que alinha +Y com a direcao de crescimento e +Z com a face */
export function composePlantMatrix(node: PlantTransform, scale: number, target: THREE.Matrix4) {
  scratchY.copy(node.direction).normalize();
  scratchZ.copy(node.normal).addScaledVector(scratchY, -node.normal.dot(scratchY));
  if (scratchZ.lengthSq() < 1e-8) {
    scratchZ.crossVectors(scratchY, Math.abs(scratchY.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP);
  }
  scratchZ.normalize();
  scratchX.crossVectors(scratchY, scratchZ).normalize();
  const size = node.scale * scale;
  return target
    .makeBasis(scratchX, scratchY, scratchZ)
    .scale(scratchX.set(size, size, size))
    .setPosition(node.position);
}

/** cada InstancedMesh precisa da propria copia: os atributos por instancia sao dele */
export function withPlantAttributes(
  source: THREE.BufferGeometry,
  count: number,
  read: (index: number) => { phase: number; stiffness: number },
) {
  const geometry = source.clone();
  const phases = new Float32Array(Math.max(1, count));
  const stiffness = new Float32Array(Math.max(1, count));
  for (let i = 0; i < count; i += 1) {
    const node = read(i);
    phases[i] = node.phase;
    stiffness[i] = node.stiffness;
  }
  geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
  geometry.setAttribute("aStiffness", new THREE.InstancedBufferAttribute(stiffness, 1));
  return geometry;
}
