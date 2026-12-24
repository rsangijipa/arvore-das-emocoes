"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { createGrassTuft } from "@/lib/environment/meadowGeometry";
import { createPlantMaterial } from "@/lib/environment/plantMaterial";
import { scatterNearGrass } from "@/lib/garden/nearGrass";
import { walkerPose } from "@/lib/garden/walker";

type NearGrassProps = { count: number; blades: number; seed: number; breeze: number };

const RADIUS = 7;
/** metros andados antes de refazer o tapete */
const REFRESH = 1;

export function NearGrass({ count, blades, seed, breeze }: NearGrassProps) {
  const [plant] = useState(() => {
    const created = createPlantMaterial({ meadow: true, glow: "#C9EE74", roughness: 0.82 });
    created.uniforms.uFollow.value = 1;
    created.uniforms.uReach.value = RADIUS;
    return created;
  });
  const [planted] = useState(() => ({ x: Number.NaN, z: Number.NaN }));

  const mesh = useMemo(() => {
    const geometry = createGrassTuft(blades, 57);
    geometry.setAttribute("aPlant", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
    const tufts = new THREE.InstancedMesh(geometry, plant.material, Math.max(1, count));
    tufts.count = 0;
    tufts.receiveShadow = true;
    tufts.frustumCulled = false;
    tufts.raycast = () => null;
    return tufts;
  }, [blades, count, plant]);

  useEffect(() => {
    planted.x = Number.NaN;
    return () => {
      mesh.geometry.dispose();
      mesh.dispose();
    };
  }, [mesh, planted, seed]);

  useEffect(() => () => plant.material.dispose(), [plant]);

  useFrame(({ clock }) => {
    if (breeze > 0) plant.uniforms.uTime.value = clock.elapsedTime;
    plant.uniforms.uGust.value = 0.35 + breeze * 1.5;
    const { x, z } = walkerPose;
    if (!Number.isNaN(planted.x) && Math.hypot(x - planted.x, z - planted.z) < REFRESH) return;
    planted.x = x;
    planted.z = z;
    // um metro a mais que o alcance: a borda ja esta plantada quando a pessoa chega
    const field = scatterNearGrass(x, z, RADIUS + REFRESH, count, seed);
    const traits = mesh.geometry.getAttribute("aPlant") as THREE.InstancedBufferAttribute;
    field.matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    (traits.array as Float32Array).set(field.traits);
    mesh.count = field.matrices.length;
    mesh.instanceMatrix.needsUpdate = true;
    traits.needsUpdate = true;
  });

  return <primitive object={mesh} dispose={null} />;
}
