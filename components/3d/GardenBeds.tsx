"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { plantInstances } from "@/lib/environment/instances";
import { createPlantMaterial } from "@/lib/environment/plantMaterial";
import { BEDS, scatterBed, type Bed } from "@/lib/garden/beds";
import { createGardenFlower } from "@/lib/garden/flowerGeometry";
import { useFocus } from "@/lib/garden/focus";
import { detailLevel } from "@/lib/garden/specimens";

type GardenBedsProps = {
  /** plantas por canteiro */
  count: number;
  seed: number;
  /** 0 = parado, 1 = brisa normal */
  breeze: number;
};

/** moldes diferentes por especie, para o canteiro nao repetir a mesma planta */
const MOULDS = 3;

function buildBed(bed: Bed, count: number, seed: number, material: THREE.Material, detail: "low" | "high") {
  const all = scatterBed(bed, count, seed);
  const group = new THREE.Group();
  for (let mould = 0; mould < MOULDS; mould += 1) {
    group.add(
      plantInstances(
        createGardenFlower(bed.species, 11 + mould * 29, detail),
        material,
        {
          matrices: all.matrices.filter((_, i) => i % MOULDS === mould),
          traits: all.traits.filter((_, i) => Math.floor(i / 3) % MOULDS === mould),
        },
        { castShadow: detail === "high" },
      ),
    );
  }
  return group;
}

export function GardenBeds({ count, seed, breeze }: GardenBedsProps) {
  const [plant] = useState(() => createPlantMaterial({ meadow: false, glow: "#FFF2D8", roughness: 0.55 }));

  const beds = useMemo(
    () =>
      BEDS.map((bed) => {
        const group = new THREE.Group();
        const low = buildBed(bed, count, seed, plant.material, "low");
        group.add(low);
        return { bed, group, low, high: null as THREE.Group | null };
      }),
    [count, plant, seed],
  );

  useEffect(
    () => () => {
      for (const { group } of beds) {
        group.traverse((object) => {
          const mesh = object as THREE.InstancedMesh;
          if (!mesh.isInstancedMesh) return;
          mesh.geometry.dispose();
          mesh.dispose();
        });
      }
    },
    [beds],
  );
  useEffect(() => () => plant.material.dispose(), [plant]);

  useFrame(({ camera, clock }) => {
    const { uniforms } = plant;
    const windy = useFocus.getState().breeze;
    if (breeze > 0 || windy) uniforms.uTime.value = clock.elapsedTime;
    uniforms.uGust.value = windy ? 3.2 : 0.35 + breeze * 1.5;
    // os canteiros nunca somem com a distancia
    uniforms.uReach.value = 200;

    // de perto entra a versao detalhada, construida na primeira aproximacao
    for (const entry of beds) {
      const distance = Math.hypot(camera.position.x - entry.bed.x, camera.position.z - entry.bed.z);
      const near = detailLevel(!entry.low.visible, distance);
      if (near && !entry.high) {
        entry.high = buildBed(entry.bed, count, seed, plant.material, "high");
        entry.group.add(entry.high);
      }
      if (entry.high) entry.high.visible = near;
      entry.low.visible = !near;
    }
  });

  return (
    <>
      {beds.map(({ bed, group }) => (
        <primitive key={bed.id} object={group} dispose={null} />
      ))}
    </>
  );
}
