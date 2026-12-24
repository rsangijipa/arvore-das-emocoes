"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { cascadePoint } from "@/lib/environment/horizonGeometry";
import { CASCADE } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { chimneyTop } from "@/lib/environment/shoreGeometry";
import { LAKE_CENTER, lakeDistance, WATER_LEVEL } from "@/lib/environment/terrain";
import { ATMOSPHERE } from "@/lib/graphics/atmosphere";
import { createVapor, type Puff } from "@/lib/graphics/vapor";

/** bruma rente a agua: lencois compridos que deslizam com o vento */
function lakeMist(count: number): Puff[] {
  const random = createRandom(3391);
  const puffs: Puff[] = [];
  while (puffs.length < count) {
    const x = LAKE_CENTER.x + (random() - 0.5) * 36;
    const z = LAKE_CENTER.y + (random() - 0.5) * 30;
    if (lakeDistance(x, z) > 0.92) continue;
    puffs.push({
      origin: new THREE.Vector3(x, WATER_LEVEL + 0.5 + random() * 0.4, z),
      drift: new THREE.Vector3(-3.4 - random() * 2, 0.25, 1.1),
      size: 1.5 + random() * 0.9,
      growth: 1.5,
      stretch: 5.2,
      life: 26 + random() * 14,
      opacity: 0.34,
    });
  }
  return puffs;
}

/** fumaca da chamine: sobe fina, abre e se inclina para o lado do vento */
function chimneySmoke(count: number): Puff[] {
  const origin = chimneyTop();
  return Array.from({ length: count }, (_, index) => ({
    origin: origin.clone(),
    drift: new THREE.Vector3(-4.2, 7.5 + (index % 3) * 0.5, 1.3),
    size: 0.75,
    growth: 5.2,
    stretch: 1,
    life: 17,
    opacity: 0.3,
  }));
}

/** borrifo ao pe da cachoeira */
function cascadeSpray(count: number): Puff[] {
  const random = createRandom(77);
  return Array.from({ length: count }, () => ({
    origin: cascadePoint(CASCADE.foot + 1 + random() * 5, (random() - 0.5) * 9, 2.4),
    drift: new THREE.Vector3(-3 - random() * 3, 4 + random() * 4, 4),
    size: 6 + random() * 3,
    growth: 1.8,
    stretch: 1.4,
    life: 9 + random() * 5,
    opacity: 0.42,
  }));
}

type VaporsProps = { density: number; dimmed: boolean };

/** Vapores do vale: bruma no lago ao amanhecer, fumaca da cabana, borrifo da cachoeira. */
export function Vapors({ density, dimmed }: VaporsProps) {
  const presence = useRef(0);
  const vapors = useMemo(() => {
    const scaled = (count: number) => Math.max(3, Math.round(count * density));
    return {
      mist: createVapor(lakeMist(scaled(22)), "#FFFFFF"),
      smoke: createVapor(chimneySmoke(scaled(11)), "#D8DCE4"),
      spray: createVapor(cascadeSpray(scaled(10)), "#FFFFFF"),
    };
  }, [density]);

  useEffect(() => () => Object.values(vapors).forEach((vapor) => vapor.dispose()), [vapors]);

  useFrame(({ clock }, delta) => {
    presence.current += ((dimmed ? 0.55 : 1) - presence.current) * Math.min(1, delta * 1.5);
    const { mist, smoke, spray } = vapors;
    for (const { uniforms } of [mist, smoke, spray]) uniforms.uTime.value = clock.elapsedTime;
    // a bruma e do amanhecer e da noite; ao meio-dia quase some
    mist.uniforms.uOpacity.value = presence.current * THREE.MathUtils.clamp(ATMOSPHERE.uniforms.uMist.value * 1.7 - 0.2, 0, 1);
    smoke.uniforms.uOpacity.value = presence.current;
    spray.uniforms.uOpacity.value = presence.current;
  });

  return (
    <>
      <primitive object={vapors.mist.mesh} dispose={null} />
      <primitive object={vapors.smoke.mesh} dispose={null} />
      <primitive object={vapors.spray.mesh} dispose={null} />
    </>
  );
}
