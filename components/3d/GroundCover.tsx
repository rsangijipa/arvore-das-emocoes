"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import {
  createMushroomGeometry,
  ROCK_MOULDS,
  scatterLitter,
  scatterMushrooms,
  scatterRocks,
  scatterShrubs,
  type RockSpot,
  type SprigNode,
} from "@/lib/environment/groundCover";
import { buildRockGeometry } from "@/lib/environment/rockGeometry";
import { createRockMaterial } from "@/lib/environment/rockMaterial";
import { ATMOSPHERE, attachAtmosphere } from "@/lib/graphics/atmosphere";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import { createLeafGeometry } from "@/lib/tree/leafGeometry";
import { createLeafMaterial } from "@/lib/tree/leafMaterial";
import { composePlantMatrix, createSprigVariants, SPRIG_VARIANTS, withPlantAttributes } from "@/lib/tree/sprigs";
import type { QualityConfig } from "@/types/performance";

type GroundCoverProps = {
  surfaces: SurfaceTextures;
  quality: QualityConfig;
  seed: number;
  crownRadius: number;
  windStrength: number;
};

/** folha seca: poucos triangulos, bordas enroladas */
const FALLEN_LEAF = {
  length: 0.34,
  width: 0.17,
  segmentsU: 3,
  segmentsV: 4,
  cup: 0.09,
  midrib: 0.02,
  twist: 0.5,
  droop: 0.09,
  waves: 0.08,
};

/** desenha as malhas e libera a GPU quando elas sao trocadas */
function Meshes({ meshes }: { meshes: THREE.InstancedMesh[] }) {
  useEffect(
    () => () =>
      meshes.forEach((mesh) => {
        mesh.geometry.dispose();
        mesh.dispose();
      }),
    [meshes],
  );
  return meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />);
}

function scenery(mesh: THREE.InstancedMesh, castShadow: boolean) {
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.raycast = () => null;
  return mesh;
}

function rockMeshes(spots: RockSpot[], detail: number, material: THREE.Material, seed: number, castShadow: boolean) {
  return Array.from({ length: ROCK_MOULDS }, (_, mould) => {
    const mine = spots.filter((spot) => spot.mould === mould);
    if (mine.length === 0) return null;
    const mesh = new THREE.InstancedMesh(buildRockGeometry(seed + mould * 31, detail), material, mine.length);
    mine.forEach((spot, index) => mesh.setMatrixAt(index, spot.matrix));
    return scenery(mesh, castShadow);
  }).filter((mesh): mesh is THREE.InstancedMesh => mesh !== null);
}

const SHRUB_DEEP = new THREE.Color("#2F5A22");
const SHRUB_FRESH = new THREE.Color("#7C9E3C");
const LITTER = ["#8A5A26", "#A8752F", "#6E4524", "#B98B3C", "#7C7A35"].map((hex) => new THREE.Color(hex));

function plantMeshes(
  nodes: SprigNode[],
  moulds: THREE.BufferGeometry[],
  leaf: { material: THREE.Material; depthMaterial: THREE.Material },
  tone: (node: SprigNode, target: THREE.Color) => THREE.Color,
  castShadow: boolean,
) {
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  return moulds.map((mould, index) => {
    const mine = nodes.filter((node) => node.variant % moulds.length === index);
    const geometry = withPlantAttributes(mould, mine.length, (i) => ({ phase: mine[i].phase, stiffness: 0.7 }));
    mould.dispose();
    const mesh = new THREE.InstancedMesh(geometry, leaf.material, Math.max(1, mine.length));
    mesh.count = mine.length;
    mine.forEach((node, i) => {
      mesh.setMatrixAt(i, composePlantMatrix(node, 1, matrix));
      mesh.setColorAt(i, tone(node, color));
    });
    mesh.customDepthMaterial = leaf.depthMaterial;
    return scenery(mesh, castShadow);
  });
}

/** Tudo o que vive no chao alem do capim: pedras, arbustos, folhas caidas, cogumelos. */
export function GroundCover({ surfaces, quality, seed, crownRadius, windStrength }: GroundCoverProps) {
  const [materials] = useState(() => {
    const mushroom = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
    mushroom.onBeforeCompile = attachAtmosphere;
    const leafy = { color: "#ffffff", leafColor: surfaces.leafColor, leafNormal: surfaces.leafNormal };
    return {
      rock: createRockMaterial(surfaces),
      mushroom,
      shrub: createLeafMaterial({
        ...leafy,
        subsurfaceColor: "#CDE86A",
        subsurfaceIntensity: 1.3,
        roughness: 0.6,
        windStrength,
        sprig: true,
      }),
      litter: createLeafMaterial({
        ...leafy,
        subsurfaceColor: "#E0A040",
        subsurfaceIntensity: 0.35,
        roughness: 0.85,
        windStrength: 0,
      }),
    };
  });

  useEffect(
    () => () => {
      materials.rock.dispose();
      materials.mushroom.dispose();
      for (const leaf of [materials.shrub, materials.litter]) {
        leaf.material.dispose();
        leaf.depthMaterial.dispose();
      }
    },
    [materials],
  );

  const rocks = useMemo(
    () => {
      const { boulders, pebbles } = scatterRocks(quality.rocks, seed);
      const detail = Math.round(8 + quality.detail * 12);
      return [
        ...rockMeshes(boulders, detail, materials.rock, 101, true),
        ...rockMeshes(pebbles, 3, materials.rock, 407, false),
      ];
    },
    [materials, quality.detail, quality.rocks, seed],
  );
  const shrubs = useMemo(
    () =>
      plantMeshes(
        scatterShrubs(quality.shrubs, Math.round(90 + quality.detail * 90), seed),
        createSprigVariants(quality.sprig).slice(0, SPRIG_VARIANTS),
        materials.shrub,
        (node, target) =>
          target.copy(SHRUB_DEEP).lerp(SHRUB_FRESH, node.exposure * 0.6 + node.tone * 0.35).multiplyScalar(0.5 + node.exposure * 0.6),
        true,
      ),
    [materials, quality.detail, quality.shrubs, quality.sprig, seed],
  );
  const litter = useMemo(
    () =>
      plantMeshes(
        scatterLitter(quality.litter, crownRadius, seed),
        [createLeafGeometry(FALLEN_LEAF)],
        materials.litter,
        (node, target) => target.copy(LITTER[Math.floor(node.tone * LITTER.length)]).multiplyScalar(0.7 + (node.tone * 37 % 1) * 0.5),
        false,
      ),
    [crownRadius, materials, quality.litter, seed],
  );
  const mushrooms = useMemo(
    () => {
      const matrices = scatterMushrooms(Math.round(6 + quality.detail * 12), seed);
      const mesh = new THREE.InstancedMesh(createMushroomGeometry(), materials.mushroom, matrices.length);
      matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      return [scenery(mesh, true)];
    },
    [materials, quality.detail, seed],
  );

  useFrame(({ clock }) => {
    const { uniforms } = materials.shrub;
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uWind.value = windStrength;
    uniforms.uSubIntensity.value = 1.3 - ATMOSPHERE.night * 0.7;
  });

  return (
    <>
      <Meshes meshes={rocks} />
      <Meshes meshes={shrubs} />
      <Meshes meshes={litter} />
      <Meshes meshes={mushrooms} />
    </>
  );
}
