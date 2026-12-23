"use client";

import { useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo } from "react";
import * as THREE from "three";

import { useGpuResource } from "@/hooks/useGpuResource";
import { createForestAtlas, createForestMaterial, FOREST_SPECIES, type ForestAtlas } from "@/lib/environment/forestImpostor";
import { scatterForest } from "@/lib/environment/groundCover";
import { forestDensity } from "@/lib/environment/terrain";
import { REFLECTED_MASK } from "@/lib/environment/waterReflection";
import type { QualityConfig } from "@/types/performance";

type ForestProps = { forest: QualityConfig["forest"] };

/** o vale e sempre o mesmo: so a arvore central muda de uma visita para outra */
const VALLEY_SEED = 20240517;

function buildForest(atlas: ForestAtlas, count: number) {
  const trees = scatterForest(count, FOREST_SPECIES, forestDensity, VALLEY_SEED);
  // de perto para longe: o teste de profundidade descarta o que esta coberto
  trees.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));

  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const cells = new Float32Array(trees.length * 2);
  const mesh = new THREE.InstancedMesh(geometry, createForestMaterial(atlas), trees.length);
  const matrix = new THREE.Matrix4();

  trees.forEach((tree, index) => {
    const span = atlas.spans[tree.species] * tree.size;
    matrix.makeScale(span, span, span).setPosition(tree.x, tree.y, tree.z);
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, tree.tint);
    cells.set([tree.species, tree.flip], index * 2);
  });
  geometry.setAttribute("aCell", new THREE.InstancedBufferAttribute(cells, 2));
  mesh.frustumCulled = false;
  mesh.layers.mask = REFLECTED_MASK;
  mesh.raycast = () => null;
  return mesh;
}

export function Forest({ forest }: ForestProps) {
  const { gl } = useThree();
  const { cell, count } = forest;
  const atlas = useGpuResource(useCallback(() => createForestAtlas(gl, cell), [cell, gl]));
  const mesh = useMemo(() => (atlas ? buildForest(atlas, count) : null), [atlas, count]);

  useEffect(
    () => () => {
      if (!mesh) return;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    },
    [mesh],
  );

  return mesh ? <primitive object={mesh} dispose={null} /> : null;
}
