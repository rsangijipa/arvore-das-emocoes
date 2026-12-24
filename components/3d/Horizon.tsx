"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import {
  createBalloonGeometry,
  createBalloonMaterial,
  createCascadeGeometry,
  createCascadeMaterial,
} from "@/lib/environment/horizonGeometry";
import { lampGlow } from "@/lib/environment/instances";
import { REFLECTED_MASK } from "@/lib/environment/waterReflection";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";

/** posicao de repouso, raio em metros e cores; longe da copa em tela larga */
const BALLOONS = [
  { at: [84, 47, -172], size: 6.8, colors: ["#D9512C", "#F2B33D"], phase: 0 },
  { at: [84, 43, -212], size: 4.6, colors: ["#2F6FA8", "#7FC4C9"], phase: 2.1 },
  { at: [-97, 53, -176], size: 4.8, colors: ["#8E3F7D", "#E88C6B"], phase: 4.4 },
] as const;

function build() {
  const fall = createCascadeGeometry();
  const cascade = new THREE.Mesh(fall.geometry, createCascadeMaterial(fall.length));
  const cloth = createBalloonMaterial(attachAtmosphere);
  const balloons = BALLOONS.map(({ at, size, colors }, index) => {
    const mesh = new THREE.Mesh(createBalloonGeometry(colors[0], colors[1], 40 + index), cloth.material);
    mesh.position.set(at[0], at[1], at[2]);
    mesh.scale.setScalar(size);
    return mesh;
  });
  for (const mesh of [cascade, ...balloons]) {
    mesh.layers.mask = REFLECTED_MASK;
    mesh.raycast = () => null;
  }
  return { cascade, cloth, balloons };
}

/** Marcos do horizonte: a cachoeira no penhasco e tres baloes que derivam sem pressa. */
export function Horizon({ animate }: { animate: boolean }) {
  const [scene] = useState(build);
  const objects = useMemo(() => [scene.cascade, ...scene.balloons], [scene]);

  useEffect(
    () => () => {
      objects.forEach((mesh) => mesh.geometry.dispose());
      scene.cascade.material.dispose();
      scene.cloth.material.dispose();
    },
    [objects, scene],
  );

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    // o macarico respira em ciclos de quase dez segundos
    const breath = animate ? 0.8 + 0.2 * Math.sin(time * 0.66) : 0.8;
    scene.cloth.uniforms.uFlame.value = lampGlow() * breath * 0.85;
    if (!animate) return;
    scene.cascade.material.uniforms.uTime.value = time;
    scene.balloons.forEach((mesh, index) => {
      const { at, phase } = BALLOONS[index];
      mesh.position.set(
        at[0] + Math.sin(time * 0.021 + phase) * 7,
        at[1] + Math.sin(time * 0.047 + phase * 2) * 2.4,
        at[2] + Math.cos(time * 0.017 + phase) * 6,
      );
      mesh.rotation.y = time * 0.02 + phase;
    });
  });

  return objects.map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />);
}
