"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { terrainHeight } from "@/lib/environment/terrain";
import { useFocus } from "@/lib/garden/focus";
import { borrowModel, returnModel } from "@/lib/garden/models";
import { PLACES } from "@/lib/garden/places";
import { MILLS, stepMill } from "@/lib/garden/places/mills";

/** Cataventos da trilha do leste e os fios da teia entre os dois ramos. */

const HASTE = 1.98;

function buildWeb() {
  const points: number[] = [];
  const spokes = 17;
  const turns = 13;
  const ring = (i: number, r: number): [number, number, number] => {
    const angle = (i / spokes) * Math.PI * 2 + Math.sin(i * 12.9) * 0.06;
    // teia puxada para os ramos: mais larga que alta
    return [Math.cos(angle) * r * 1.12, Math.sin(angle) * r * 0.86, Math.sin(angle * 2) * r * 0.02];
  };
  for (let i = 0; i < spokes; i += 1) points.push(0, 0, 0, ...ring(i, 0.46 + Math.sin(i * 7.3) * 0.05));
  for (let turn = 2; turn < turns; turn += 1)
    for (let i = 0; i < spokes; i += 1) {
      const r = (turn / turns) * 0.42;
      const from = ring(i, r + (i / spokes) * (0.42 / turns));
      const to = ring(i + 1, r + ((i + 1) / spokes) * (0.42 / turns));
      // o fio cede no meio, com o peso do orvalho
      const middle = from.map((value, axis) => ((value + to[axis]) / 2) * 0.985) as [number, number, number];
      points.push(...from, ...middle, ...middle, ...to);
    }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
}

export function TrailDetails({ breeze }: { breeze: number }) {
  const [mills] = useState(() =>
    MILLS.map((mill) => {
      const group = new THREE.Group();
      group.position.set(mill.x, terrainHeight(mill.x, mill.z) - 0.03, mill.z);
      group.rotation.y = mill.yaw;
      const head = new THREE.Group();
      head.position.set(0, HASTE - 0.02, 0.12);
      group.add(head);
      return { mill, group, head, spin: { angle: mill.x, speed: 0 } };
    }),
  );
  const web = useMemo(() => {
    const place = PLACES.find((item) => item.id === "teia")!;
    const material = new THREE.LineBasicMaterial({ color: "#E4ECEC", transparent: true, opacity: 0.22, depthWrite: false });
    const lines = new THREE.LineSegments(buildWeb(), material);
    lines.position.set(place.x, terrainHeight(place.x, place.z) + 0.88, place.z);
    lines.rotation.y = place.yaw ?? 0;
    lines.raycast = () => {};
    return lines;
  }, []);

  useEffect(() => {
    let alive = true;
    const loaded: string[] = [];
    const add = (file: string, target: (index: number) => THREE.Group) =>
      mills.map(async (_, index) => {
        const model = await borrowModel(file);
        if (!alive) return returnModel(file);
        loaded.push(file);
        target(index).add(model);
      });
    Promise.all([...add("catavento-haste", (i) => mills[i].group), ...add("catavento-helice", (i) => mills[i].head)]).catch((error: unknown) =>
      console.error("cataventos", error),
    );
    return () => {
      alive = false;
      loaded.forEach(returnModel);
      for (const { group, head } of mills) {
        group.clear();
        head.clear();
        group.add(head);
      }
    };
  }, [mills]);

  useEffect(
    () => () => {
      web.geometry.dispose();
      web.material.dispose();
    },
    [web],
  );

  useFrame(({ camera, clock }, delta) => {
    const gust = useFocus.getState().on.breeze ? 2.6 : 1;
    for (const { mill, group, head, spin } of mills) {
      group.visible = Math.hypot(camera.position.x - mill.x, camera.position.z - mill.z) < 42;
      if (!group.visible) continue;
      stepMill(spin, breeze * gust * (1 + 0.6 * Math.sin(clock.elapsedTime * 0.35 + mill.x)), delta);
      head.rotation.z = spin.angle;
    }
    web.visible = Math.hypot(camera.position.x - web.position.x, camera.position.z - web.position.z) < 12;
    web.scale.z = 1 + Math.sin(clock.elapsedTime * 1.6) * 2 * breeze;
  });

  return (
    <>
      {mills.map(({ mill, group }) => (
        <primitive key={mill.id} object={group} dispose={null} />
      ))}
      <primitive object={web} dispose={null} />
    </>
  );
}
