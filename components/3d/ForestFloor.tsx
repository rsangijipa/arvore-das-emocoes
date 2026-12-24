"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { Meshes } from "@/components/3d/scene/Meshes";
import { Carpentry, createWoodMaterial } from "@/lib/environment/carpentry";
import {
  createFern,
  createShelfFungus,
  createTwig,
  fallenLogSegment,
  scatterFerns,
  scatterFungi,
  scatterTwigs,
} from "@/lib/environment/forestFloor";
import { instances, plantInstances } from "@/lib/environment/instances";
import { createPlantMaterial } from "@/lib/environment/plantMaterial";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import { buildBarkGeometry } from "@/lib/tree/barkGeometry";
import { createBarkMaterial } from "@/lib/tree/treeBarkMaterial";
import type { QualityConfig } from "@/types/performance";

type ForestFloorProps = {
  surfaces: SurfaceTextures;
  quality: QualityConfig;
  seed: number;
  /** 0 = parado, 1 = brisa normal */
  breeze: number;
};

/** topo serrado do tronco caido: cerne claro com aneis, um dedo para dentro da casca */
function createLogEnds(segment: ReturnType<typeof fallenLogSegment>) {
  const kit = new Carpentry(66);
  const tone = { color: "#8C6A44", spread: 0.08 };
  const tangent = new THREE.Vector3();
  for (const [t, radius, sign] of [
    [0, segment.radiusBottom, -1],
    [1, segment.radiusTop, 1],
  ]) {
    const end = segment.curve.getPointAt(t);
    segment.curve.getTangentAt(t, tangent).multiplyScalar(sign);
    kit.log(end.clone().addScaledVector(tangent, -0.08), end.clone().addScaledVector(tangent, 0.012), radius * 0.93, radius * 0.9, tone, 18);
  }
  return kit.build();
}

/** Sub-bosque ao pe da arvore: samambaias, tronco caido com orelhas-de-pau, gravetos. */
export function ForestFloor({ surfaces, quality, seed, breeze }: ForestFloorProps) {
  const [materials] = useState(() => {
    const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
    matte.onBeforeCompile = attachAtmosphere;
    return {
      fern: createPlantMaterial({ meadow: false, glow: "#9CCB48", roughness: 0.94 }),
      matte,
      cut: createWoodMaterial(),
      bark: createBarkMaterial(
        surfaces,
        { uTime: { value: 0 }, uSway: { value: 0 } },
        { reliefSteps: Math.min(12, quality.barkRelief), grounded: false },
      ),
    };
  });

  const meshes = useMemo(() => {
    const log = fallenLogSegment();
    const ferns = scatterFerns(quality.ferns, seed);
    const trunk = [
      { geometry: buildBarkGeometry([log], { detail: quality.detail }), material: materials.bark },
      { geometry: createLogEnds(log), material: materials.cut },
    ].flatMap(({ geometry, material }) => {
      if (!geometry) return [];
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.raycast = () => null;
      return [mesh];
    });
    return [
      ...trunk,
      plantInstances(createFern(3), materials.fern.material, ferns, { castShadow: true }),
      instances(createShelfFungus(), materials.matte, scatterFungi(log), { castShadow: true }),
      instances(createTwig(), materials.matte, scatterTwigs(Math.round(14 + quality.detail * 26), seed)),
    ];
  }, [materials, quality.detail, quality.ferns, seed]);

  useEffect(
    () => () => {
      materials.fern.material.dispose();
      materials.matte.dispose();
      materials.cut.dispose();
      materials.bark.dispose();
    },
    [materials],
  );

  useFrame(({ clock }) => {
    const { uniforms } = materials.fern;
    if (breeze > 0) uniforms.uTime.value = clock.elapsedTime;
    uniforms.uGust.value = 0.3 + breeze * 1.2;
    uniforms.uReach.value = 40;
  });

  return <Meshes meshes={meshes} />;
}
