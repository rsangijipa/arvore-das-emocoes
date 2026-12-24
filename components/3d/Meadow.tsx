"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";

import { Meshes } from "@/components/3d/scene/Meshes";
import { plantInstances } from "@/lib/environment/instances";
import { createFlower, createGrassTuft, type FlowerSpecies } from "@/lib/environment/meadowGeometry";
import { createPlantMaterial } from "@/lib/environment/plantMaterial";
import { scatterFarGrass, scatterFlowers, scatterGrass } from "@/lib/environment/scatter";
import type { QualityConfig } from "@/types/performance";

type MeadowProps = {
  grass: QualityConfig["grass"];
  farGrass: QualityConfig["farGrass"];
  flowers: number;
  seed: number;
  /** 0 = parado, 1 = brisa normal */
  breeze: number;
};

const SPECIES: FlowerSpecies[] = ["daisy", "poppy", "bell", "lavender", "clock"];
const GRASS_MOULDS = 2;

/** Campo: touceiras de capim e colonias de flores, com rajadas que correm por ele. */
export function Meadow({ grass, farGrass, flowers, seed, breeze }: MeadowProps) {
  const [materials] = useState(() => ({
    grass: createPlantMaterial({ meadow: true, glow: "#C9EE74", roughness: 0.82 }),
    far: createPlantMaterial({ meadow: true, glow: "#C9EE74", roughness: 0.88 }),
    flower: createPlantMaterial({ meadow: false, glow: "#FFF2D8", roughness: 0.7 }),
  }));

  const meshes = useMemo(() => {
    const field = scatterGrass(grass.tufts, grass.radius, seed);
    const share = Math.ceil(field.matrices.length / GRASS_MOULDS);
    const tufts = Array.from({ length: GRASS_MOULDS }, (_, index) =>
      plantInstances(createGrassTuft(grass.blades, 31 + index * 17), materials.grass.material, {
        matrices: field.matrices.slice(index * share, (index + 1) * share),
        traits: field.traits.slice(index * share * 3, (index + 1) * share * 3),
      }),
    );
    const distant = scatterFarGrass(farGrass.tufts, grass.radius, farGrass.radius, seed);
    tufts.push(plantInstances(createGrassTuft(6, 83, true), materials.far.material, distant));
    const colonies = scatterFlowers(flowers, grass.radius * 0.72, SPECIES.length, seed)
      .map((plants, index) => ({ plants, species: SPECIES[index] }))
      .filter(({ plants }) => plants.matrices.length > 0)
      .map(({ plants, species }, index) => plantInstances(createFlower(species, 5 + index), materials.flower.material, plants));
    return [...tufts, ...colonies];
  }, [farGrass, flowers, grass, materials, seed]);

  useEffect(
    () => () => {
      materials.grass.material.dispose();
      materials.far.material.dispose();
      materials.flower.material.dispose();
    },
    [materials],
  );

  useFrame(({ clock }) => {
    for (const { uniforms } of [materials.grass, materials.far, materials.flower]) {
      if (breeze > 0) uniforms.uTime.value = clock.elapsedTime;
      uniforms.uGust.value = 0.35 + breeze * 1.5;
      uniforms.uReach.value = grass.radius;
    }
    materials.far.uniforms.uInner.value = grass.radius;
    materials.far.uniforms.uReach.value = farGrass.radius;
  });

  return <Meshes meshes={meshes} />;
}
