"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { Meshes } from "@/components/3d/scene/Meshes";
import { createWoodMaterial } from "@/lib/environment/carpentry";
import { instances, lampGlow, plantInstances } from "@/lib/environment/instances";
import { BOAT, PIER } from "@/lib/environment/landmarks";
import { createPlantMaterial } from "@/lib/environment/plantMaterial";
import {
  cabinPoint,
  createBenchGeometry,
  createBoatGeometry,
  createCabin,
  createLanternFrame,
  createPierGeometry,
  lanternPosition,
} from "@/lib/environment/shoreGeometry";
import { WATER_LEVEL } from "@/lib/environment/terrain";
import {
  createLilyFlower,
  createLilyPad,
  createReedClump,
  createSwanGeometry,
  scatterLilies,
  scatterReeds,
} from "@/lib/environment/waterPlants";
import { REFLECTED_MASK } from "@/lib/environment/waterReflection";
import { createVictoriaPad, scatterVictorias } from "@/lib/garden/victoria";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { GLOW_BLENDING } from "@/lib/graphics/glow";

type ShoreProps = {
  reeds: number;
  lilies: number;
  /** 0 = parado, 1 = brisa normal */
  breeze: number;
  /** falso no modo minimo: barco imovel e lago sem cisnes */
  animate: boolean;
};

const HALO_VERTEX = /* glsl */ `
uniform float uFlat;
varying vec2 vHalo;
void main() {
  vHalo = position.xy * 2.0;
  vec4 center = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float size = length(modelMatrix[0].xyz);
  // no ar o brilho encara a camera; no piso do pier ele fica deitado
  vec4 facing = viewMatrix * center + vec4(position.xy * size, 0.0, 0.0);
  vec4 lying = viewMatrix * (center + vec4(position.x, 0.0, position.y, 0.0) * size);
  gl_Position = projectionMatrix * mix(facing, lying, uFlat);
}
`;

