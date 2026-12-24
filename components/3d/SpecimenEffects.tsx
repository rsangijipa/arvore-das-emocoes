"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { createRain } from "@/components/3d/Cordyline";
import { createRandom } from "@/lib/environment/random";
import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";
import { BEDS } from "@/lib/garden/beds";
import { flowerPoints } from "@/lib/garden/effects";
import { useFocus } from "@/lib/garden/focus";
import { GREENHOUSE_BEDS } from "@/lib/garden/greenhouse";
import { specimenById } from "@/lib/garden/specimens";

/** Orvalho, polen, borrifo, abelhas e chuva sobre a planta aberta pela lupa. */

const DEW = 420;
const POLLEN = 140;
const MIST = 500;
const BEES = 5;
/** segundos que dura um borrifo */
const SPRAY = 2.6;

function cloud(count: number, color: string, size: number, additive: boolean, striped = false) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const material = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  // ponto redondo em vez do quadrado padrao; a abelha ganha listras
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      if (length(gl_PointCoord - 0.5) > 0.5) discard;
      ${striped ? "if (fract(gl_PointCoord.x * 2.5) > 0.55) diffuseColor.rgb *= 0.08;" : ""}`,
    );
  };
  material.customProgramCacheKey = () => (striped ? "bee-v1" : "dot-v1");
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  points.raycast = () => null;
  return points;
}

function build(id: string, count: number, seed: number) {
  const specimen = specimenById(id)!;
  const bed = [...BEDS, ...GREENHOUSE_BEDS].find((entry) => entry.id === id);
  const random = createRandom(seed ^ 0x1234567);
  const base = Math.max(terrainHeight(specimen.x, specimen.z), WATER_LEVEL);
  const tops = bed
    ? flowerPoints(bed, bed.lift ? Math.max(14, Math.round(count / 2)) : count, seed, DEW)
    : Array.from({ length: DEW }, () => new THREE.Vector3(specimen.x, base + 0.05, specimen.z));
  const seeds = Array.from({ length: MIST }, () => [random(), random(), random()]);

  const dew = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshPhysicalMaterial({ color: "#eaf6ff", roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.55, envMapIntensity: 2 }),
    DEW,
  );
  const matrix = new THREE.Matrix4();
  tops.forEach((point, i) => {
    const size = 0.003 + random() * 0.004;
    dew.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(point));
  });
  dew.frustumCulled = false;
  dew.visible = false;
  dew.raycast = () => null;

  const pollen = cloud(POLLEN, "#ffd45c", 0.018, true);
  const mist = cloud(MIST, "#e8f4ff", 0.012, false);
  const bees = cloud(BEES, "#f2b705", 0.045, false, true);

  const rain = createRain();
  rain.position.set(specimen.x, base, specimen.z);

  const group = new THREE.Group();
  group.add(dew, pollen, mist, bees, rain);
  return { specimen, base, tops, seeds, group, dew, pollen, mist, bees, rain };
}

export function SpecimenEffects({ count, seed }: { count: number; seed: number }) {
  const focus = useFocus((state) => state.focus);
  // a cordyline tem as proprias gotas e chuva
  const scene = useMemo(() => (focus && focus !== "cordyline" ? build(focus, count, seed) : null), [count, focus, seed]);
  const spray = useRef({ seen: useFocus.getState().pulses.mist, at: -100 });

  useEffect(
    () => () => {
      scene?.group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.geometry) return;
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      });
    },
    [scene],
  );

  useFrame(({ clock }) => {
    if (!scene) return;
    const time = clock.elapsedTime;
    const { on, pulses } = useFocus.getState();
    const { specimen, base, tops, seeds, dew, pollen, mist, bees, rain } = scene;

    if (pulses.mist !== spray.current.seen) spray.current = { seen: pulses.mist, at: time };
    const age = time - spray.current.at;
    // o vento forte sacode as gotas
    dew.visible = Boolean(on.dew) && !on.breeze && (age > SPRAY * 0.6 || age < 0);

    mist.visible = age >= 0 && age < SPRAY;
    if (mist.visible) {
      const position = mist.geometry.getAttribute("position") as THREE.BufferAttribute;
      seeds.forEach(([a, b, c], i) => {
        const radius = Math.sqrt(a) * specimen.radius;
        const fall = Math.max(0, age - c * 1.2) * 0.5;
        position.setXYZ(i, specimen.x + Math.cos(b * 6.283) * radius, base + specimen.height + 0.45 - fall, specimen.z + Math.sin(b * 6.283) * radius);
      });
      position.needsUpdate = true;
    }

    pollen.visible = Boolean(on.pollen);
    if (pollen.visible) {
      const position = pollen.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < POLLEN; i += 1) {
        const [a, b, c] = seeds[i];
        const from = tops[i];
        const life = (time * (0.08 + a * 0.08) + b) % 1;
        position.setXYZ(i, from.x + Math.sin(time * 0.9 + c * 9) * 0.08 * life, from.y + life * 0.45, from.z + Math.cos(time * 0.7 + a * 9) * 0.08 * life);
      }
      position.needsUpdate = true;
    }

    // abelhas: de flor em flor, em arco
    bees.visible = Boolean(on.pollinate);
    if (bees.visible) {
      const position = bees.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < BEES; i += 1) {
        const turn = time * 0.55 + i * 0.37;
        const hop = Math.floor(turn);
        const t = turn - hop;
        const from = tops[(hop * 37 + i * 71) % tops.length];
        const to = tops[((hop + 1) * 37 + i * 71) % tops.length];
        // pousa um instante antes de decolar
        const flight = Math.min(1, Math.max(0, (t - 0.25) / 0.75));
        const glide = flight * flight * (3 - 2 * flight);
        position.setXYZ(
          i,
          THREE.MathUtils.lerp(from.x, to.x, glide) + Math.sin(time * 31 + i) * 0.006,
          THREE.MathUtils.lerp(from.y, to.y, glide) + Math.sin(flight * Math.PI) * 0.16 + 0.03,
          THREE.MathUtils.lerp(from.z, to.z, glide) + Math.cos(time * 27 + i) * 0.006,
        );
      }
      position.needsUpdate = true;
    }

    rain.visible = Boolean(on.rain);
    if (rain.visible) (rain.material as THREE.ShaderMaterial).uniforms.uTime.value = time;
  });

  return scene ? <primitive object={scene.group} dispose={null} /> : null;
}
