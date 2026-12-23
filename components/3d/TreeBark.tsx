"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";

import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import { buildBarkGeometry } from "@/lib/tree/barkGeometry";
import type { BranchSegment } from "@/lib/tree/generateTree";
import { createBarkDepthMaterial, createBarkMaterial } from "@/lib/tree/treeBarkMaterial";
import { BRANCH_SWAY_GAIN } from "@/lib/tree/windSway";

type TreeBarkProps = {
  surfaces: SurfaceTextures;
  branches: BranchSegment[];
  roots: BranchSegment[];
  detail: number;
  /** passos do raio que desce pela casca (0 = so normal map) */
  reliefSteps: number;
  windStrength: number;
  reduceMotion: boolean;
};

/**
 * Tronco, galhos e sapopemas em UMA unica malha mesclada, animada no vertex
 * shader com a mesma funcao analitica de vento que empurra as folhas.
 */
export function TreeBark({ surfaces, branches, roots, detail, reliefSteps, windStrength, reduceMotion }: TreeBarkProps) {
  const geometry = useMemo(
    () => buildBarkGeometry([...branches, ...roots], { detail }),
    [branches, detail, roots],
  );
  const [uniforms] = useState(() => ({ uTime: { value: 0 }, uSway: { value: 0 } }));
  const material = useMemo(() => createBarkMaterial(surfaces, uniforms, { reliefSteps }), [reliefSteps, surfaces, uniforms]);
  const depthMaterial = useMemo(() => createBarkDepthMaterial(uniforms), [uniforms]);

  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => depthMaterial.dispose(), [depthMaterial]);

  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uSway.value = reduceMotion ? 0 : windStrength * BRANCH_SWAY_GAIN;
  });

  if (!geometry) return null;

  return (
    <mesh
      geometry={geometry}
      material={material}
      customDepthMaterial={depthMaterial}
      castShadow
      receiveShadow
      raycast={() => null}
    />
  );
}
