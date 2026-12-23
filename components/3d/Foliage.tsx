"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { ATMOSPHERE } from "@/lib/graphics/atmosphere";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import type { LeafNode } from "@/lib/tree/generateTree";
import { createLeafMaterial } from "@/lib/tree/leafMaterial";
import { composePlantMatrix, createSprigVariants, SPRIG_VARIANTS, withPlantAttributes } from "@/lib/tree/sprigs";
import { BRANCH_SWAY_GAIN } from "@/lib/tree/windSway";
import type { QualityConfig } from "@/types/performance";

type FoliageProps = {
  surfaces: SurfaceTextures;
  leaves: LeafNode[];
  crownCenter: THREE.Vector3;
  sprig: QualityConfig["sprig"];
  windStrength: number;
  reduceMotion: boolean;
};

/** do interior sombreado a borda ensolarada da copa */
const TONES = ["#38562A", "#446830", "#517A35", "#618C3A", "#739E42", "#88AE4C"].map(
  (tone) => new THREE.Color(tone),
);
const TURNING = new THREE.Color("#B9963F");

function sprigTone(leaf: LeafNode, target: THREE.Color) {
  const seed = (salt: number) => (leaf.phase * salt) % 1;
  const tone = THREE.MathUtils.clamp(leaf.exposure * 0.8 + 0.08 + (seed(7.13) - 0.5) * 0.4, 0, 1);
  const scaled = tone * (TONES.length - 1);
  const lower = Math.floor(scaled);
  target.copy(TONES[lower]).lerp(TONES[Math.min(TONES.length - 1, lower + 1)], scaled - lower);
  // um ou outro raminho amarela na borda ensolarada
  if (leaf.exposure > 0.7 && seed(3.7) < 0.05) target.lerp(TURNING, 0.35 + seed(5.1) * 0.3);
  return target.offsetHSL((seed(12.9) - 0.5) * 0.035, (seed(5.3) - 0.5) * 0.1, (seed(8.7) - 0.5) * 0.045);
}

/** Copa: milhares de raminhos instanciados, com sombra propria e vento na GPU. */
export function Foliage({ surfaces, leaves, crownCenter, sprig, windStrength, reduceMotion }: FoliageProps) {
  const meshRefs = useRef<Array<THREE.InstancedMesh | null>>([]);

  const groups = useMemo(() => {
    const buckets: LeafNode[][] = Array.from({ length: SPRIG_VARIANTS }, () => []);
    for (const leaf of leaves) buckets[leaf.variant % SPRIG_VARIANTS].push(leaf);
    return buckets;
  }, [leaves]);

  const geometries = useMemo(() => {
    const moulds = createSprigVariants(sprig);
    const built = groups.map((group, index) =>
      withPlantAttributes(moulds[index], group.length, (i) => ({
        phase: group[i].phase,
        stiffness: 0.6 + group[i].exposure * 0.8,
      })),
    );
    moulds.forEach((mould) => mould.dispose());
    return built;
  }, [groups, sprig]);

  /** uniforms sao escritos a cada frame; estado (e nao memo) deixa isso explicito */
  const [leafMaterial] = useState(() =>
    createLeafMaterial({
      color: "#ffffff",
      subsurfaceColor: "#D4EE6A",
      subsurfaceIntensity: 1.55,
      roughness: 0.56,
      windStrength,
      sprig: true,
      leafColor: surfaces.leafColor,
      leafNormal: surfaces.leafNormal,
    }),
  );

  useEffect(() => {
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();

    groups.forEach((group, variant) => {
      const mesh = meshRefs.current[variant];
      if (!mesh) return;
      group.forEach((leaf, index) => {
        mesh.setMatrixAt(index, composePlantMatrix(leaf, 1, matrix));
        mesh.setColorAt(index, sprigTone(leaf, color));
      });
      mesh.count = group.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  }, [groups]);

  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  useEffect(
    () => () => {
      leafMaterial.material.dispose();
      leafMaterial.depthMaterial.dispose();
    },
    [leafMaterial],
  );

  useFrame(({ clock }) => {
    const { uniforms } = leafMaterial;
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uWind.value = reduceMotion ? windStrength * 0.35 : windStrength;
    uniforms.uSway.value = reduceMotion ? 0 : windStrength * BRANCH_SWAY_GAIN;
    uniforms.uCrownCenter.value.copy(crownCenter);
    uniforms.uCrownBlend.value = 0.42;
    // de noite a folha quase nao transmite: o luar e fraco demais para isso
    uniforms.uSubIntensity.value = 1.55 - ATMOSPHERE.night * 0.7;
  });

  return (
    <group>
      {groups.map((group, variant) => (
        <instancedMesh
          key={`sprig-${variant}`}
          ref={(mesh) => {
            meshRefs.current[variant] = mesh;
          }}
          args={[geometries[variant], leafMaterial.material, Math.max(1, group.length)]}
          customDepthMaterial={leafMaterial.depthMaterial}
          castShadow
          receiveShadow
          frustumCulled={false}
          // so as folhas com mensagem respondem ao ponteiro
          raycast={() => null}
        />
      ))}
    </group>
  );
}
