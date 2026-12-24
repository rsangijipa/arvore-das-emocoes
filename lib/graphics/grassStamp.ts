import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";

/**
 * Relvado visto de cima, CARIMBADO lamina por lamina num mapa de altura.
 *
 * Procurar milhares de fios por pixel custaria segundos numa GPU integrada.
 * Aqui cada lamina e um triangulo estreito e o teste de profundidade decide quem
 * fica por cima: sai mais denso, mais nitido e praticamente de graca.
 *
 * Saida: r = altura, g = tom da lamina, b = 1 onde ha lamina.
 */

const VERTEX = /* glsl */ `
attribute vec4 aBlade;
attribute vec4 aShape;
varying vec2 vBlade;
varying float vTint;
varying float vLift;
void main() {
  float t = position.y;
  vec2 dir = vec2(cos(aBlade.z), sin(aBlade.z));
  vec2 side = vec2(-dir.y, dir.x);
  vec2 p = aBlade.xy
    + dir * t * aBlade.w
    + side * (position.x * aShape.x * (1.0 - t * 0.92) + aShape.y * t * t);
  vBlade = vec2(position.x, t);
  vTint = aShape.w;
  vLift = aShape.z + t * 0.16;
  gl_Position = vec4(p * 2.0 - 1.0, 1.0 - vLift * 2.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vBlade;
varying float vTint;
varying float vLift;
void main() {
  // lamina em V: vinco no meio, bordas mais altas
  float across = abs(vBlade.x);
  float height = vLift * (0.86 + 0.14 * smoothstep(0.0, 0.7, across));
  gl_FragColor = vec4(height, vTint, 1.0, 1.0);
}
`;

const SEGMENTS = 4;

export function createGrassStamp(count: number, seed: number) {
  const random = createRandom(seed);
  const blades: number[] = [];
  const shapes: number[] = [];

  for (let i = 0; i < count; i += 1) {
    const x = random();
    const y = random();
    const angle = random() * Math.PI * 2;
    const length = 0.022 + random() * 0.034;
    const shape = [0.0013 + random() * 0.0014, (random() - 0.5) * 0.03, 0.16 + random() * 0.66, random()];

    // quem cruza a borda reaparece do outro lado: a textura repete sem emenda
    for (let ox = -1; ox <= 1; ox += 1) {
      for (let oy = -1; oy <= 1; oy += 1) {
        const bx = x + ox;
        const by = y + oy;
        if (bx < -0.09 || bx > 1.09 || by < -0.09 || by > 1.09) continue;
        blades.push(bx, by, angle, length);
        shapes.push(...shape);
      }
    }
  }

  const strip: number[] = [];
  const indices: number[] = [];
  for (let step = 0; step <= SEGMENTS; step += 1) {
    strip.push(-1, step / SEGMENTS, 0, 1, step / SEGMENTS, 0);
    if (step < SEGMENTS) {
      const a = step * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3));
  geometry.setIndex(indices);
  geometry.setAttribute("aBlade", new THREE.InstancedBufferAttribute(new Float32Array(blades), 4));
  geometry.setAttribute("aShape", new THREE.InstancedBufferAttribute(new Float32Array(shapes), 4));
  geometry.instanceCount = blades.length / 4;

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
