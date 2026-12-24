import * as THREE from "three";

import { ATMOSPHERE, ATMOSPHERE_GLSL } from "@/lib/graphics/atmosphere";
import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";

/**
 * Vapor: bruma do lago, fumaca da chamine e borrifo da cachoeira.
 *
 * Todos sao a mesma coisa, um tufo de ruido macio sempre de frente para a
 * camera, com nascimento, deriva e morte calculados na GPU.
 */

export type Puff = {
  origin: THREE.Vector3;
  /** deslocamento do nascimento a morte, em metros */
  drift: THREE.Vector3;
  size: number;
  /** quanto o tufo cresce ate sumir */
  growth: number;
  /** largura / altura */
  stretch: number;
  /** segundos de vida */
  life: number;
  opacity: number;
};

const VERTEX = /* glsl */ `
attribute vec3 aOrigin;
attribute vec3 aDrift;
/** tamanho, crescimento, alongamento, vida */
attribute vec4 aShape;
/** opacidade, fase */
attribute vec2 aLife;
uniform float uTime;
varying vec2 vPuff;
varying vec3 vWorld;
varying float vAlpha;
varying float vPhase;

void main() {
  float age = fract(uTime / aShape.w + aLife.y);
  float size = aShape.x * mix(1.0, aShape.y, age);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 center = aOrigin + aDrift * age;
  vWorld = center + right * position.x * size * aShape.z + vec3(0.0, 1.0, 0.0) * position.y * size;
  vPuff = position.xy * 2.0;
  // nasce e morre transparente: nunca ha um estalo
  vAlpha = aLife.x * smoothstep(0.0, 0.22, age) * (1.0 - smoothstep(0.55, 1.0, age));
  vPhase = aLife.y * 37.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uTint;
varying vec2 vPuff;
varying vec3 vWorld;
varying float vAlpha;
varying float vPhase;
${LIVE_NOISE_GLSL}
${ATMOSPHERE_GLSL}

void main() {
  float r = length(vPuff);
  vec2 q = vPuff * vec2(1.5, 1.2) + vPhase;
  float body = liveFbm(q + vec2(uTime * 0.035, -uTime * 0.02)) * 0.65 + liveFbm(q * 2.3 - uTime * 0.03) * 0.35;
  float alpha = smoothstep(1.0, 0.15, r + (body - 0.5) * 0.9) * vAlpha * uOpacity;
  if (alpha < 0.004) discard;

  // vapor so devolve luz: o ceu de todo lado e o sol quando esta por tras
  vec3 toward = normalize(vWorld - cameraPosition);
  float forward = pow(max(dot(toward, uSunDir), 0.0), 4.0);
  vec3 color = (uSkyMid * 0.45 + uSkyHorizon * 0.6 + uSunColor * (0.045 + 0.16 * forward)) * uTint * (0.8 + body * 0.35);
  gl_FragColor = vec4(applyAtmosphere(color, vWorld, cameraPosition), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createVapor(puffs: Puff[], tint: THREE.ColorRepresentation) {
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geometry.setIndex(quad.index);
  geometry.setAttribute("position", quad.attributes.position);
  geometry.instanceCount = puffs.length;

  const fill = (size: number, write: (puff: Puff, index: number) => number[]) =>
    new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap(write)), size);
  geometry.setAttribute("aOrigin", fill(3, ({ origin }) => origin.toArray()));
  geometry.setAttribute("aDrift", fill(3, ({ drift }) => drift.toArray()));
  geometry.setAttribute("aShape", fill(4, ({ size, growth, stretch, life }) => [size, growth, stretch, life]));
  // fases em razao aurea: sempre ha tufos em todas as idades
  geometry.setAttribute("aLife", fill(2, ({ opacity }, index) => [opacity, (index * 0.61803) % 1]));

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      ...ATMOSPHERE.uniforms,
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uTint: { value: new THREE.Color(tint) },
    },
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.raycast = () => null;
  return {
    mesh,
    uniforms: material.uniforms,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
