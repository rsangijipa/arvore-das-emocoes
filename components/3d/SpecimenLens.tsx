"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Search } from "lucide-react";
import { useEffect } from "react";

import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";
import { useFocus } from "@/lib/garden/focus";
import { nearestSpecimen, specimenById } from "@/lib/garden/specimens";
import { walkerPose } from "@/lib/garden/walker";

/** lupa sobre a planta mais proxima de quem caminha */
export function SpecimenLens() {
  const near = useFocus((state) => state.near);
  const focus = useFocus((state) => state.focus);
  const open = useFocus((state) => state.open);

  useFrame(() => {
    const id = nearestSpecimen(walkerPose.x, walkerPose.z)?.id ?? null;
    if (id !== useFocus.getState().near) useFocus.getState().setNear(id);
  });
  useEffect(() => () => useFocus.getState().setNear(null), []);

  const specimen = specimenById(near);
  if (!specimen || focus) return null;
  const base = Math.max(terrainHeight(specimen.x, specimen.z), WATER_LEVEL);

  return (
    <Html position={[specimen.x, base + specimen.height + 0.1, specimen.z]} center zIndexRange={[30, 20]}>
      <button
        type="button"
        onClick={() => open(specimen.id)}
        className="flex size-12 items-center justify-center rounded-full border border-white/30 bg-slate-900/80 text-white shadow-lg backdrop-blur transition hover:scale-110 hover:bg-slate-800"
        aria-label={`Ver de perto: ${specimen.name}`}
        title={`Ver de perto: ${specimen.name}`}
      >
        <Search aria-hidden className="size-5" />
      </button>
    </Html>
  );
}
