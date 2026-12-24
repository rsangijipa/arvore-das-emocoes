"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { CABIN_GLSL, TRAIL_GLSL } from "@/lib/environment/landmarks";
import { MEADOW_GLSL } from "@/lib/environment/meadow.glsl";
import { buildTerrainGeometry, WATER_LEVEL } from "@/lib/environment/terrain";
import { REFLECTED_MASK } from "@/lib/environment/waterReflection";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import type { QualityConfig } from "@/types/performance";

type TerrainProps = {
  surfaces: SurfaceTextures;
  terrain: QualityConfig["terrain"];
  receiveShadow: boolean;
  crownRadius: number;
};

/**
 * Chao, morros e montanhas numa malha so. O material mistura quatro superficies
 * (relva, terra, rocha, neve) por inclinacao, altitude e umidade, com amostras em
 * duas escalas para nao denunciar a repeticao da textura.
 */
export function Terrain({ surfaces, terrain, receiveShadow, crownRadius }: TerrainProps) {
  const geometry = useMemo(() => buildTerrainGeometry(terrain), [terrain]);
  const uniforms = useMemo(() => ({ uCrown: { value: 2.5 } }), []);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });

    mat.onBeforeCompile = (shader) => {
      attachAtmosphere(shader);
      Object.assign(shader.uniforms, uniforms, {
        uMeadow: { value: surfaces.meadowColor },
        uSoil: { value: surfaces.soilColor },
        uSlope: { value: surfaces.groundSlope },
        uRock: { value: surfaces.rockColor },
        uRockSlope: { value: surfaces.rockSlope },
      });

      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aForest;\nvarying float vForest;\nvarying vec3 vGroundNormal;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvForest = aForest;\nvGroundNormal = normal;");

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying float vForest;
          varying vec3 vGroundNormal;
          uniform sampler2D uMeadow;
          uniform sampler2D uSoil;
          uniform sampler2D uSlope;
          uniform sampler2D uRock;
          uniform sampler2D uRockSlope;
          uniform float uCrown;
          ${MEADOW_GLSL}
          ${TRAIL_GLSL}
          ${CABIN_GLSL}
          vec3 cragHash(vec3 p) {
            uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u);
            uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
            n ^= n >> 15u;
            return vec3(n * uvec3(1u, 3812015801u, 2798796415u)) * (2.0 / 4294967295.0) - 1.0;
          }
          /**
           * Ruido de gradiente em volume com a derivada exata: xyz = inclinacao, w = valor
           * em torno de zero. O ruido de valor, mais barato, desenhava tijolos na parede.
           */
          vec4 cragNoise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = p - i;
            vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
            vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
            vec3 ga = cragHash(i);
            vec3 gb = cragHash(i + vec3(1.0, 0.0, 0.0));
            vec3 gc = cragHash(i + vec3(0.0, 1.0, 0.0));
            vec3 gd = cragHash(i + vec3(1.0, 1.0, 0.0));
            vec3 ge = cragHash(i + vec3(0.0, 0.0, 1.0));
            vec3 gf = cragHash(i + vec3(1.0, 0.0, 1.0));
            vec3 gg = cragHash(i + vec3(0.0, 1.0, 1.0));
            vec3 gh = cragHash(i + vec3(1.0));
            float a = dot(ga, f);
            float b = dot(gb, f - vec3(1.0, 0.0, 0.0));
            float c = dot(gc, f - vec3(0.0, 1.0, 0.0));
            float d = dot(gd, f - vec3(1.0, 1.0, 0.0));
            float e = dot(ge, f - vec3(0.0, 0.0, 1.0));
            float g = dot(gf, f - vec3(1.0, 0.0, 1.0));
            float h = dot(gg, f - vec3(0.0, 1.0, 1.0));
            float k = dot(gh, f - vec3(1.0));
            float value = mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
            vec3 slope = mix(mix(mix(ga, gb, u.x), mix(gc, gd, u.x), u.y), mix(mix(ge, gf, u.x), mix(gg, gh, u.x), u.y), u.z);
            slope += du * vec3(
              mix(mix(b - a, d - c, u.y), mix(g - e, k - h, u.y), u.z),
              mix(mix(c - a, d - b, u.x), mix(h - e, k - g, u.x), u.z),
              mix(mix(e - a, g - b, u.x), mix(h - c, k - d, u.x), u.y)
            );
            return vec4(slope, value) * 1.7;
          }
          /**
           * Relevo da escarpa: xyz = inclinacao, w = altura em 0..1. Cristas dentro de
           * cristas, medidas em volume para a parede ingreme nao escorrer. Cada oitava
           * some quando passa a caber em um pixel; dali em diante so faria chiado.
           */
          const mat3 CRAG_TURN = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
          vec4 cragRelief(vec3 p, float pixel) {
            vec3 q = CRAG_TURN * p;
            vec3 slope = vec3(0.0);
            float frequency = 0.034;
            float total = 0.0;
            float weight = 0.0;
            float amplitude = 1.0;
            float carry = 1.0;
            for (int i = 0; i < CRAG_OCTAVES; i += 1) {
              float seen = 1.0 - smoothstep(0.17, 0.55, pixel * frequency);
              vec4 n = cragNoise(q * frequency + float(i) * 17.3);
              // crista arredondada na largura de um pixel: gume vivo sem serrilhado
              float side = n.w;
              float blunt = sqrt(side * side + 0.005 + 3.0 * pixel * pixel * frequency * frequency);
              float ridge = max(0.0, 1.0 - blunt);
              float gain = amplitude * carry * seen;
              total += mix(0.4, ridge * ridge, seen * carry) * amplitude;
              slope += -2.0 * ridge * (side / blunt) * n.xyz * frequency * gain;
              weight += amplitude;
              // a crista quebra em cristas menores; o fundo da grota fica liso
              carry = clamp(0.35 + ridge * 0.9, 0.0, 1.0);
              frequency *= 2.17;
              amplitude *= 0.56;
            }
            return vec4(slope * CRAG_TURN, total / weight);
          }
          /** seixos soltos: x = altura, y = tom; duas pedras vizinhas nunca iguais */
          vec2 pebbles(vec2 p) {
            vec2 cell = floor(p);
            vec2 best = vec2(0.0);
            for (int y = -1; y <= 1; y += 1) {
              for (int x = -1; x <= 1; x += 1) {
                vec2 at = cell + vec2(x, y);
                float id = liveHash(at);
                vec2 d = p - at - 0.25 - 0.5 * vec2(id, liveHash(at + 41.0));
                float size = 0.22 + 0.36 * liveHash(at + 97.0);
                d.x *= 0.7 + 0.5 * id;
                float dome = 1.0 - dot(d, d) / (size * size);
                if (dome > best.x) best = vec2(dome, id);
              }
            }
            return vec2(sqrt(best.x), best.y);
          }
          vec2 groundTilt = vec2(0.0);
          vec3 groundBump = vec3(0.0);
          float groundRough = 1.0;`,
        )
        .replace(
          "#include <map_fragment>",
          `
          vec2 xz = vAtmosphereWorld.xz;
          float altitude = vAtmosphereWorld.y;
          float eyeDistance = length(vAtmosphereWorld - cameraPosition);
          float radius = length(xz);
          float pixel = sqrt(length(dFdx(vAtmosphereWorld)) * length(dFdy(vAtmosphereWorld)));
          float farBlend = smoothstep(9.0, 42.0, eyeDistance);
          vec2 turned = mat2(0.809, 0.588, -0.588, 0.809) * xz;

          // relva
          vec4 blades = mix(texture2D(uMeadow, xz * 0.42), texture2D(uMeadow, turned * 0.131), 0.28 + farBlend * 0.5);
          vec3 tint = meadowTint(xz);
          vec3 relief = blades.rgb / vec3(0.088, 0.142, 0.033);
          vec3 ground = tint * mix(relief, vec3(1.0), 0.25 + farBlend * 0.45) * (0.86 + 0.14 * farBlend);
          vec2 tilt = (texture2D(uSlope, xz * 0.42).rg * 2.0 - 1.0) * 0.9 * (1.0 - farBlend * 0.75);

          // de perto: uma segunda escala de relva e terra, para o chao nao virar mancha
          float nearBlend = 1.0 - smoothstep(5.0, 8.0, eyeDistance);
          if (nearBlend > 0.0) {
            vec4 fineBlades = texture2D(uMeadow, turned * 1.9);
            vec4 fineSoil = texture2D(uSoil, xz * 1.9);
            float grain = fineBlades.g / 0.142;
            ground *= mix(1.0, clamp(0.45 + 0.55 * grain, 0.55, 1.6) * (0.82 + 0.36 * fineSoil.a), nearBlend);
            tilt += (texture2D(uSlope, turned * 1.9).rg * 2.0 - 1.0) * 0.6 * nearBlend;
          }

          // meio do campo: moitas e depressoes que a textura ja nao mostra a essa distancia
          float midField = smoothstep(9.0, 26.0, eyeDistance) * (1.0 - smoothstep(0.35, 1.1, pixel));
          if (midField > 0.01) {
            float clumps = liveNoise(xz * 1.25) * 0.6 + liveNoise(turned * 3.1) * 0.4;
            float fine = liveNoise(xz * 9.0) * (1.0 - smoothstep(0.04, 0.12, pixel));
            ground *= mix(1.0, 0.52 + 0.78 * clumps + 0.24 * fine, midField);
            tilt += (vec2(liveNoise(xz * 1.25 + vec2(0.35, 0.0)), liveNoise(xz * 1.25 + vec2(0.0, 0.35))) - liveNoise(xz * 1.25)) * -0.28 * midField;
          }

          // terra, raizes e folhas secas ao pe da arvore
          vec4 soil = texture2D(uSoil, xz * 0.55);
          float earth = bareEarth(xz);
          float earthMask = smoothstep(0.32, 0.68, earth + (soil.a - blades.a) * 0.45);
          // musgo invade a sombra entre a terra e o capim
          float moss = smoothstep(0.35, 0.7, liveFbm(xz * 2.1 + 9.0)) * earth;
          vec3 soilColor = mix(soil.rgb * 1.15, vec3(0.072, 0.105, 0.022) * (0.55 + soil.a), moss * 0.7);
          ground = mix(ground, soilColor, earthMask);
          tilt = mix(tilt, (texture2D(uSlope, xz * 0.55).ba * 2.0 - 1.0) * 0.75, earthMask);

          // trilha de terra batida: bordas comidas pelo capim, duas rodeiras no meio
          float trail = trailDistance(xz) + (liveFbm(xz * 1.7 + 5.0) - 0.5) * 0.55;
          float trailMask = smoothstep(0.62, 0.30, trail - (soil.a - blades.a) * 0.22) * smoothstep(23.5, 20.5, -xz.y) * smoothstep(-30.0, -14.0, -xz.y);
          trailMask = max(trailMask, smoothstep(0.62, 0.30, branchDistance(xz) + (liveFbm(xz * 1.7 + 5.0) - 0.5) * 0.55));
          vec3 packed = mix(soil.rgb * 1.25, vec3(0.215, 0.165, 0.110), 0.45) * (0.72 + 0.5 * liveNoise(xz * 9.0) * liveNoise(xz * 2.3));
          packed *= mix(0.82, 1.0, smoothstep(0.05, 0.2, abs(trail - 0.12)));
          ground = mix(ground, packed, trailMask * 0.9);
          tilt = mix(tilt, (texture2D(uSlope, xz * 0.55).ba * 2.0 - 1.0) * 0.5, trailMask);

          // em volta da cabana: chao pisado e a sombra que assenta a casa no terreno
          float hut = cabinDistance(xz);
          ground = mix(packed, ground, smoothstep(0.3, 1.5, hut + (liveNoise(xz * 1.3) - 0.5) * 1.1));
          ground *= mix(0.34, 1.0, smoothstep(0.0, 1.35, hut));

          // margem do lago: areia molhada escurece e brilha
          float above = altitude - (${WATER_LEVEL.toFixed(2)});
          float shoreNoise = liveFbm(xz * 0.8) * 0.28 + (liveNoise(xz * 3.4) - 0.5) * 0.16;
          float sand = smoothstep(0.42 + shoreNoise, 0.10 + shoreNoise * 0.5, above) * smoothstep(80.0, 60.0, radius);
          float wet = smoothstep(0.16, 0.0, above) * sand;
          vec3 sandColor = mix(vec3(0.33, 0.275, 0.19), vec3(0.21, 0.19, 0.15), soil.a) * (0.75 + 0.5 * soil.a);
          if (sand > 0.01) {
            // seixos: graudos junto da agua, miudos subindo a margem
            vec2 stones = pebbles(xz * 4.6);
            vec2 gravel = pebbles(turned * 11.0);
            float stoneBand = smoothstep(0.34, 0.06, above) * smoothstep(0.42, 0.62, liveNoise(xz * 0.7) + 0.24);
            float stoneMask = smoothstep(0.05, 0.3, stones.x) * stoneBand * (1.0 - smoothstep(0.1, 0.3, pixel));
            float gravelMask = smoothstep(0.05, 0.35, gravel.x) * 0.75 * (1.0 - smoothstep(0.04, 0.12, pixel));
            vec3 gravelColor = mix(vec3(0.16, 0.15, 0.135), vec3(0.36, 0.32, 0.27), gravel.y);
            vec3 stoneColor = mix(vec3(0.12, 0.125, 0.13), vec3(0.34, 0.31, 0.275), stones.y);
            sandColor = mix(sandColor, gravelColor * (0.45 + 0.65 * gravel.x), gravelMask);
            sandColor = mix(sandColor * mix(1.0, 0.6, stoneBand * 0.6), stoneColor * (0.4 + 0.7 * stones.x), stoneMask);
            vec2 lump = vec2(dFdx(stones.x * stoneMask), dFdy(stones.x * stoneMask));
            tilt += clamp(lump, -0.3, 0.3) * sand;
          }
          ground = mix(ground, sandColor * mix(1.0, 0.42, wet), sand);
          groundRough = mix(1.0, 0.38, wet);

          // bosque: o chao sob as copas distantes e escuro e quase continuo
          vec3 canopy = vec3(0.030, 0.062, 0.018) * (0.65 + 0.8 * liveFbm(xz * 0.22));
          ground = mix(ground, canopy, vForest * smoothstep(24.0, 60.0, radius) * 0.86);

          // rocha e neve
          float steep = 1.0 - normalize(vGroundNormal).y;
          float ragged = liveFbm(xz * 0.055);
          float rockMask = smoothstep(0.16, 0.36, steep + (ragged - 0.5) * 0.24) * smoothstep(16.0, 40.0, altitude + ragged * 14.0);
          // rocha projetada pelos tres eixos: na parede ingreme a textura nao estica
          vec3 rockAxis = pow(abs(normalize(vGroundNormal)), vec3(4.0));
          rockAxis /= rockAxis.x + rockAxis.y + rockAxis.z;
          vec3 rockAt = vAtmosphereWorld * 0.083;
          vec4 rock = texture2D(uRock, rockAt.zy) * rockAxis.x + texture2D(uRock, rockAt.xz) * rockAxis.y + texture2D(uRock, rockAt.xy) * rockAxis.z;
          rock = mix(rock, texture2D(uRock, vec2(turned.x, altitude * 1.6) * 0.017), 0.35);
          float crag = 0.5;
          if (rockMask > 0.002) {
            // escarpas: cristas de ruido dao o relevo grande que a malha nao tem
            vec4 relief3 = cragRelief(vAtmosphereWorld, pixel);
            crag = relief3.w;
            groundBump = relief3.xyz * -3.4 * rockMask;
            tilt *= 1.0 - rockMask;
          }
          // camadas de sedimento, entortadas e interrompidas, so na parede ingreme
          float bed = altitude * 0.42 + liveFbm(xz * 0.018) * 16.0 + crag * 2.5;
          float strata = liveNoise(vec2(bed, 3.0)) * 0.65 + liveNoise(vec2(bed * 3.3, 9.0)) * 0.35;
          vec3 stone = mix(rock.rgb, vec3(0.185, 0.178, 0.168), 0.38) * vec3(0.88, 0.94, 1.05) * (0.34 + 1.35 * crag);
          stone *= mix(vec3(1.0), mix(vec3(0.70, 0.74, 0.82), vec3(1.24, 1.16, 1.04), strata), smoothstep(0.22, 0.5, steep) * 0.75);
          ground = mix(ground, stone, rockMask);
          // a neve segura nas grotas e descola das cristas: o limite acompanha o relevo
          float drift = altitude + ragged * 34.0 - 8.0 - (crag - 0.45) * 26.0 * rockMask;
          // na cordilheira do fundo a linha da neve sobe com a altura dos picos
          float snowLine = mix(60.0, 118.0, smoothstep(420.0, 720.0, radius));
          // a neve pousa nos patamares do relevo fino e deixa a parede exposta
          vec3 ledge = normalize(vGroundNormal);
          ledge = normalize(ledge + groundBump - ledge * dot(groundBump, ledge));
          float snow = smoothstep(snowLine, snowLine + 14.0, drift) * smoothstep(0.60, 0.42, mix(steep, 1.0 - ledge.y, 0.62) + (rock.a - 0.5) * 0.2);
          float powder = liveFbm(xz * 0.021 + altitude * 0.013);
          ground = mix(ground, mix(vec3(0.70, 0.77, 0.88), vec3(0.88, 0.90, 0.93), powder), snow);
          tilt *= 1.0 - snow * 0.45;
          groundBump *= 1.0 - snow * 0.6;

          // oclusao larga sob a copa: a sombra projetada cuida do detalhe
          ground *= mix(0.7, 1.0, smoothstep(0.15, uCrown * 0.7, radius));

          diffuseColor.rgb = ground;
          groundTilt = tilt;`,
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = groundRough;")
        .replace(
          "#include <normal_fragment_maps>",
          `vec3 plainNormal = normalize(vGroundNormal);
          vec3 tiltedNormal = normalize(plainNormal + vec3(groundTilt.x, 0.0, groundTilt.y) + groundBump - plainNormal * dot(groundBump, plainNormal));
          normal = normalize((viewMatrix * vec4(tiltedNormal, 0.0)).xyz);`,
        );
    };
    mat.defines = { ...mat.defines, CRAG_OCTAVES: terrain.crag };
    mat.customProgramCacheKey = () => "terrain-v11";
    return mat;
  }, [surfaces, terrain.crag, uniforms]);

  useEffect(() => {
    uniforms.uCrown.value = crownRadius;
  }, [crownRadius, uniforms]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh
      geometry={geometry}
      material={material}
      layers-mask={REFLECTED_MASK}
      receiveShadow={receiveShadow}
      raycast={() => null}
    />
  );
}
