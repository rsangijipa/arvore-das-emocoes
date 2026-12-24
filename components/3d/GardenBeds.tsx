"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";

import { Meshes } from "@/components/3d/scene/Meshes";
import { plantInstances } from "@/lib/environment/instances";
import { createPlantMaterial } from "@/lib/environment/plantMaterial";
import { BEDS, scatterBed } from "@/lib/garden/beds";
import { createGardenFlower } from "@/lib/garden/flowerGeometry";

type GardenBedsProps = {
  /** plantas por canteiro */
  count: number;
  seed: number;
  /** 0 = parado, 1 = brisa normal */
  breeze: number;
};

/** moldes diferentes por especie, para o canteiro nao repetir a mesma planta */
const MOULDS = 3;

export function GardenBeds({ count, seed, breeze }: GardenBedsProps) {
  const [plant] = useState(() => createPlantMaterial({ meadow: false, glow: "#FFF2D8", roughness: 0.55 }));

  const meshes = useMemo(
    () =>
      BEDS.flatMap((bed) => {
        const all = scatterBed(bed, count, seed);
        return Array.from({ length: MOULDS }, (_, mould) =>
          plantInstances(
            createGardenFlower(bed.species, 11 + mould * 29),
            plant.material,
            {
              matrices: all.matrices.filter((_, i) => i % MOULDS === mould),
              traits: all.traits.filter((_, i) => Math.floor(i / 3) % MOULDS === mould),
            },
            { castShadow: true },
          ),
        );
      }),
    [count, plant, seed],
  );

  useEffect(() => () => plant.material.dispose(), [plant]);

  useFrame(({ clock }) => {
    const { uniforms } = plant;
    if (breeze > 0) uniforms.uTime.value = clock.elapsedTime;
    uniforms.uGust.value = 0.35 + breeze * 1.5;
    // os canteiros nunca somem com a distancia
    uniforms.uReach.value = 200;
  });

  return <Meshes meshes={meshes} />;
}
