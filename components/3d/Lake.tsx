"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { useGpuResource } from "@/hooks/useGpuResource";
import { createLakeMaterial } from "@/lib/environment/lakeMaterial";
import { buildLakeGeometry, WATER_LEVEL } from "@/lib/environment/terrain";
import { WaterReflection } from "@/lib/environment/waterReflection";
import { useFocus } from "@/lib/garden/focus";
import { specimenById } from "@/lib/garden/specimens";
import { createTouches } from "@/lib/garden/touches";
import type { QualityConfig } from "@/types/performance";

type LakeProps = { water: QualityConfig["water"]; animate: boolean };

/** Lago: espelha a paisagem de verdade, em resolucao e cadencia do perfil. */
export function Lake({ water, animate }: LakeProps) {
  const geometry = useMemo(() => buildLakeGeometry(96), []);
  const [touches] = useState(createTouches);
  const material = useMemo(() => createLakeMaterial(touches.slots), [touches]);
  const { width, interval } = water;
  const reflection = useGpuResource(useCallback(() => new WaterReflection(width, WATER_LEVEL), [width]));
  const frameRef = useRef(0);
  const rippleRef = useRef(useFocus.getState().pulses.ripple);
  const view = useMemo(() => ({ frustum: new THREE.Frustum(), matrix: new THREE.Matrix4() }), []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ gl, scene, camera, clock }) => {
    if (animate) material.uniforms.uTime.value = clock.elapsedTime;
    // o botao "Tocar a agua" da lupa faz o mesmo que um clique no lago
    const { ripple } = useFocus.getState().pulses;
    if (ripple !== rippleRef.current) {
      rippleRef.current = ripple;
      const spot = specimenById(useFocus.getState().focus) ?? specimenById("vitorias")!;
      touches.add(spot.x, spot.z, material.uniforms.uTime.value);
    }
    if (!reflection || !geometry.boundingSphere) return;

    // de costas para o lago nao ha o que refletir
    view.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    view.frustum.setFromProjectionMatrix(view.matrix);
    if (!view.frustum.intersectsSphere(geometry.boundingSphere)) return;

    // os primeiros quadros sempre desenham: ceu e floresta ainda estao chegando
    frameRef.current += 1;
    if (frameRef.current > 12 && frameRef.current % interval !== 0) return;
    reflection.render(gl, scene, camera as THREE.PerspectiveCamera);
    material.uniforms.uMirror.value = reflection.target.texture;
    material.uniforms.uMirrorMatrix.value.copy(reflection.matrix);
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      onClick={(event) => {
        // arrastar para olhar ou girar nao e toque
        if (animate && event.delta < 6) touches.add(event.point.x, event.point.z, material.uniforms.uTime.value);
      }}
    />
  );
}