const HALO_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uGlow;
varying vec2 vHalo;
void main() {
  float r = length(vHalo);
  float a = pow(max(0.0, 1.0 - r), 2.4) * uGlow;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uColor * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function createHalo(size: number, strength: number, flat: boolean) {
  const material = new THREE.ShaderMaterial({
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color("#FF9B3D").multiplyScalar(strength) },
      uGlow: { value: 0 },
      uFlat: { value: flat ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...GLOW_BLENDING,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.scale.setScalar(size);
  mesh.layers.mask = REFLECTED_MASK;
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.raycast = () => null;
  return mesh;
}

/** luz quente atras de vidro: janelas da cabana e chama do lampiao */
function createGlass(color: THREE.ColorRepresentation) {
  const material = new THREE.MeshStandardMaterial({ color, emissive: "#FF9A3C", emissiveIntensity: 0, roughness: 0.18 });
  material.onBeforeCompile = attachAtmosphere;
  return material;
}

function build() {
  const cabin = createCabin();
  const wood = createWoodMaterial({ wetLine: WATER_LEVEL });
  const painted = createWoodMaterial({ wetLine: WATER_LEVEL - 0.3 });
  const glass = createGlass("#2B3640");
  const flame = createGlass("#FFE2B0");
  const lamp = lanternPosition();

  // so o banco esta ao alcance do mapa de sombras; a sombra dos outros sairia cortada
  const solid = (geometry: THREE.BufferGeometry, material: THREE.Material, shadow = false) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    mesh.layers.mask = REFLECTED_MASK;
    mesh.raycast = () => null;
    return mesh;
  };

  const frame = solid(createLanternFrame(), wood);
  const wick = solid(new THREE.SphereGeometry(0.052, 12, 10).scale(1, 1.5, 1), flame);
  const halo = createHalo(2.3, 0.4, false);
  const pool = createHalo(3.4, 0.36, true);
  for (const mesh of [frame, wick, halo]) mesh.position.copy(lamp);
  pool.position.set(lamp.x, PIER.deck + 0.05, lamp.z);

  // um passo a frente da varanda: atravessando a parede, o brilho sairia cortado
  const cabinHalo = createHalo(8, 0.12, false);
  cabinHalo.position.copy(cabinPoint(0, 1.3, 5.4));

  return {
    boat: solid(createBoatGeometry(), painted),
    still: [
      solid(createPierGeometry(), wood),
      solid(createBenchGeometry(), wood, true),
      solid(cabin.wood, wood),
      solid(cabin.panes, glass),
      frame,
      wick,
      halo,
      pool,
      cabinHalo,
    ],
    halos: [halo, pool, cabinHalo],
    materials: { wood, painted, glass, flame },
  };
}

const SWANS = [
  { phase: 0, scale: 1.12 },
  { phase: 0.34, scale: 1 },
  { phase: 3.6, scale: 1.05 },
];

/** volta lenta pelo meio do lago; o casal nada junto, o terceiro do outro lado */
function swanAt(phase: number, time: number, target: THREE.Vector3) {
  const t = time * 0.028 + phase;
  return target.set(
    15.2 + Math.cos(t) * (7.4 + Math.sin(t * 2.3) * 0.8),
    WATER_LEVEL + Math.sin(time * 0.9 + phase * 9) * 0.008,
    -34.2 + Math.sin(t) * (3.9 + Math.cos(t * 1.7) * 0.5),
  );
}

/** Margem do lago: pier com lampiao, barco, banco, cabana, juncos, ninfeias e cisnes. */
export function Shore({ reeds, lilies, breeze, animate }: ShoreProps) {
  const [props] = useState(build);
  const [plants] = useState(() => {
    const petal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide });
    petal.onBeforeCompile = attachAtmosphere;
    // a folha boia rente a agua: sem isto as duas brigam pelo mesmo pixel ao longe
    petal.polygonOffset = true;
    petal.polygonOffsetFactor = -2;
    petal.polygonOffsetUnits = -40;
    const feather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    feather.onBeforeCompile = attachAtmosphere;
    return { reed: createPlantMaterial({ meadow: false, glow: "#D8E08A", roughness: 0.75 }), petal, feather };
  });
  const boatRef = useRef<THREE.Group>(null);

  const growth = useMemo(() => {
    const spots = scatterLilies(lilies);
    const reflected = { reflected: true };
    const victorias = scatterVictorias(9, 7);
    const pose = new THREE.Object3D();
    const place = (x: number, z: number, y: number, turn: number, size: number) => {
      pose.position.set(x, y, z);
      pose.rotation.set(0, turn, 0);
      pose.scale.setScalar(size);
      pose.updateMatrix();
      return pose.matrix.clone();
    };
    return [
      instances(createVictoriaPad(), plants.petal, victorias.map((p) => place(p.x, p.z, WATER_LEVEL + 0.012, p.turn, p.radius)), reflected),
      // uma flor grande a cada tres folhas, ao lado da borda
      instances(createLilyFlower(), plants.petal, victorias.filter((_, i) => i % 3 === 0).map((p) => place(p.x + p.radius * 0.7, p.z + p.radius * 0.6, WATER_LEVEL + 0.04, p.turn, 0.34)), reflected),
      plantInstances(createReedClump(9), plants.reed.material, scatterReeds(reeds), reflected),
      instances(createLilyPad(), plants.petal, spots.pads, reflected),
      instances(createLilyFlower(), plants.petal, spots.flowers, reflected),
    ];
  }, [lilies, plants, reeds]);

  const swans = useMemo(() => {
    if (!animate) return null;
    const mesh = instances(createSwanGeometry(), plants.feather, SWANS.map(() => new THREE.Matrix4()), { reflected: true });
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }, [animate, plants]);
  const flock = useMemo(() => (swans ? [swans] : []), [swans]);

  useEffect(
    () => () => {
      for (const mesh of [...props.still, props.boat]) mesh.geometry.dispose();
      for (const halo of props.halos) (halo.material as THREE.Material).dispose();
      Object.values(props.materials).forEach((material) => material.dispose());
    },
    [props],
  );
  useEffect(
    () => () => {
      plants.reed.material.dispose();
      plants.petal.dispose();
      plants.feather.dispose();
    },
    [plants],
  );

  const [scratch] = useState(() => ({
    at: new THREE.Vector3(),
    ahead: new THREE.Vector3(),
    dummy: new THREE.Object3D(),
  }));

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    const { uniforms } = plants.reed;
    if (breeze > 0) uniforms.uTime.value = time;
    uniforms.uGust.value = 0.25 + breeze * 0.9;
    uniforms.uReach.value = 400;

    // a chama oscila de leve e devagar; nunca pisca
    const flicker = animate ? 1 + Math.sin(time * 1.7) * 0.05 + Math.sin(time * 2.9 + 1) * 0.04 : 1;
    const glow = lampGlow() * flicker;
    props.materials.flame.emissiveIntensity = 0.05 + glow * 7;
    props.materials.glass.emissiveIntensity = glow * 2.6;
    for (const halo of props.halos) {
      (halo.material as THREE.ShaderMaterial).uniforms.uGlow.value = glow;
      halo.visible = glow > 0.01;
    }

    const boat = boatRef.current;
    if (boat && animate) {
      boat.position.y = WATER_LEVEL + Math.sin(time * 0.8) * 0.014;
      boat.rotation.set(Math.sin(time * 0.7) * 0.012, BOAT.heading + Math.sin(time * 0.21) * 0.05, Math.sin(time * 0.93 + 0.6) * 0.022);
    }

    if (swans) {
      const { at, ahead, dummy } = scratch;
      SWANS.forEach(({ phase, scale }, index) => {
        swanAt(phase, time, at);
        swanAt(phase, time + 0.5, ahead);
        dummy.position.copy(at);
        dummy.lookAt(ahead.setY(at.y));
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        swans.setMatrixAt(index, dummy.matrix);
      });
      swans.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      {props.still.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} dispose={null} />
      ))}
      <group ref={boatRef} position={[BOAT.x, WATER_LEVEL, BOAT.z]} rotation={[0, BOAT.heading, 0]}>
        <primitive object={props.boat} dispose={null} />
      </group>
      <Meshes meshes={growth} />
      <Meshes meshes={flock} />
    </>
  );
}
