"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";
import { ATMOSPHERE } from "@/lib/graphics/atmosphere";
import { GLOW_BLENDING } from "@/lib/graphics/glow";
import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";

/**
 * Feixes de sol que furam a copa.
 *
 * Cada feixe e uma fita que gira em torno do proprio eixo (a direcao do sol) para
 * ficar de frente para a camera. O brilho segue a fase de espalhamento: quase
 * nada com o sol nas costas, forte olhando na direcao dele. A intensidade respira
 * em ciclos de mais de dez segundos, longe de qualquer piscar.
 */

const VERTEX = /* glsl */ `
attribute vec3 aFrom;
/** largura, comprimento, fase */
attribute vec3 aBeam;
uniform vec3 uSunDir;
uniform vec3 uCrown;
varying vec2 vBeam;
varying float vPhase;
varying float vStrength;

void main() {
  vec3 axis = -uSunDir;
  vec3 from = uCrown + aFrom;
  vec3 along = from + axis * (position.y + 0.5) * aBeam.y;
  vec3 side = normalize(cross(axis, normalize(cameraPosition - along)));
  // abre um pouco ao descer: o furo na copa nao e um ponto
  vec3 world = along + side * position.x * aBeam.x * mix(0.65, 1.35, position.y + 0.5);
  vBeam = vec2(position.x * 2.0, position.y + 0.5);
  vPhase = aBeam.z;
  vec3 toward = normalize(along - cameraPosition);
  float g = 0.5;
  float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * dot(toward, uSunDir), 1.5) * 0.42;
  // sol baixo de frente: o feixe aponta para o olho, encurta e pareceria um cometa
  float across = length(cross(toward, axis));
  vStrength = min(phase, 1.1) * smoothstep(0.34, 0.72, across);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uSunColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vBeam;
varying float vPhase;
varying float vStrength;
${LIVE_NOISE_GLSL}

void main() {
  float across = exp(-vBeam.x * vBeam.x * 5.0) * (1.0 - smoothstep(0.75, 1.0, abs(vBeam.x)));
  float along = smoothstep(0.0, 0.16, vBeam.y) * (1.0 - smoothstep(0.45, 1.0, vBeam.y));
  // galhos entre o sol e o ar cortam o feixe em fios
  float strands = 0.55 + 0.9 * liveNoise(vec2(vBeam.x * 5.0 + vPhase * 9.0, uTime * 0.05 + vPhase * 3.0));
  float breath = 0.7 + 0.3 * sin(uTime * 0.5 + vPhase * 6.28);
  float a = across * along * strands * breath * vStrength * uOpacity;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uSunColor * a * 0.025, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

type SunShaftsProps = {
  count: number;
  crownCenter: THREE.Vector3;
  crownRadius: number;
  seed: number;
  dimmed: boolean;
};

export function SunShafts({ count, crownCenter, crownRadius, seed, dimmed }: SunShaftsProps) {
  const presence = useRef(0);
  const mesh = useMemo(() => {
    const random = createRandom(seed ^ 0x4cf5ad43);
    const from: number[] = [];
    const beam: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random()) * crownRadius * 0.95;
      from.push(Math.cos(angle) * reach, (random() - 0.35) * crownRadius * 0.7, Math.sin(angle) * reach);
      beam.push(0.45 + random() * 1.05, 5.5 + random() * 4.5, random());
    }
    const geometry = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1, 1, 4);
    geometry.setIndex(quad.index);
    geometry.setAttribute("position", quad.attributes.position);
    geometry.setAttribute("aFrom", new THREE.InstancedBufferAttribute(new Float32Array(from), 3));
    geometry.setAttribute("aBeam", new THREE.InstancedBufferAttribute(new Float32Array(beam), 3));
    geometry.instanceCount = count;
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uSunDir: ATMOSPHERE.uniforms.uSunDir,
        uSunColor: ATMOSPHERE.uniforms.uSunColor,
        uCrown: { value: crownCenter },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      ...GLOW_BLENDING,
    });
    const built = new THREE.Mesh(geometry, material);
    built.frustumCulled = false;
    built.renderOrder = 4;
    built.raycast = () => null;
    return built;
  }, [count, crownCenter, crownRadius, seed]);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
    [mesh],
  );

  useFrame(({ clock }, delta) => {
    presence.current += ((dimmed ? 0.25 : 1) - presence.current) * Math.min(1, delta * 1.6);
    const { uniforms } = mesh.material;
    uniforms.uTime.value = clock.elapsedTime;
    // ao luar sobra so um vestigio
    uniforms.uOpacity.value = presence.current * (1 - ATMOSPHERE.night * 0.6);
  });

  return <primitive object={mesh} dispose={null} />;
}
