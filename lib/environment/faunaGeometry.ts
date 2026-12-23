import * as THREE from "three";

import { attachAtmosphere } from "@/lib/graphics/atmosphere";

/**
 * Passaros e borboletas em malha de verdade.
 *
 * +Z e a frente, +Y e para cima. `aWing` guarda a distancia ao corpo (com sinal):
 * o shader dobra a asa por ela, entao o bater custa um seno por vertice.
 */

type Sink = { positions: number[]; colors: number[]; wing: number[]; indices: number[] };

function addPoint(sink: Sink, x: number, y: number, z: number, wing: number, color: THREE.Color, shade = 1) {
  sink.positions.push(x, y, z);
  sink.wing.push(wing);
  sink.colors.push(color.r * shade, color.g * shade, color.b * shade);
  return sink.positions.length / 3 - 1;
}

function finish(sink: Sink) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(sink.positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(sink.colors, 3));
  geometry.setAttribute("aWing", new THREE.Float32BufferAttribute(sink.wing, 1));
  geometry.setIndex(sink.indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** andorinha: corpo em fuso, cauda bifurcada, asas longas e recuadas (envergadura 1) */
export function createBirdGeometry() {
  const sink: Sink = { positions: [], colors: [], wing: [], indices: [] };
  const back = new THREE.Color("#2A2F3B");
  const belly = new THREE.Color("#B9AE9C");
  const tone = new THREE.Color();

  const body: Array<[number, number]> = [
    [0.27, 0.002],
    [0.235, 0.022],
    [0.18, 0.038],
    [0.08, 0.05],
    [-0.04, 0.044],
    [-0.15, 0.024],
    [-0.23, 0.008],
  ];
  const sides = 8;
  body.forEach(([z, radius]) => {
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const y = Math.sin(angle) * radius * 0.86;
      tone.copy(back).lerp(belly, THREE.MathUtils.smoothstep(-Math.sin(angle), 0.1, 0.8));
      addPoint(sink, Math.cos(angle) * radius, y, z, 0, tone);
    }
  });
  for (let ring = 0; ring < body.length - 1; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      const a = ring * sides + side;
      const b = ring * sides + ((side + 1) % sides);
      sink.indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }

  for (const hand of [-1, 1]) {
    // asa: borda de ataque e borda de fuga em cinco estacoes
    const stations: Array<[number, number, number]> = [
      [0.03, 0.12, -0.05],
      [0.16, 0.145, -0.055],
      [0.28, 0.1, -0.07],
      [0.4, 0.01, -0.1],
      [0.5, -0.12, -0.135],
    ];
    let previous = -1;
    stations.forEach(([x, lead, trail], index) => {
      const shade = 1 - index * 0.07;
      const front = addPoint(sink, x * hand, 0.02, lead, x * hand * 2, back, shade * 1.25);
      addPoint(sink, x * hand, 0.014, trail, x * hand * 2, back, shade * 0.85);
      if (previous >= 0) sink.indices.push(previous, previous + 1, front, previous + 1, front + 1, front);
      previous = front;
    });
    // cauda bifurcada
    const root = addPoint(sink, 0, 0.004, -0.19, 0, back);
    const inner = addPoint(sink, 0.018 * hand, 0.004, -0.29, 0, back, 0.9);
    const outer = addPoint(sink, 0.075 * hand, 0.006, -0.39, 0, back, 0.8);
    const edge = addPoint(sink, 0.026 * hand, 0.006, -0.2, 0, back);
    sink.indices.push(root, inner, edge, inner, outer, edge);
  }
  return finish(sink);
}

/** borboleta: quatro asas com nervura escura e corpo fino (envergadura 1) */
export function createButterflyGeometry() {
  const sink: Sink = { positions: [], colors: [], wing: [], indices: [] };
  const light = new THREE.Color("#FFFFFF");
  const dark = new THREE.Color("#1E140C");
  const tone = new THREE.Color();

  const lobes: Array<{ angle: number; reach: number; width: number }> = [
    { angle: 0.52, reach: 0.52, width: 0.42 },
    { angle: -0.62, reach: 0.4, width: 0.5 },
  ];
  for (const hand of [-1, 1]) {
    for (const lobe of lobes) {
      const root = addPoint(sink, 0.012 * hand, 0, lobe.angle > 0 ? 0.03 : -0.03, 0.02 * hand, dark);
      const steps = 11;
      const rings: number[][] = [[], [], []];
      for (let step = 0; step <= steps; step += 1) {
        const t = step / steps;
        const angle = lobe.angle + (t - 0.5) * 2 * lobe.width;
        const reach = lobe.reach * Math.pow(Math.sin(Math.PI * (t * 0.86 + 0.07)), 0.55);
        [0.55, 0.86, 1].forEach((radius, ring) => {
          const x = Math.cos(angle) * reach * radius;
          const z = Math.sin(angle) * reach * radius;
          tone.copy(light).lerp(dark, ring === 2 ? 0.92 : ring === 1 ? 0.12 : 0.04);
          rings[ring].push(addPoint(sink, x * hand, 0, z, x * hand * 2, tone));
        });
      }
      for (let step = 0; step < steps; step += 1) {
        sink.indices.push(root, rings[0][step], rings[0][step + 1]);
        for (let ring = 0; ring < 2; ring += 1) {
          const [a, b, c, d] = [rings[ring][step], rings[ring][step + 1], rings[ring + 1][step], rings[ring + 1][step + 1]];
          sink.indices.push(a, c, b, b, c, d);
        }
      }
    }
  }
  const nose = addPoint(sink, 0, 0.01, 0.16, 0, dark);
  const tail = addPoint(sink, 0, -0.005, -0.2, 0, dark);
  const sidesRing = [0, 1, 2, 3].map((side) => {
    const angle = (side / 4) * Math.PI * 2;
    return addPoint(sink, Math.cos(angle) * 0.018, Math.sin(angle) * 0.018, 0, 0, dark);
  });
  sidesRing.forEach((point, side) => {
    const next = sidesRing[(side + 1) % 4];
    sink.indices.push(nose, point, next, tail, next, point);
  });
  return finish(sink);
}

export type FlapUniforms = { uTime: { value: number } };

/** `glide` = parte do tempo em que a ave plana de asas abertas */
export function createFlapMaterial(options: { speed: number; amplitude: number; lift: number; glide: number }) {
  const uniforms: FlapUniforms = { uTime: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aWing;\nattribute float aBeat;\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float beat = uTime * ${options.speed.toFixed(2)} * (0.88 + fract(aBeat * 0.37) * 0.24) + aBeat;
        float effort = mix(1.0, smoothstep(-0.25, 0.35, sin(uTime * 0.42 + aBeat * 2.3)), ${options.glide.toFixed(2)});
        float span = abs(aWing);
        // a ponta atrasa em relacao a raiz da asa
        float bend = (sin(beat - span * 0.9) * ${options.amplitude.toFixed(2)} * effort + ${options.lift.toFixed(2)}) * smoothstep(0.02, 0.14, span);
        float arm = length(vec2(transformed.x, 0.0));
        transformed.x = sign(aWing + 1e-5) * cos(bend) * arm * step(0.001, span) + transformed.x * (1.0 - step(0.001, span));
        transformed.y += sin(bend) * arm * step(0.001, span);`,
      );
  };
  material.customProgramCacheKey = () => `flap-${options.speed}-${options.amplitude}-${options.lift}-${options.glide}`;
  return { material, uniforms };
}
