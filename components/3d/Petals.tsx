"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";
import { terrainHeight } from "@/lib/environment/terrain";
import { BEDS, type GardenSpecies } from "@/lib/garden/beds";
import { WALKER } from "@/lib/garden/walker";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { WIND_GUST_GLSL } from "@/lib/tree/windSway";

const TONES: Partial<Record<GardenSpecies, string[]>> = {
  rose: ["#C81E42", "#E0607A"],
  hibiscus: ["#E8362B", "#B81E18"],
  orchid: ["#C46ABD", "#F4EEF6"],
  cosmos: ["#F2701D", "#F59A23"],
};

/** suculenta nao solta petala */
const FLOWERING = BEDS.filter((bed) => TONES[bed.species]);

/** petalas soltas que sobem dos canteiros, vao com o vento e voltam a nascer */
export function Petals({ count, seed }: { count: number; seed: number }) {
  const [state] = useState(() => {
    const uniforms = { uTime: { value: 0 }, uWalker: WALKER.uWalker };
    const material = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      attachAtmosphere(shader);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          attribute vec3 aPetal;
          uniform float uTime;
          uniform vec3 uWalker;
          ${WIND_GUST_GLSL}`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec3 petalRoot = instanceMatrix[3].xyz;
          // vida de cada petala, em 0..1: cada uma num ponto diferente do ciclo
          float life = fract(uTime * (0.045 + aPetal.y * 0.04) + aPetal.x);
          float spin = uTime * (1.4 + aPetal.z * 2.0) + aPetal.x * 6.28;
          mat2 roll = mat2(cos(spin), sin(spin), -sin(spin), cos(spin));
          transformed.xy = roll * transformed.xy;
          transformed.yz = roll * transformed.yz;
          // nasce e some pequena
          transformed *= smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.85, 1.0, life));
          vec2 windDir = normalize(vec2(-1.0, 0.34));
          vec3 drift = vec3(windDir.x, 0.0, windDir.y) * life * (1.2 + 2.6 * windGust(petalRoot.xz, uTime));
          drift.y = sin(life * 3.14159) * (0.5 + aPetal.z * 0.9) - life * 0.55;
          drift.x += sin(uTime * 1.7 + aPetal.x * 40.0) * 0.18;
          drift.z += cos(uTime * 1.3 + aPetal.z * 40.0) * 0.18;
          // um sopro para longe de quem passa
          if (uWalker.z > 0.0) {
            vec2 away = petalRoot.xz + drift.xz - uWalker.xy;
            float press = 1.0 - smoothstep(0.0, uWalker.z * 2.0, length(away));
            drift.xz += normalize(away + vec2(0.0001)) * press * 0.6;
            drift.y += press * 0.35;
          }
          transformed += inverse(mat3(instanceMatrix)) * drift;`,
        );
    };
    material.customProgramCacheKey = () => "petals-v1";
    return { material, uniforms };
  });

  const mesh = useMemo(() => {
    const geometry = new THREE.CircleGeometry(0.022, 6).scale(1, 0.7, 1);
    const traits = new Float32Array(count * 3);
    const petals = new THREE.InstancedMesh(geometry, state.material, count);
    const random = createRandom(seed ^ 0x6c8e9cf5);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const bed = FLOWERING[i % FLOWERING.length];
      const angle = random() * Math.PI * 2;
      const radius = bed.radius * Math.sqrt(random());
      const x = bed.x + Math.cos(angle) * radius;
      const z = bed.z + Math.sin(angle) * radius;
      petals.setMatrixAt(i, matrix.makeTranslation(x, terrainHeight(x, z) + 0.45 + random() * 0.3, z));
      petals.setColorAt(i, color.set(TONES[bed.species]![random() < 0.5 ? 0 : 1]));
      traits.set([random(), random(), random()], i * 3);
    }
    geometry.setAttribute("aPetal", new THREE.InstancedBufferAttribute(traits, 3));
    petals.frustumCulled = false;
    petals.raycast = () => null;
    return petals;
  }, [count, seed, state]);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.dispose();
    },
    [mesh],
  );
  useEffect(() => () => state.material.dispose(), [state]);

  useFrame(({ clock }) => {
    state.uniforms.uTime.value = clock.elapsedTime;
  });

  return <primitive object={mesh} dispose={null} />;
}
