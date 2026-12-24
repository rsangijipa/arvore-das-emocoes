import * as THREE from "three";

/**
 * Mistura de tudo o que so soma luz: feixes, halos, polen, vagalumes.
 *
 * A `AdditiveBlending` do three soma tambem o canal alfa. No perfil alto o passe de
 * oclusao le esse alfa, e a silhueta inteira do brilho aparecia recortada contra
 * o ceu. Aqui o alfa da imagem fica como estava.
 */
export const GLOW_BLENDING = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
} as const;
