import * as THREE from "three";

import { POOL } from "@/lib/environment/landmarks";
import { MEADOW_GLSL } from "@/lib/environment/meadow.glsl";
import { ATMOSPHERE, ATMOSPHERE_GLSL } from "@/lib/graphics/atmosphere";

/**
 * Agua do lago.
 *
 * A cor vem de tres lugares: o reflexo plano (montanha, floresta, pier e ceu de
 * verdade, ver `WaterReflection`), o fundo visto pela agua rasa e o brilho do
 * astro. A brisa passa em faixas: onde ela encosta, o espelho se quebra e o
 * reflexo escorre na vertical; onde nao encosta, a agua fica lisa.
 */

const VERTEX = /* glsl */ `
attribute float aDepth;
uniform mat4 uMirrorMatrix;
varying float vDepth;
varying vec3 vWorld;
varying vec4 vMirror;
void main() {
  vDepth = aDepth;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vMirror = uMirrorMatrix * world;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
varying float vDepth;
varying vec3 vWorld;
varying vec4 vMirror;
uniform float uTime;
uniform sampler2D uMirror;
/** (x, z, instante, ligado) de cada toque na agua */
uniform vec4 uTouch[4];
/** (x, z, raio) da agua limpa em volta do tablado */
uniform vec3 uClear;
${MEADOW_GLSL}
${ATMOSPHERE_GLSL}

float waves(vec2 p) {
  return liveNoise(p * vec2(0.9, 1.5) + uTime * vec2(0.22, 0.16)) * 0.55
    + liveNoise(mat2(0.8, 0.6, -0.6, 0.8) * p * vec2(1.9, 3.1) - uTime * vec2(0.31, 0.24)) * 0.24
    + liveNoise(mat2(0.6, -0.8, 0.8, 0.6) * p * vec2(5.1, 6.7) + uTime * vec2(0.45, -0.38)) * 0.09;
}

/** aneis que abrem e somem: um peixe sobe, um inseto pousa. rg = inclinacao */
vec2 rings(vec2 p) {
  vec2 tilt = vec2(0.0);
  for (int i = 0; i < 3; i += 1) {
    float clock = uTime / 9.0 + float(i) * 0.37;
    float turn = floor(clock);
    float age = clock - turn;
    vec2 seed = vec2(turn * 7.0 + float(i) * 31.0, turn * 3.0 + float(i) * 17.0);
    vec2 center = vec2(13.5, -31.5) + (vec2(liveHash(seed), liveHash(seed + 5.0)) - 0.5) * vec2(17.0, 13.0);
    vec2 away = p - center;
    float d = length(away);
    float front = age * 5.5;
    float packet = sin((d - front) * 8.0) * exp(-pow((d - front) * 1.5, 2.0));
    tilt += away / max(d, 0.05) * packet * (1.0 - age) * (1.0 - age) * smoothstep(0.0, 0.06, age);
  }
  return tilt;
}

/** anel de um toque: abre a 2,4 m/s e morre em 3 s */
vec2 touched(vec2 p) {
  vec2 tilt = vec2(0.0);
  for (int i = 0; i < 4; i += 1) {
    float age = (uTime - uTouch[i].z) / 3.0;
    if (uTouch[i].w == 0.0 || age < 0.0 || age > 1.0) continue;
    vec2 away = p - uTouch[i].xy;
    float d = length(away);
    float front = age * 7.2;
    float packet = sin((d - front) * 9.0) * exp(-pow((d - front) * 1.8, 2.0));
    tilt += away / max(d, 0.05) * packet * (1.0 - age) * (1.0 - age);
  }
  return tilt;
}

void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  const float E = 0.05;
  float h = waves(vWorld.xz);
  float hx = waves(vWorld.xz + vec2(E, 0.0));
  float hz = waves(vWorld.xz + vec2(0.0, E));
  float breeze = smoothstep(0.36, 0.68, liveFbm(vWorld.xz * 0.09 + uTime * 0.03));
  float strength = mix(0.010, 0.052, breeze) / (1.0 + dist * 0.024);
  vec2 slope = vec2(h - hx, h - hz) / E * strength + rings(vWorld.xz) * 0.085 + touched(vWorld.xz) * 0.16;
  vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));

  // inclinacao vista da camera: para os lados treme pouco, na profundidade escorre
  vec2 ahead = normalize(-view.xz);
  vec2 lean = vec2(dot(slope, vec2(-ahead.y, ahead.x)), dot(slope, ahead));
  vec2 uv = vMirror.xy / vMirror.w + vec2(lean.x * 0.42, lean.y * 1.05);
  float smear = mix(0.0016, 0.017, breeze);
  float jitter = (liveHash(gl_FragCoord.xy) - 0.5) * 0.8;
  vec3 mirror = vec3(0.0);
  float total = 0.0;
  for (int i = -2; i <= 2; i += 1) {
    float weight = 1.0 - abs(float(i)) * 0.26;
    vec2 at = clamp(uv + vec2(0.0, (float(i) + jitter) * smear), vec2(0.002), vec2(0.998));
    mirror += min(texture2D(uMirror, at).rgb, vec3(6.0)) * weight;
    total += weight;
  }
  mirror /= total;

  float facing = max(dot(view, normal), 0.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
  // agua arrepiada mostra mais as faces voltadas para nos: reflete menos
  fresnel *= mix(1.0, 0.78, breeze);

  // fundo: areia clara na margem, verde-escuro onde afunda
  float depth = max(vDepth, 0.0);
  vec3 through = exp(-depth * vec3(2.6, 1.25, 1.55));
  vec3 bed = mix(vec3(0.10, 0.085, 0.055), vec3(0.24, 0.20, 0.135), liveFbm(vWorld.xz * 1.9));
  float cell = abs(liveNoise(vWorld.xz * 2.6 + uTime * 0.35) - liveNoise(vWorld.xz * 2.9 - uTime * 0.29 + 9.0));
  float caustic = smoothstep(0.13, 0.0, cell) * exp(-depth * 1.4) * smoothstep(0.02, 0.2, depth);
  vec3 ambient = uSkyMid * 0.9 + uSunColor * 0.20;
  vec3 body = vec3(0.007, 0.030, 0.031) * ambient * 1.25 + bed * through * (ambient * 0.62 + uSunColor * caustic * 0.35 * (1.0 - uNight * 0.7));
  vec3 color = mix(body, mirror, clamp(fresnel * 1.12, 0.0, 1.0));

  // trilha de brilho do sol/lua, quebrada em lantejoulas pelas ondas curtas
  vec3 bounced = reflect(-view, normal);
  bounced.y = abs(bounced.y);
  float toSun = max(dot(bounced, uSunDir), 0.0);
  color += uSunColor * (pow(toSun, 900.0) * 2.6 + pow(toSun, 90.0) * 0.08);

  // fio de espuma na beira, indo e vindo
  float lap = 0.035 + 0.022 * sin(uTime * 0.55 + liveNoise(vWorld.xz * 0.7) * 9.0);
  float foam = smoothstep(0.035, 0.0, abs(vDepth - lap)) * smoothstep(0.35, 0.7, liveFbm(vWorld.xz * 5.0 + uTime * 0.08));
  color = mix(color, ambient * 0.62, foam * 0.42);

  color = applyAtmosphere(color, vWorld, cameraPosition);
  float window = 1.0 - smoothstep(uClear.z * 0.6, uClear.z * 1.5, length(vWorld.xz - uClear.xy));
  // no poco a agua e cristalina: deixa ver os peixes, sem perder o reflexo de longe
  float alpha = max(smoothstep(-0.01, 0.13, vDepth), foam * 0.5);
  alpha *= mix(1.0, clamp(0.28 + fresnel, 0.0, 1.0), window);
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createLakeMaterial(touches: THREE.Vector4[]) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...ATMOSPHERE.uniforms,
      uTime: { value: 0 },
      uTouch: { value: touches },
      uClear: { value: new THREE.Vector3(POOL.x, POOL.z, POOL.radius) },
      uMirror: { value: null },
      uMirrorMatrix: { value: new THREE.Matrix4() },
    },
  });
}
