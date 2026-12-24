"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";

import { terrainHeight } from "@/lib/environment/terrain";
import { useFocus } from "@/lib/garden/focus";
import { lodLevel, type Lod } from "@/lib/garden/lod";
import { borrowModel, returnModel } from "@/lib/garden/models";
import { PLACES, type Place } from "@/lib/garden/places";
import { FAR } from "@/lib/garden/places/kit";
import { createLean, stepLean } from "@/lib/garden/sway";
import { walkerPose } from "@/lib/garden/walker";

/** alem disto o modelo detalhado sai da memoria da placa */
const FORGET = 20;

type Slot = { file: string; model: THREE.Object3D | null; pending: boolean };

function placeGroup(item: Place) {
  const group = new THREE.Group();
  group.position.set(item.x, item.y ?? terrainHeight(item.x, item.z) + (item.lift ?? 0), item.z);
  group.visible = false;
  return group;
}

/** gira, escala e assenta o modelo com a base em y = 0 */
function seat(item: Place, model: THREE.Object3D) {
  const pose = new THREE.Group();
  if (item.lying) {
    model.position.applyAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    model.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    model.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
  }
  pose.add(model);
  pose.scale.fromArray(item.stretch ?? [1, 1, 1]).multiplyScalar(item.scale);
  pose.rotation.y = item.yaw ?? 0;
  return pose;
}

/** Objetos reais das cenas: escondidos longe, leves no meio, completos de perto. */
export function Places({ breeze }: { breeze: number }) {
  const [items] = useState(() =>
    PLACES.map((item, index) => ({
      item,
      group: placeGroup(item),
      lod: 0 as Lod,
      low: { file: `${item.model}-leve`, model: null, pending: false } as Slot,
      high: { file: item.model, model: null, pending: false } as Slot,
      lean: createLean(),
      phase: index * 1.7,
    })),
  );
  const [alive] = useState(() => ({ value: true }));

  useEffect(() => {
    alive.value = true;
    return () => {
      alive.value = false;
      for (const { group, low, high } of items)
        for (const slot of [low, high]) {
          if (slot.model) {
            group.remove(slot.model);
            returnModel(slot.file);
            slot.model = null;
          }
        }
    };
  }, [alive, items]);

  useFrame(({ camera, clock }, delta) => {
    const gust = useFocus.getState().on.breeze ? 3 : 1;
    for (const entry of items) {
      const { item, group, low, high, lean } = entry;
      const distance = Math.hypot(camera.position.x - item.x, camera.position.z - item.z);
      const gap = Math.max(0, distance - item.radius - (item.detail ?? 0));
      entry.lod = lodLevel(entry.lod, gap, item.far ?? FAR);

      const request = (slot: Slot) => {
        if (slot.model || slot.pending) return;
        slot.pending = true;
        borrowModel(slot.file).then(
          (model) => {
            slot.pending = false;
            if (!alive.value) return returnModel(slot.file);
            slot.model = seat(item, model);
            slot.model.visible = false;
            group.add(slot.model);
          },
          // sem o arquivo o lugar fica vazio; `pending` fica ligado para nao insistir a cada quadro
          (error: unknown) => console.error(`modelo ${slot.file}`, error),
        );
      };
      if (entry.lod > 0) request(low);
      if (entry.lod === 2) request(high);
      if (high.model && gap > FORGET) {
        group.remove(high.model);
        returnModel(high.file);
        high.model = null;
      }

      group.visible = entry.lod > 0;
      if (!group.visible) continue;
      const detailed = entry.lod === 2 && high.model !== null;
      if (high.model) high.model.visible = detailed;
      if (low.model) low.model.visible = !detailed;

      if (item.sway && gap < 30) {
        stepLean(
          lean,
          {
            dx: item.x - walkerPose.x,
            dz: item.z - walkerPose.z,
            // arvore grande nao se dobra para quem passa
            radius: item.height > 3 ? -9 : item.radius * 0.5,
            wind: 0.05 * item.sway * breeze * gust,
            time: clock.elapsedTime,
            phase: entry.phase,
          },
          delta,
        );
        group.rotation.set(lean.z, 0, -lean.x);
      }
    }
  });

  return (
    <>
      {items.map(({ item, group }) => (
        <primitive key={item.id} object={group} dispose={null} />
      ))}
    </>
  );
}
