import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";

/**
 * Marcenaria: tabuas e toras com veio de verdade.
 *
 * Cada peca leva no atributo `aWood` a posicao AO LONGO do veio, ATRAVES dele e a
 * semente da peca, em metros. O shader desenha as fibras com isso, entao a
 * tabua do pier e a tora da cabana tem veio na mesma escala, sem textura esticada.
 */

export type WoodTone = { color: THREE.ColorRepresentation; spread?: number };

type Buffers = { position: number[]; normal: number[]; color: number[]; wood: number[]; index: number[] };

const UP = new THREE.Vector3(0, 1, 0);

export class Carpentry {
  private readonly out: Buffers = { position: [], normal: [], color: [], wood: [], index: [] };
  private readonly random: () => number;

  constructor(seed: number) {
    this.random = createRandom(seed);
  }

  private tint({ color, spread = 0.22 }: WoodTone) {
    const shade = 1 + (this.random() - 0.5) * 2 * spread;
    return new THREE.Color(color).multiplyScalar(shade);
  }

  private push(point: THREE.Vector3, normal: THREE.Vector3, color: THREE.Color, along: number, across: number, seed: number) {
    this.out.position.push(point.x, point.y, point.z);
    this.out.normal.push(normal.x, normal.y, normal.z);
    this.out.color.push(color.r, color.g, color.b);
    this.out.wood.push(along, across, seed);
    return this.out.position.length / 3 - 1;
  }

  /** tabua ou viga de `from` a `to`; `width` na horizontal, `thickness` na direcao de `up` */
  beam(from: THREE.Vector3, to: THREE.Vector3, width: number, thickness: number, tone: WoodTone, up = UP) {
    const axis = new THREE.Vector3().subVectors(to, from);
    const length = axis.length();
    axis.normalize();
    const side = new THREE.Vector3().crossVectors(axis, up);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const top = new THREE.Vector3().crossVectors(side, axis).normalize();
    const color = this.tint(tone);
    const seed = this.random() * 100;
    const middle = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);

