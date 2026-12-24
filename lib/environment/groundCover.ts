import * as THREE from "three";

import { logDistance, trailDistance } from "@/lib/environment/landmarks";
import { createRandom, smoothstep } from "@/lib/environment/random";
import { bareEarth, isDry, liveFbm, pickSpot } from "@/lib/environment/scatter";
import { LAKE_CENTER, lakeDistance, terrainHeight, terrainNormal } from "@/lib/environment/terrain";
import type { PlantTransform } from "@/lib/tree/sprigs";

/** Pedras, arbustos, folhas caidas e cogumelos: onde ficam e que forma tem. */

const UP = new THREE.Vector3(0, 1, 0);

// ------------------------------------------------------------------- pedras

export type RockSpot = { matrix: THREE.Matrix4; mould: number };

export const ROCK_MOULDS = 4;

/** `count` pedras grandes, cada uma com o seu cascalho em volta, e a margem do lago */
export function scatterRocks(count: number, seed: number): { boulders: RockSpot[]; pebbles: RockSpot[] } {
  const random = createRandom(seed ^ 0x2545f491);
  const boulders: RockSpot[] = [];
  const pebbles: RockSpot[] = [];
  const tilt = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const normal = new THREE.Vector3();

  const place = (x: number, z: number, size: number, sink: number): RockSpot => {
    terrainNormal(x, z, normal);
    tilt.setFromUnitVectors(UP, normal);
    turn.setFromAxisAngle(UP, random() * Math.PI * 2);
    return {
      mould: Math.floor(random() * ROCK_MOULDS),
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(x, terrainHeight(x, z) + size * sink, z),
        tilt.multiply(turn),
        new THREE.Vector3(size, size * (0.8 + random() * 0.3), size),
      ),
    };
  };

  for (let i = 0; i < count; i += 1) {
    const shore = i % 3 === 2;
    let x: number;
    let z: number;
    if (shore) {
      const angle = random() * Math.PI * 2;
      const reach = 18 + random() * 6;
      x = LAKE_CENTER.x + Math.cos(angle) * reach;
      z = LAKE_CENTER.y + Math.sin(angle) * reach;
    } else {
      const spot = pickSpot(random, 2.3, 11, 0.8);
      if (!isDry(spot) || trailDistance(spot.x, spot.z) < 0.9 || logDistance(spot.x, spot.z) < 0.8) continue;
      ({ x, z } = spot);
    }
    const size = (shore ? 0.35 : 0.16) + Math.pow(random(), 1.8) * (shore ? 0.9 : 0.42);
    boulders.push(place(x, z, size, 0.12));

    // pedra grande nunca esta sozinha: lascas menores ficam perto dela
    const chips = 5 + Math.floor(random() * 6);
    for (let k = 0; k < chips; k += 1) {
      const angle = random() * Math.PI * 2;
      const distance = size * (0.95 + random() * 1.7);
      pebbles.push(
        place(x + Math.cos(angle) * distance, z + Math.sin(angle) * distance, size * (0.07 + random() * 0.2), 0.2),
      );
    }
  }
  return { boulders, pebbles };
}

// ----------------------------------------------------------------- arbustos

export type SprigNode = PlantTransform & { phase: number; variant: number; tone: number; exposure: number };

/** cada arbusto e uma moita de raminhos abrindo de um pe comum */
export function scatterShrubs(count: number, sprigsPerShrub: number, seed: number): SprigNode[] {
  const random = createRandom(seed ^ 0x51ed270b);
  const nodes: SprigNode[] = [];
  let planted = 0;

  for (let attempt = 0; planted < count && attempt < count * 8; attempt += 1) {
    const spot = pickSpot(random, 4.6, 12.5, 0.8);
    if (!isDry(spot) || bareEarth(spot.x, spot.z) > 0.25 || trailDistance(spot.x, spot.z) < 1.3 || logDistance(spot.x, spot.z) < 1.5) continue;
    planted += 1;
    const width = 0.42 + random() * 0.42;
    const height = width * (0.8 + random() * 0.45);
    const tone = random();

    for (let i = 0; i < sprigsPerShrub; i += 1) {
      const angle = i * 2.39996 + random() * 0.6;
      const rise = Math.pow((i + 0.5) / sprigsPerShrub, 0.8);
      const out = Math.sqrt(Math.max(0, 1 - rise * rise));
      // camadas: metade na casca, metade por dentro, para nao ficar oco
      const shell = i % 2 === 0 ? 0.74 + random() * 0.26 : 0.35 + random() * 0.35;
      const lobe = 1 + 0.2 * Math.sin(angle * 3 + tone * 9);
      const direction = new THREE.Vector3(Math.cos(angle) * out, 0.35 + rise * 1.05, Math.sin(angle) * out).normalize();
      nodes.push({
        position: new THREE.Vector3(
          spot.x + Math.cos(angle) * out * width * shell * lobe,
          spot.y + rise * height * shell,
          spot.z + Math.sin(angle) * out * width * shell * lobe,
        ),
        direction,
        normal: new THREE.Vector3(Math.cos(angle), 0.9, Math.sin(angle)).normalize(),
        scale: 0.5 + random() * 0.3,
        phase: random() * Math.PI * 2,
        variant: i,
        tone,
        exposure: shell * (0.45 + rise * 0.55),
      });
    }
  }
  return nodes;
}

