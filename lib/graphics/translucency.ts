import * as THREE from "three";

/**
 * Luz atravessando a lamina.
 *
 * Folha e capim acendem quando o sol vem por tras. O termo entra DENTRO do laco
 * de luzes do three, ja multiplicado pela sombra: lamina encoberta nao brilha, e
 * e isso que da profundidade a uma massa de folhas.
 *
 * Quem usa declara `vec3 glowTint` (cor da luz transmitida) antes das luzes.
 */
export const TRANSLUCENCY_GLSL = /* glsl */ `
vec3 glowTint = vec3(0.0);
void transmitLight(const in IncidentLight light, const in vec3 n, const in vec3 v, const in vec3 albedo, inout ReflectedLight reflected) {
  float behind = saturate(dot(-n, light.direction) * 0.8 + 0.2);
  float through = pow(saturate(dot(v, -light.direction)), 5.0);
  reflected.directDiffuse += light.color * albedo * glowTint * behind * (0.55 + 1.5 * through) * RECIPROCAL_PI;
}
`;

export function withTranslucentLights(fragmentShader: string) {
  const lights = THREE.ShaderChunk.lights_fragment_begin.replaceAll(
    "RE_Direct( directLight,",
    "transmitLight( directLight, geometryNormal, geometryViewDir, diffuseColor.rgb, reflectedLight );\n\t\tRE_Direct( directLight,",
  );
  return fragmentShader
    .replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>\n${TRANSLUCENCY_GLSL}`)
    .replace("#include <lights_fragment_begin>", lights);
}
