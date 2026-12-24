"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { BOARDWALK, BRIDGE, STREAM, streamDistance } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { streamLevel, terrainHeight } from "@/lib/environment/terrain";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";

/** Riacho: agua corrente, pedras roladas e os fios da teia da trilha. */

function buildWater() {
  const curve = new THREE.CatmullRomCurve3(STREAM.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  const steps = 150;
  const across = 6;
  const position: number[] = [];
  const flow: number[] = [];
  const index: number[] = [];
  const length = curve.getLength();
  for (let i = 0; i <= steps; i += 1) {
    const point = curve.getPointAt(i / steps);
    const tangent = curve.getTangentAt(i / steps);
    for (let j = 0; j <= across; j += 1) {
      const side = (j / across) * 2 - 1;
      const x = point.x - tangent.z * side * 2;
      const z = point.z + tangent.x * side * 2;
      position.push(x, streamLevel(x, z) + 0.004, z);
      flow.push((i / steps) * length, side * 2, Math.max(0, streamLevel(x, z) - terrainHeight(x, z)));
      if (i < steps && j < across) {
        const a = i * (across + 1) + j;
        const b = a + across + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function createStreamMaterial(time: { value: number }) {
  const material = new THREE.MeshStandardMaterial({ color: "#26352c", roughness: 0.06, metalness: 0, transparent: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aFlow;\nvarying vec3 vFlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlow = aFlow;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vFlow;
        uniform float uTime;
        ${LIVE_NOISE_GLSL}
        // oitavas giradas entre si: a grade do ruido nao aparece na agua
        float ripple(vec2 p) {
          vec2 q = p - vec2(uTime * 0.7, 0.0);
          vec2 r = p - vec2(uTime * 0.95, sin(uTime * 0.2) * 0.1);
          return liveNoise(mat2(0.8, 0.6, -0.6, 0.8) * q * vec2(1.5, 1.9)) * 0.55
            + liveNoise(mat2(0.5, -0.87, 0.87, 0.5) * r * 3.7) * 0.3
            + liveNoise(mat2(0.93, 0.37, -0.37, 0.93) * r * 8.3) * 0.1;
        }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `float here = ripple(vFlow.xy);
        vec2 slope = vec2(ripple(vFlow.xy + vec2(0.05, 0.0)) - here, ripple(vFlow.xy + vec2(0.0, 0.05)) - here);
        normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x * 0.9, 1.0, -slope.y * 0.9)), 0.0)).xyz);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `// espuma na beira rasa e onde a corrente quebra
        float edge = smoothstep(0.14, 0.02, vFlow.z) * smoothstep(0.45, 0.7, here);
        outgoingLight += vec3(0.55, 0.6, 0.6) * edge * 0.6;
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
        diffuseColor.a = smoothstep(0.0, 0.06, vFlow.z) * clamp(0.42 + vFlow.z * 0.9 + rim * 0.5 + edge, 0.0, 0.96);
        #include <opaque_fragment>`,
      );
  };
  return material;
}

/** seixo: esfera amassada por ruido, achatada como pedra de rio */
function buildPebble(seed: number) {
  const random = createRandom(seed);
  const geometry = new THREE.IcosahedronGeometry(1, 4);
  const point = new THREE.Vector3();
  const bumps = Array.from({ length: 7 }, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize());
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i);
    let radius = 1;
    // cada direcao corta uma face: faz planos, e nao uma bola
    for (const bump of bumps) radius -= Math.max(0, point.dot(bump) - 0.62) * 0.7;
    position.setXYZ(i, point.x * radius, point.y * radius * 0.62, point.z * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildStones() {
  const random = createRandom(311);
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${LIVE_NOISE_GLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 stoneAt = vAtmosphereWorld;
        float grain = liveNoise(stoneAt.xz * 34.0 + stoneAt.y * 21.0) * 0.5 + liveNoise(stoneAt.xy * 90.0) * 0.3;
        float vein = smoothstep(0.46, 0.5, liveNoise(stoneAt.xz * 5.0 + stoneAt.y * 9.0)) * 0.18;
        diffuseColor.rgb *= 0.62 + grain * 0.8 + vein;
        // limo no topo, na sombra da mata
        float moss = smoothstep(0.45, 0.7, liveNoise(stoneAt.xz * 3.3)) * 0.6;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.1, 0.03), moss);`,
      );
  };
  const spots: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
  const quaternion = new THREE.Quaternion();
  const curve = new THREE.CatmullRomCurve3(STREAM.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  for (let i = 0; i < 900 && spots.length < 330; i += 1) {
    const point = curve.getPointAt(random() * 0.94);
    const x = point.x + (random() - 0.5) * 6;
    const z = point.z + (random() - 0.5) * 6;
    const away = streamDistance(x, z);
    if (away > 2.5 || Math.hypot(x - BRIDGE.x, z - BRIDGE.z) < 1.4) continue;
    if (Math.abs(x - BOARDWALK.x) < 1 && Math.abs(z - BOARDWALK.z) < BOARDWALK.half) continue;
    const big = random() < 0.13;
    const size = big ? 0.22 + random() * 0.32 : 0.05 + random() * 0.11;
    quaternion.setFromEuler(new THREE.Euler((random() - 0.5) * 0.5, random() * 6.283, (random() - 0.5) * 0.5));
    spots.push({
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(x, terrainHeight(x, z) + size * 0.12, z),
        quaternion,
        new THREE.Vector3(size * (0.8 + random() * 0.6), size * (0.7 + random() * 0.4), size),
      ),
      color: new THREE.Color().setHSL(0.07 + random() * 0.06, 0.05 + random() * 0.09, 0.2 + random() * 0.2),
    });
  }
  const moulds = 4;
  for (let mould = 0; mould < moulds; mould += 1) {
    const mine = spots.filter((_, i) => i % moulds === mould);
    const mesh = new THREE.InstancedMesh(buildPebble(71 + mould * 13), material, mine.length);
    mine.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    group.add(mesh);
  }
  return { group, material };
}

export function Stream({ animate }: { animate: boolean }) {
  const built = useMemo(() => {
    const time = { value: 0 };
    return { time, water: buildWater(), material: createStreamMaterial(time), stones: buildStones() };
  }, []);

  useEffect(
    () => () => {
      built.water.dispose();
      built.material.dispose();
      built.stones.material.dispose();
      for (const child of built.stones.group.children as THREE.InstancedMesh[]) {
        child.geometry.dispose();
        child.dispose();
      }
    },
    [built],
  );

  useFrame(({ camera, clock }) => {
    if (animate) built.time.value = clock.elapsedTime;
    // seixo nao se ve do outro lado do jardim
    built.stones.group.visible = streamDistance(camera.position.x, camera.position.z) < 32;
  });

  return (
    <>
      <mesh geometry={built.water} material={built.material} renderOrder={2} raycast={() => null} />
      <primitive object={built.stones.group} dispose={null} />
    </>
  );
}
