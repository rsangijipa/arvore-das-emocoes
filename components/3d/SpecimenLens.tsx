"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";
import { useFocus } from "@/lib/garden/focus";
import { lensTargets, specimenById } from "@/lib/garden/specimens";
import { walkerPose } from "@/lib/garden/walker";

/** lupa sobre a planta mais proxima de quem caminha */
export function SpecimenLens() {
  const near = useFocus((state) => state.near);
  const focus = useFocus((state) => state.focus);
  const open = useFocus((state) => state.open);
  const [byTree, setByTree] = useState(false);

  useFrame(() => {
    setByTree(Math.hypot(walkerPose.x, walkerPose.z) < 11);
    const id = lensTargets(walkerPose.x, walkerPose.z).map((specimen) => specimen.id).join() || null;
    if (id !== useFocus.getState().near) useFocus.getState().setNear(id);
  });
  useEffect(() => () => useFocus.getState().setNear(null), []);

  if (focus) return null;
  const specimens = near ? near.split(",").map((id) => specimenById(id)!) : [];
  const many = specimens.length > 1;
  // no tronco, do lado de quem chega
  const reach = 1 / Math.max(1, Math.hypot(walkerPose.x, walkerPose.z));
  const tree = byTree ? (
    <Html key="arvore" position={[walkerPose.x * reach, terrainHeight(0, 0) + 1.9, walkerPose.z * reach]} center zIndexRange={[30, 20]}>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("garden:collect"))}
        className="flex h-12 items-center gap-2 whitespace-nowrap rounded-full border border-white/30 bg-slate-900/80 px-4 text-sm font-medium text-white shadow-lg backdrop-blur transition hover:scale-110 hover:bg-slate-800"
      >
        <Search aria-hidden className="size-5" />
        Colher mensagem
      </button>
    </Html>
  ) : null;

  const lenses = specimens.map((specimen) => {
    const base = Math.max(terrainHeight(specimen.x, specimen.z), WATER_LEVEL);
    return (
      <Html key={specimen.id} position={[specimen.x, base + specimen.height + 0.1, specimen.z]} center zIndexRange={[30, 20]}>
        <button
          type="button"
          onClick={() => open(specimen.id)}
          className={`flex ${many ? "size-9" : "size-12"} items-center justify-center rounded-full border border-white/30 bg-slate-900/80 text-white shadow-lg backdrop-blur transition hover:scale-110 hover:bg-slate-800`}
          aria-label={`Ver de perto: ${specimen.name}`}
          title={`Ver de perto: ${specimen.name}`}
        >
          <Search aria-hidden className={many ? "size-4" : "size-5"} />
        </button>
      </Html>
    );
  });

  return (
    <>
      {tree}
      {lenses}
    </>
  );
}
