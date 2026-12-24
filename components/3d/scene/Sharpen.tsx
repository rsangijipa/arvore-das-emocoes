"use client";

import { Effect, EffectAttribute } from "postprocessing";
import { useEffect, useState } from "react";

/**
 * Nitidez adaptada ao contraste (a ideia do CAS): realca nervura, casca e pedra onde
 * a imagem e morna e se cala onde a borda ja e forte, para nao criar halo branco no
 * contorno das folhas contra o ceu.
 */
const FRAGMENT = /* glsl */ `
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 n = texture2D(inputBuffer, uv + vec2(0.0, texelSize.y)).rgb;
  vec3 s = texture2D(inputBuffer, uv - vec2(0.0, texelSize.y)).rgb;
  vec3 e = texture2D(inputBuffer, uv + vec2(texelSize.x, 0.0)).rgb;
  vec3 w = texture2D(inputBuffer, uv - vec2(texelSize.x, 0.0)).rgb;
  vec3 c = inputColor.rgb;
  vec3 low = min(c, min(min(n, s), min(e, w)));
  vec3 high = max(c, max(max(n, s), max(e, w)));
  vec3 room = clamp(min(low, 1.0 - high) / max(high, vec3(1e-4)), 0.0, 1.0);
  vec3 k = -sqrt(room) * 0.15;
  outputColor = vec4(clamp((c + (n + s + e + w) * k) / (1.0 + 4.0 * k), 0.0, 1.0), inputColor.a);
}
`;

export function Sharpen() {
  const [effect] = useState(() => new Effect("Sharpen", FRAGMENT, { attributes: EffectAttribute.CONVOLUTION }));
  useEffect(() => () => effect.dispose(), [effect]);
  return <primitive object={effect} dispose={null} />;
}