// ------------------------------------------------------------ folhas caidas

export function scatterLitter(count: number, crownRadius: number, seed: number): SprigNode[] {
  const random = createRandom(seed ^ 0x9e3779b9);
  const nodes: SprigNode[] = [];
  const normal = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    const spot = pickSpot(random, 0.55, crownRadius * 1.25, 0.62);
    terrainNormal(spot.x, spot.z, normal);
    // folha seca nunca deita perfeitamente plana
    const lying = normal
      .clone()
      .add(new THREE.Vector3((random() - 0.5) * 0.6, 0, (random() - 0.5) * 0.6))
      .normalize();
    const angle = random() * Math.PI * 2;
    const direction = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    direction.addScaledVector(lying, -direction.dot(lying)).normalize();
    // sobre a terra nua fica no chao; no capim, apoiada nas laminas
    const lift = 0.012 + (1 - bareEarth(spot.x, spot.z)) * 0.05 * random();
    nodes.push({
      position: new THREE.Vector3(spot.x, spot.y + lift, spot.z),
      direction,
      normal: lying,
      scale: 0.26 + random() * 0.2,
      phase: random() * Math.PI * 2,
      variant: 0,
      tone: random(),
      exposure: 1,
    });
  }
  return nodes;
}

// ---------------------------------------------------------------- cogumelos

/** cogumelo torneado: pe, saia de lamelas e chapeu com pintas nos vertices */
export function createMushroomGeometry() {
  const profile: Array<[number, number, string]> = [
    [0.0, 0.0, "#D9CDB4"],
    [0.17, 0.0, "#CBBD9F"],
    [0.12, 0.12, "#E6DCC6"],
    [0.1, 0.42, "#EFE7D5"],
    [0.11, 0.6, "#E2D5BC"],
    [0.3, 0.62, "#B79C78"],
    [0.52, 0.6, "#8D5F3C"],
    [0.56, 0.66, "#8E3F20"],
    [0.5, 0.8, "#A94F28"],
    [0.36, 0.93, "#B95E31"],
    [0.18, 1.0, "#C26C3B"],
    [0.0, 1.02, "#C67645"],
  ];
  const geometry = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    18,
  );
  const colors: number[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < geometry.attributes.position.count; i += 1) {
    color.set(profile[i % profile.length][2]);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** nascem em grupos, na umidade do pe da arvore */
export function scatterMushrooms(count: number, seed: number) {
  const random = createRandom(seed ^ 0x7f4a7c15);
  const matrices: THREE.Matrix4[] = [];
  while (matrices.length < count) {
    const angle = random() * Math.PI * 2;
    const reach = 0.72 + random() * 0.9;
    const cx = Math.cos(angle) * reach;
    const cz = Math.sin(angle) * reach;
    const group = 3 + Math.floor(random() * 4);
    for (let i = 0; i < group && matrices.length < count; i += 1) {
      const x = cx + (random() - 0.5) * 0.22;
      const z = cz + (random() - 0.5) * 0.22;
      const size = 0.035 + random() * 0.06;
      const lean = new THREE.Quaternion().setFromEuler(
        new THREE.Euler((random() - 0.5) * 0.5, random() * 6.28, (random() - 0.5) * 0.5),
      );
      matrices.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, terrainHeight(x, z) - 0.004, z),
          lean,
          new THREE.Vector3(size, size * (1.1 + random() * 0.6), size),
        ),
      );
    }
  }
  return matrices;
}

// ----------------------------------------------------------------- floresta

export type ForestTree = { x: number; y: number; z: number; size: number; species: number; flip: number; tint: THREE.Color };

export function scatterForest(count: number, species: number, density: (x: number, z: number) => number, seed: number) {
  const random = createRandom(seed ^ 0x6a09e667);
  const trees: ForestTree[] = [];
  const conifers = species / 2;

  for (let attempt = 0; trees.length < count && attempt < count * 14; attempt += 1) {
    // mais arvores perto: longe, a cor do terreno ja conta a historia
    const r = 30 + 250 * Math.pow(random(), 1.35);
    const angle = random() * Math.PI * 2;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (random() > density(x, z) * 1.25) continue;
    const y = terrainHeight(x, z);
    if (y > 30 + random() * 16 || lakeDistance(x, z) < 1.3) continue;

    // conifera domina no alto; folhosa, no vale
    const pine = random() < 0.24 + smoothstep(2, 26, y) * 0.62 + (liveFbm(x * 0.03, z * 0.03) - 0.5) * 0.9;
    const shade = 0.72 + random() * 0.42;
    const warm = (random() - 0.45) * 0.2;
    trees.push({
      x,
      y: y - 0.25,
      z,
      size: (pine ? 1.05 : 0.95) * (0.72 + Math.pow(random(), 1.4) * 0.75),
      species: (pine ? conifers : 0) + Math.floor(random() * conifers),
      flip: random() < 0.5 ? -1 : 1,
      tint: new THREE.Color(shade * (1 + warm), shade, shade * (1 - warm * 0.7)),
    });
  }
  return trees;
}
