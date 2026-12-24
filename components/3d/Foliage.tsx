"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { ATMOSPHERE } from "@/lib/graphics/atmosphere";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import type { LeafNode } from "@/lib/tree/generateTree";
import { sprigTone } from "@/lib/tree/foliageTone";
import { createLeafMaterial } from "@/lib/tree/leafMaterial";
import { composePlantMatrix, createSprigVariants, SPRIG_VARIANTS, withPlantAttributes } from "@/lib/tree/sprigs";
import { BRANCH_SWAY_GAIN } from "@/lib/tree/windSway";
import type { QualityConfig } from "@/types/performance";

type FoliageProps = {
  surfaces: SurfaceTextures;
  leaves: LeafNode[];
  crownCenter: THREE.Vector3;
  crownRadius: number;
  sprig: QualityConfig["sprig"];
  windStrength: number;
  reduceMotion: boolean;
};

/** Copa: milhares de raminhos instanciados, com sombra propria e vento na GPU. */
export function Foliage({ surfaces, leaves, crownCenter, crownRadius, sprig, windStrength, reduceMotion }: FoliageProps) {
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
      serrated: sprig.serrated,
    }),
  );

  // com menos raminhos cada um cresce, para a copa cobrir os galhos do mesmo jeito
  const bulk = THREE.MathUtils.clamp(Math.sqrt(6400 / Math.max(1, leaves.length)), 1, 1.45);

  useEffect(() => {
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();

    groups.forEach((group, variant) => {
      const mesh = meshRefs.current[variant];
      if (!mesh) return;
      group.forEach((leaf, index) => {
        mesh.setMatrixAt(index, composePlantMatrix(leaf, bulk, matrix));
        mesh.setColorAt(index, sprigTone(leaf, color));
      });
      mesh.count = group.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  }, [bulk, groups]);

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
    uniforms.uCrownRadius.value = crownRadius;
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
