"use client";

import { useEffect } from "react";
import type * as THREE from "three";

/**
 * Desenha malhas prontas e libera a geometria quando elas sao trocadas.
 *
 * O material fica por conta de quem criou: quase sempre e um so para varias malhas.
 */
export function Meshes({ meshes }: { meshes: THREE.Mesh[] }) {
  useEffect(
    () => () =>
      meshes.forEach((mesh) => {
        mesh.geometry.dispose();
        (mesh as THREE.InstancedMesh).dispose?.();
      }),
    [meshes],
  );
  return meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />);
}
