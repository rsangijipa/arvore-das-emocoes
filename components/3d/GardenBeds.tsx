"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { plantInstances } from "@/lib/environment/instances";
import { createPlantMaterial } from "@/lib/environment/plantMaterial";
import { BEDS, scatterBed, type Bed } from "@/lib/garden/beds";
import { createGardenFlower } from "@/lib/garden/flowerGeometry";
import { useFocus } from "@/lib/garden/focus";
import { growth } from "@/lib/garden/effects";
import { detailLevel } from "@/lib/garden/specimens";

type GardenBedsProps = {
  /** plantas por canteiro */
  count: number;
  seed: number;
  /** 0 = parado, 1 = brisa normal */
  breeze: number;
  /** canteiros a plantar; os do gramado se nada for dito */
  beds?: readonly Bed[];
};

/** moldes diferentes por especie, para o canteiro nao repetir a mesma planta */
const MOULDS = 3;

/** reescreve as plantas do canteiro no tamanho `size`, partindo das posicoes originais */
function resize(group: THREE.Group, size: number) {
  const matrix = new THREE.Matrix4();
  const shrink = new THREE.Matrix4().makeScale(size, size, size);
  group.traverse((object) => {
    const mesh = object as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh) return;
    const original = (mesh.userData.original ??= mesh.instanceMatrix.array.slice()) as Float32Array;
    for (let i = 0; i < mesh.count; i += 1) mesh.setMatrixAt(i, matrix.fromArray(original, i * 16).multiply(shrink));
    mesh.instanceMatrix.needsUpdate = true;
  });
}

function buildBed(bed: Bed, count: number, seed: number, material: THREE.Material, detail: "low" | "high") {
  // planta grande ocupa o canteiro com poucos pes
  const all = scatterBed(bed, bed.species === "bougainvillea" ? 4 : bed.species === "spiny" || bed.species === "pinkbloom" ? Math.ceil(count / 6) : count, seed);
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

export function GardenBeds({ count, seed, breeze, beds: plots = BEDS }: GardenBedsProps) {
  const [plant] = useState(() => createPlantMaterial({ meadow: false, glow: "#FFF2D8", roughness: 0.55 }));

  const beds = useMemo(
    () =>
      plots.map((bed) => {
        const group = new THREE.Group();
        const low = buildBed(bed, count, seed, plant.material, "low");
        group.add(low);
        return { bed, group, low, high: null as THREE.Group | null };
      }),
    [count, plant, plots, seed],
  );

  const [bloom] = useState(() => ({ seen: useFocus.getState().pulses.bloom, id: null as string | null, at: -100 }));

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
    const { on, pulses, focus } = useFocus.getState();
    const windy = Boolean(on.breeze);
    if (pulses.bloom !== bloom.seen) {
      bloom.seen = pulses.bloom;
      bloom.id = focus;
      bloom.at = clock.elapsedTime;
    }
    if (breeze > 0 || windy) uniforms.uTime.value = clock.elapsedTime;
    uniforms.uGust.value = windy ? 3.2 : 0.35 + breeze * 1.5;
    // os canteiros nunca somem com a distancia
    uniforms.uReach.value = 200;

    // de perto entra a versao detalhada, construida na primeira aproximacao
    for (const entry of beds) {
      const distance = Math.hypot(camera.position.x - entry.bed.x, camera.position.z - entry.bed.z);
      // longe demais o canteiro nem e desenhado
      entry.group.visible = distance < (entry.group.visible ? 48 : 44);
      if (!entry.group.visible) continue;
      const near = detailLevel(!entry.low.visible, distance);
      if (near && !entry.high) {
        entry.high = buildBed(entry.bed, count, seed, plant.material, "high");
        entry.group.add(entry.high);
      }
      if (entry.high) entry.high.visible = near;
      entry.low.visible = !near;
      if (entry.bed.id === bloom.id) {
        const size = growth(clock.elapsedTime - bloom.at);
        resize(entry.group, size);
        if (size === 1) bloom.id = null;
      }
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
