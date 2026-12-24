"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { createWoodMaterial } from "@/lib/environment/carpentry";
import { HOUSE, ORCHID_HOUSE, PAVILION } from "@/lib/environment/landmarks";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { buildCarpentryBits, buildHouse, buildOrchidHouse, buildPavilion, buildPlanters, WINDOWS } from "@/lib/garden/buildings";
import { PLANTERS } from "@/lib/garden/places/planters";
import { createSoilTexture } from "@/lib/garden/textures";
import { terrainHeight } from "@/lib/environment/terrain";
import { useFocus } from "@/lib/garden/focus";

const PARTS = [
  { build: buildHouse, x: HOUSE.x, z: HOUSE.z, far: 90 },
  { build: buildPavilion, x: PAVILION.x, z: PAVILION.z, far: 90 },
  { build: buildOrchidHouse, x: ORCHID_HOUSE.x, z: ORCHID_HOUSE.z, far: 60 },
  { build: buildPlanters, x: 5, z: 14, far: 50 },
  { build: buildCarpentryBits, x: -20, z: 3, far: 70 },
] as const;

/** Casa de meditacao, pavilhao e ripado. Clicar na casa entra na cena completa. */
export function Buildings() {
  const enter = useFocus((state) => state.enter);
  const root = useRef<THREE.Group>(null);
  const built = useMemo(() => {
    const wood = createWoodMaterial();
    const glass = new THREE.MeshStandardMaterial({ color: "#2B2118", emissive: "#FFB765", emissiveIntensity: 0.55, roughness: 0.12, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
    glass.onBeforeCompile = attachAtmosphere;
    const soilMap = createSoilTexture();
    const soil = new THREE.MeshStandardMaterial({ map: soilMap, bumpMap: soilMap, bumpScale: 3, roughness: 1 });
    soil.onBeforeCompile = attachAtmosphere;
    return { wood, glass, soil, soilMap, pane: new THREE.PlaneGeometry(1.5, 1.25), parts: PARTS.map((part) => ({ ...part, geometry: part.build() })) };
  }, []);

  useEffect(
    () => () => {
      built.wood.dispose();
      built.glass.dispose();
      built.soil.dispose();
      built.soilMap.dispose();
      built.pane.dispose();
      for (const { geometry } of built.parts) geometry.dispose();
    },
    [built],
  );

  useFrame(({ camera }) => {
    root.current?.children.forEach((child, i) => {
      const { x, z, far } = PARTS[i];
      child.visible = Math.hypot(camera.position.x - x, camera.position.z - z) < far;
    });
  });

  return (
    <>
      <group ref={root}>
        {built.parts.map(({ geometry }, i) => (
          <mesh key={i} geometry={geometry} material={built.wood} castShadow receiveShadow raycast={() => null} />
        ))}
      </group>
      {WINDOWS.map(({ x, z, front }, i) => (
        <mesh key={i} geometry={built.pane} material={built.glass} position={[x, HOUSE.floor + 1.475, z]} rotation={[0, front ? 0 : Math.PI / 2, 0]} raycast={() => null} />
      ))}
      {Object.values(PLANTERS).map(({ x, z, halfX, halfZ, height }) => (
        <mesh key={x} material={built.soil} position={[x, terrainHeight(x, z) + height - 0.05, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
          <planeGeometry args={[halfX * 2, halfZ * 2]} />
        </mesh>
      ))}
      {/* volume invisivel que recebe o clique; arrastar para olhar em volta nao entra */}
      <mesh
        visible={false}
        position={[HOUSE.x, HOUSE.floor + 1.5, HOUSE.z]}
        onClick={(event) => {
          if (event.delta < 6 && event.distance < 14) enter("04-santuario-zen");
        }}
      >
        <boxGeometry args={[HOUSE.halfX * 2, 3, HOUSE.halfZ * 2]} />
      </mesh>
    </>
  );
}
