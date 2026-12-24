"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { ATMOSPHERE } from "@/lib/graphics/atmosphere";
import { GLOW_BLENDING } from "@/lib/graphics/glow";
import type { LeafNode } from "@/lib/tree/generateTree";
import { createLeafDetailTexture, leafCanopyColor } from "@/lib/tree/leafArtwork";
import { createMessageLeafGeometry } from "@/lib/tree/leafGeometry";
import { createLeafMaterial } from "@/lib/tree/leafMaterial";
import type { LeafStyle } from "@/lib/tree/leafStyle";
import { composePlantMatrix, withPlantAttributes } from "@/lib/tree/sprigs";
import { BRANCH_SWAY_GAIN, windFieldAt } from "@/lib/tree/windSway";

type MessageLeavesProps = {
  leaves: LeafNode[];
  styles: LeafStyle[];
  windStrength: number;
  reduceMotion: boolean;
  isMobile: boolean;
  /** folha que esta voando (fica invisivel na copa) */
  hiddenIndex: number | null;
  hoveredIndex: number | null;
  readIndices: number[];
  onHover: (index: number | null) => void;
  onSelect: (index: number) => void;
};

/**
 * Folhas com mensagem: a cor de cada uma e a do cartao que ela abre. Lida, a folha
 * perde o vico mas guarda a matiz, e da para reconhecer qual ja foi aberta.
 */
const HOVER_TONE = new THREE.Color("#FFF6DC");
const READ_TONE = new THREE.Color("#6E6456");

/** quanto maior, mais o brilho se recolhe para perto da folha */
const HALO_FALLOFF = 6.5;

function createHaloTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  // queda gaussiana: um degrade linear termina de repente e desenha a borda do disco
  const edge = Math.exp(-HALO_FALLOFF);
  for (let step = 0; step <= 16; step += 1) {
    const r = step / 16;
    const glow = (Math.exp(-HALO_FALLOFF * r * r) - edge) / (1 - edge);
    const green = Math.round(206 + 26 * glow);
    const blue = Math.round(134 + 48 * glow);
    gradient.addColorStop(r, `rgba(255,${green},${blue},${(0.8 * glow).toFixed(4)})`);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function MessageLeaves({
  leaves,
  styles,
  windStrength,
  reduceMotion,
  isMobile,
  hiddenIndex,
  hoveredIndex,
  readIndices,
  onHover,
  onSelect,
}: MessageLeavesProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const hitRef = useRef<THREE.InstancedMesh | null>(null);
  const haloRefs = useRef<Array<THREE.Sprite | null>>([]);
  const offset = useRef(new THREE.Vector3());

  const [assets] = useState(() => {
    const leaf = createLeafMaterial({
      color: "#ffffff",
      subsurfaceColor: "#F0E39A",
      subsurfaceIntensity: 1.25,
      roughness: 0.5,
      windStrength,
      emissive: "#4A3A16",
      emissiveIntensity: 0.4,
    });
    // uma textura so, em tons de cinza, multiplicada pela cor de cada instancia:
    // as dez folhas compartilham o desenho vetorial e mantem tons diferentes
    const detail = createLeafDetailTexture(1024);
    leaf.material.map = detail;
    leaf.material.bumpMap = detail;
    leaf.material.bumpScale = 1.6;
    return { leaf, detail, halo: createHaloTexture() };
  });

  const geometry = useMemo(() => {
    const mould = createMessageLeafGeometry();
    const built = withPlantAttributes(mould, leaves.length, (i) => ({ phase: leaves[i].phase, stiffness: 0.55 }));
    mould.dispose();
    return built;
  }, [leaves]);

  /** alvo de toque maior que a lamina: dedo nao tem a precisao do mouse */
  const [hitGeometry] = useState(() => new THREE.IcosahedronGeometry(1, 1));
  const [hitMaterial] = useState(() => new THREE.MeshBasicMaterial());
  const hitRadius = isMobile ? 0.34 : 0.24;

  useEffect(() => {
    const mesh = meshRef.current;
    const hit = hitRef.current;
    if (!mesh || !hit) return;

    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const read = new Set(readIndices);

    leaves.forEach((leaf, index) => {
      const hovered = hoveredIndex === index;
      const scale = hiddenIndex === index ? 0 : hovered ? 1.18 : 1;
      mesh.setMatrixAt(index, composePlantMatrix(leaf, scale, matrix));
      const style = styles[index % Math.max(1, styles.length)];
      if (style) leafCanopyColor(style.hue, color);
      if (read.has(index)) color.lerp(READ_TONE, 0.62);
      if (hovered) color.lerp(HOVER_TONE, 0.45);
      mesh.setColorAt(index, color);

      matrix.makeScale(hitRadius, hitRadius, hitRadius);
      matrix.setPosition(
        leaf.position.x + leaf.direction.x * 0.16,
        leaf.position.y + leaf.direction.y * 0.16,
        leaf.position.z + leaf.direction.z * 0.16,
      );
      hit.setMatrixAt(index, matrix);
    });

    mesh.count = leaves.length;
    hit.count = leaves.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    hit.computeBoundingSphere();
  }, [hiddenIndex, hitRadius, hoveredIndex, leaves, readIndices, styles]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(
    () => () => {
      assets.leaf.material.dispose();
      assets.leaf.depthMaterial.dispose();
      assets.detail?.dispose();
      assets.halo?.dispose();
      hitGeometry.dispose();
      hitMaterial.dispose();
    },
    [assets, hitGeometry, hitMaterial],
  );

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    const sway = reduceMotion ? 0 : windStrength * BRANCH_SWAY_GAIN;
    const { uniforms } = assets.leaf;
    uniforms.uTime.value = time;
    uniforms.uWind.value = windStrength * (reduceMotion ? 0.2 : 0.55);
    uniforms.uSway.value = sway;
    // a folha com mensagem guarda um pouco de luz propria quando escurece
    assets.leaf.material.emissiveIntensity = 0.4 + ATMOSPHERE.leafEmissiveBoost * 2.2;

    // halos pulsam devagar, acompanham o galho e somem enquanto a folha voa
    const base = 0.42 + ATMOSPHERE.leafEmissiveBoost * 0.45;
    haloRefs.current.forEach((sprite, index) => {
      const leaf = leaves[index];
      if (!sprite || !leaf) return;

      windFieldAt(leaf.position.x, leaf.position.y, leaf.position.z, time, sway, offset.current);
      sprite.position.copy(leaf.position).addScaledVector(leaf.direction, 0.16).add(offset.current);

      const hidden = hiddenIndex === index;
      const pulse = reduceMotion ? 0.9 : 0.82 + Math.sin(time * 1.15 + index * 1.9) * 0.18;
      const hover = hoveredIndex === index ? 1.45 : 1;
      const opacity = hidden ? 0 : base * pulse * hover;
      const scale = hidden ? 0 : (0.72 + ATMOSPHERE.leafEmissiveBoost * 0.35) * pulse * hover;

      const material = sprite.material;
      const rate = material.opacity > opacity ? 0.18 : 0.06;
      material.opacity = THREE.MathUtils.lerp(material.opacity, opacity, rate);
      sprite.scale.setScalar(THREE.MathUtils.lerp(sprite.scale.x, scale, rate));
    });
  });

  const size = Math.max(1, leaves.length);

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[geometry, assets.leaf.material, size]}
        customDepthMaterial={assets.leaf.depthMaterial}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      />

      <instancedMesh
        ref={hitRef}
        args={[hitGeometry, hitMaterial, size]}
        visible={false}
        onPointerOver={(event) => {
          event.stopPropagation();
          if (event.instanceId !== undefined) onHover(event.instanceId);
        }}
        onPointerOut={(event) => {
          event.stopPropagation();
          onHover(null);
        }}
        onClick={(event) => {
          event.stopPropagation();
          if (event.instanceId === undefined || event.instanceId === hiddenIndex) return;
          onSelect(event.instanceId);
        }}
      />

      {assets.halo
        ? leaves.map((leaf, index) => (
            <sprite
              key={`halo-${index}`}
              ref={(sprite) => {
                haloRefs.current[index] = sprite;
              }}
              position={leaf.position}
              raycast={() => null}
            >
              <spriteMaterial
                map={assets.halo}
                transparent
                depthWrite={false}
                {...GLOW_BLENDING}
                opacity={0.4}
              />
            </sprite>
          ))
        : null}
    </group>
  );
}
