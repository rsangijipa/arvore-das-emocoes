import * as THREE from "three";

import { NOISE_GLSL } from "@/lib/graphics/noise.glsl";

/**
 * Gera texturas procedurais NA GPU.
 *
 * As texturas da cena eram pintadas em canvas 2D na CPU: caro, limitado a
 * poucos tracos e sem relevo. Aqui um fragment shader escreve direto num render
 * target, entao 1024-2048px com normal map custam poucos milissegundos e
 * nenhum byte de download.
 */

export type BakeOptions = {
  width: number;
  height: number;
  /** corpo GLSL com `void main()`; recebe `vUv` e escreve em `gl_FragColor` */
  fragment: string;
  uniforms?: Record<string, THREE.IUniform>;
  /** cor vai em sRGB (menos banding); normal/altura ficam lineares */
  srgb?: boolean;
  repeat?: boolean;
  anisotropy?: number;
  /** meia precisao, sem mipmap: altura intermediaria que ainda vai ser derivada */
  working?: boolean;
  /** desenhado por cima do fundo, com teste de profundidade */
  overlay?: THREE.Object3D;
};

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** triangulo unico cobrindo a tela: sem a diagonal de um quad */
export function createFullscreenTriangle() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );
  return geometry;
}

export function createBakeMaterial(fragment: string, uniforms: Record<string, THREE.IUniform> = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: `precision highp float;\nprecision highp int;\nprecision highp sampler3D;\nvarying vec2 vUv;\n${NOISE_GLSL}\n${fragment}`,
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

/** executa `draw` sem deixar rastro no estado do renderer */
export function withRenderState(renderer: THREE.WebGLRenderer, draw: () => void) {
  const target = renderer.getRenderTarget();
  const autoClear = renderer.autoClear;
  const toneMapping = renderer.toneMapping;
  const shadowAutoUpdate = renderer.shadowMap.autoUpdate;
  const clearColor = renderer.getClearColor(new THREE.Color());
  const clearAlpha = renderer.getClearAlpha();

  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.autoUpdate = false;
  try {
    draw();
  } finally {
    renderer.setRenderTarget(target);
    renderer.autoClear = autoClear;
    renderer.toneMapping = toneMapping;
    renderer.shadowMap.autoUpdate = shadowAutoUpdate;
    renderer.setClearColor(clearColor, clearAlpha);
  }
}

export function bakeTexture(renderer: THREE.WebGLRenderer, options: BakeOptions): THREE.WebGLRenderTarget {
  const wrap = options.repeat === false ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  const target = new THREE.WebGLRenderTarget(options.width, options.height, {
    depthBuffer: Boolean(options.overlay),
    type: options.working ? THREE.HalfFloatType : THREE.UnsignedByteType,
    generateMipmaps: !options.working,
    minFilter: options.working ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: wrap,
    wrapT: wrap,
    colorSpace: options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    anisotropy: Math.min(options.anisotropy ?? 8, renderer.capabilities.getMaxAnisotropy()),
  });

  const geometry = createFullscreenTriangle();
  const material = createBakeMaterial(options.fragment, options.uniforms);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  mesh.renderOrder = -1;
  scene.add(mesh);
  if (options.overlay) scene.add(options.overlay);

  withRenderState(renderer, () => {
    renderer.setRenderTarget(target);
    renderer.render(scene, new THREE.Camera());
  });

  geometry.dispose();
  material.dispose();
  return target;
}
