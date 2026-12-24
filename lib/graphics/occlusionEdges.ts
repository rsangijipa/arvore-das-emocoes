import type { ShaderMaterial } from "three";

/** o pouco do passe N8AO que precisamos alcancar */
type OcclusionPass = {
  effectCompositerQuad: { material: ShaderMaterial };
  configureEffectCompositer: (...args: unknown[]) => void;
};

const UNCLAMPED = "(vUv * resolution * 0.5) + offset";
const CLAMPED = "clamp((vUv * resolution * 0.5) + offset, vec2(0.0), floor(resolution * 0.5) - 1.0)";

/**
 * Ao ampliar a oclusao de meia resolucao, o n8ao 1.10 le um texel alem da borda
 * direita da textura; a placa devolve zero e surge uma coluna preta de 2 px na
 * tela. Aqui a leitura fica presa dentro da textura.
 *
 * O passe recria o material quando a configuracao muda, por isso o metodo e
 * envolvido em vez de o shader ser corrigido uma unica vez.
 */
export function clampOcclusionEdges(target: object) {
  const pass = target as OcclusionPass;
  if (!pass.effectCompositerQuad || Object.hasOwn(pass, "configureEffectCompositer")) return;

  const patch = () => {
    const { material } = pass.effectCompositerQuad;
    material.fragmentShader = material.fragmentShader.replace(UNCLAMPED, CLAMPED);
    material.needsUpdate = true;
  };

  const configure = pass.configureEffectCompositer.bind(pass);
  pass.configureEffectCompositer = (...args) => {
    configure(...args);
    patch();
  };
  patch();
}
