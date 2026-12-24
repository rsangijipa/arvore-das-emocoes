"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";

import { terrainHeight } from "@/lib/environment/terrain";
import { EXHIBITS, type Exhibit } from "@/lib/garden/exhibits";
import { buildGeometry, type Motion } from "@/lib/garden/exhibits/kit";
import { useFocus } from "@/lib/garden/focus";
import { lodLevel, type Lod } from "@/lib/garden/lod";

/**
 * Os itens das cenas. Nada e construido antes de ficar perto o bastante, o que
 * esta longe nao e desenhado e o molde detalhado e devolvido a memoria depois.
 */

const FAR = 40;
/** alem disto o molde detalhado sai da memoria de video */
const FORGET = 22;

function motion(mesh: THREE.Mesh, kind: Motion, t: number) {
  if (kind === "sway") mesh.rotation.z = Math.sin(t * 1.4) * 0.07;
  else if (kind === "spin") mesh.rotation.y = t * 0.8;
  else if (kind === "bob") mesh.position.y = Math.sin(t * 2.2) * 0.06;
  else if (kind === "flow") mesh.position.x = ((t * 0.25) % 0.3) - 0.15;
  else if (kind === "fall") mesh.position.y = -((t * 0.5) % 0.9);
  else if (kind === "rise") mesh.position.y = (t * 0.16) % 0.2;
  else mesh.scale.setScalar(1 + Math.sin(t * 3) * 0.05);
}

type Entry = {
  item: Exhibit;
  group: THREE.Group;
  lod: Lod;
  low: THREE.Mesh | null;
  high: THREE.Mesh | null;
  move: THREE.Mesh | null;
};

export function Exhibits({ seed }: { seed: number }) {
  const [material] = useState(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }));
  const [entries] = useState<Entry[]>(() =>
    EXHIBITS.map((item) => {
      const group = new THREE.Group();
      group.position.set(item.x, terrainHeight(item.x, item.z), item.z);
      return { item, group, lod: 0, low: null, high: null, move: null };
    }),
  );

  useEffect(
    () => () => {
      for (const entry of entries) {
        for (const mesh of [entry.low, entry.high, entry.move]) mesh?.geometry.dispose();
        entry.group.clear();
        entry.low = entry.high = entry.move = null;
      }
      material.dispose();
    },
    [entries, material],
  );

  useFrame(({ camera, clock }) => {
    const { on, focus } = useFocus.getState();
    entries.forEach((entry, index) => {
      const { item, group } = entry;
      const distance = Math.hypot(camera.position.x - item.x, camera.position.z - item.z);
      // arvore detalha mais cedo: a copa comeca bem antes do tronco
      entry.lod = lodLevel(entry.lod, Math.max(0, distance - (item.height > 2.5 ? item.radius * 4 : 0)), item.far ?? FAR);
      group.visible = entry.lod > 0;

      if (entry.high && distance > FORGET) {
        group.remove(entry.high);
        entry.high.geometry.dispose();
        entry.high = null;
      }
      if (entry.lod === 0) return;

      const make = (build: Exhibit["build"], high: boolean) => {
        const mesh = new THREE.Mesh(buildGeometry(build, seed + index * 101, high), material);
        mesh.castShadow = high;
        mesh.receiveShadow = true;
        mesh.raycast = () => null;
        group.add(mesh);
        return mesh;
      };
      if (entry.lod === 2) entry.high ??= make(item.build, true);
      else entry.low ??= make(item.build, false);
      if (entry.high) entry.high.visible = entry.lod === 2;
      if (entry.low) entry.low.visible = entry.lod === 1;

      const { move } = item;
      if (!move) return;
      const acting = focus === item.id && Boolean(on.act);
      if (acting) entry.move ??= make(move.build, true);
      else if (!move.onlyOn) entry.move ??= make(move.build, false);
      if (!entry.move) return;
      entry.move.visible = acting || !move.onlyOn;
      if (acting) motion(entry.move, move.kind, clock.elapsedTime);
    });
  });

  return (
    <>
      {entries.map(({ item, group }) => (
        <primitive key={item.id} object={group} dispose={null} />
      ))}
    </>
  );
}