    const faces: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, number, number, number, boolean]> = [
      [top, axis, side, thickness, length, width, false],
      [top.clone().negate(), axis, side, thickness, length, width, false],
      [side, axis, top, width, length, thickness, false],
      [side.clone().negate(), axis, top, width, length, thickness, false],
      [axis, side, top, length, width, thickness, true],
      [axis.clone().negate(), side, top, length, width, thickness, true],
    ];
    const point = new THREE.Vector3();
    for (const [normal, u, v, depth, spanU, spanV, end] of faces) {
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => {
        point
          .copy(middle)
          .addScaledVector(normal, depth / 2)
          .addScaledVector(u, (a * spanU) / 2)
          .addScaledVector(v, (b * spanV) / 2);
        // o topo da tabua mostra os aneis, sempre mais escuro que a face
        const shade = end ? color.clone().multiplyScalar(0.62) : color;
        return this.push(point, normal, shade, end ? b * 0.05 : (a * spanU) / 2, (end ? a * spanU : b * spanV) / 2, seed);
      });
      const outward = new THREE.Vector3().crossVectors(u, v).dot(normal) > 0;
      const [p, q, r, s] = corners;
      this.out.index.push(...(outward ? [p, q, r, p, r, s] : [p, r, q, p, s, r]));
    }
    return this;
  }

  /** tora redonda, com os dois topos serrados */
  log(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, tone: WoodTone, sides = 10) {
    const axis = new THREE.Vector3().subVectors(to, from);
    const length = axis.length();
    axis.normalize();
    const side = new THREE.Vector3().crossVectors(axis, Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
    const other = new THREE.Vector3().crossVectors(axis, side);
    const color = this.tint(tone);
    const cut = color.clone().lerp(new THREE.Color("#A98B62"), 0.55);
    const seed = this.random() * 100;
    const normal = new THREE.Vector3();
    const point = new THREE.Vector3();

    const first = this.out.position.length / 3;
    for (let i = 0; i <= sides; i += 1) {
      const angle = (i / sides) * Math.PI * 2;
      normal.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
      this.push(point.copy(from).addScaledVector(normal, r0), normal, color, 0, angle * r0, seed);
      this.push(point.copy(to).addScaledVector(normal, r1), normal, color, length, angle * r0, seed);
    }
    for (let i = 0; i < sides; i += 1) {
      const a = first + i * 2;
      this.out.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    for (const [center, radius, sign] of [
      [from, r0, -1],
      [to, r1, 1],
    ] as Array<[THREE.Vector3, number, number]>) {
      normal.copy(axis).multiplyScalar(sign);
      const hub = this.push(center, normal, cut, 0, 0, seed);
      const ring = Array.from({ length: sides }, (_, i) => {
        const angle = (i / sides) * Math.PI * 2;
        point
          .copy(center)
          .addScaledVector(side, Math.cos(angle) * radius)
          .addScaledVector(other, Math.sin(angle) * radius);
        return this.push(point, normal, cut, 0, radius, seed);
      });
      for (let i = 0; i < sides; i += 1) {
        const next = ring[(i + 1) % sides];
        this.out.index.push(...(sign > 0 ? [hub, ring[i], next] : [hub, next, ring[i]]));
      }
    }
    return this;
  }

  /** superficie livre (casco, telhado): grade de pontos com veio ao longo de `i` */
  sheet(rows: THREE.Vector3[][], tone: (row: number, column: number) => THREE.Color, flip = false) {
    const first = this.out.position.length / 3;
    const columns = rows[0].length;
    const seed = this.random() * 100;
    const normal = new THREE.Vector3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    rows.forEach((row, i) =>
      row.forEach((point, j) => {
        a.subVectors(rows[Math.min(rows.length - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]);
        b.subVectors(row[Math.min(columns - 1, j + 1)], row[Math.max(0, j - 1)]);
        normal.crossVectors(a, b).normalize();
        if (flip) normal.negate();
        this.push(point, normal, tone(i, j), i * 0.12, j * 0.09, seed);
      }),
    );
    for (let i = 0; i < rows.length - 1; i += 1) {
      for (let j = 0; j < columns - 1; j += 1) {
        const p = first + i * columns + j;
        const q = p + columns;
        this.out.index.push(...(flip ? [p, p + 1, q, p + 1, q + 1, q] : [p, q, p + 1, p + 1, q, q + 1]));
      }
    }
    return this;
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.out.position, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.out.normal, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.out.color, 3));
    geometry.setAttribute("aWood", new THREE.Float32BufferAttribute(this.out.wood, 3));
    geometry.setIndex(this.out.index);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** madeira ao tempo: veio, rachas, face de cima prateada pelo sol e pe umido */
export function createWoodMaterial({ wetLine = -999 }: { wetLine?: number } = {}) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0,
  });

  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aWood;\nvarying vec3 vWood;\nvarying vec3 vWoodUp;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWood = aWood;\nvWoodUp = normalize(mat3(modelMatrix) * objectNormal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWood;
        varying vec3 vWoodUp;
        ${LIVE_NOISE_GLSL}
        float woodHeight = 0.0;
        float woodWet = 0.0;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 grainUv = vec2(vWood.x * 2.2 + vWood.z * 7.0, vWood.y * 74.0 + vWood.z * 3.0);
        float warp = liveNoise(vec2(vWood.x * 1.4 + vWood.z, vWood.y * 9.0)) * 5.0;
        float fiber = liveNoise(grainUv + vec2(0.0, warp)) * 0.62 + liveNoise(grainUv * vec2(2.6, 2.3) + 9.0) * 0.38;
        float split = smoothstep(0.80, 0.92, liveNoise(vec2(vWood.x * 0.9 + vWood.z * 5.0, vWood.y * 30.0 + warp)));
        // longe, a fibra e menor que o pixel: vira so o tom medio
        float near = smoothstep(26.0, 7.0, length(vViewPosition));
        woodHeight = (fiber * 0.7 - split * 0.9) * near;
        diffuseColor.rgb *= mix(1.0, 0.66 + fiber * 0.62, near) * (1.0 - split * 0.55 * near);
        float bleached = smoothstep(0.35, 0.95, vWoodUp.y);
        float luma = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(luma) * vec3(1.32, 1.28, 1.2), bleached * 0.42);
        // linha d'agua: madeira encharcada escurece e ganha limo
        woodWet = smoothstep(${(wetLine + 0.34).toFixed(3)}, ${(wetLine + 0.05).toFixed(3)}, vAtmosphereWorld.y + liveNoise(vWood.yx * 14.0) * 0.12);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.34, 0.42, 0.26), woodWet);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(roughness, 0.38, woodWet);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec3 woodDx = dFdx(-vViewPosition);
        vec3 woodDy = dFdy(-vViewPosition);
        vec3 woodR1 = cross(woodDy, normal);
        vec3 woodR2 = cross(normal, woodDx);
        float woodDet = dot(woodDx, woodR1);
        vec3 woodSlope = sign(woodDet) * (dFdx(woodHeight) * woodR1 + dFdy(woodHeight) * woodR2) * 0.0035;
        normal = normalize(abs(woodDet) * normal - woodSlope);`,
      );
  };
  material.customProgramCacheKey = () => `wood-v1-${wetLine}`;
  return material;
}
