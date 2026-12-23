import * as THREE from "three";

import { createBakeMaterial, createFullscreenTriangle, withRenderState } from "@/lib/graphics/bakeTexture";

/**
 * Nuvens volumetricas (raymarching com auto-sombra), amortizadas no tempo.
 *
 * Marchar nuvem por pixel a cada frame nao cabe num celular. Aqui a cupula do
 * ceu e marchada para uma textura, um LADRILHO por frame; quando fica pronta, o
 * ceu cruza suavemente da versao anterior para a nova. O resultado evolui como
 * nuvem de verdade e o custo por frame e quase nulo.
 *
 * Canais (premultiplicados por alpha): r = luz do sol, g = luz do ceu,
 * b = bruma da distancia, a = cobertura.
 */

const NOISE_SIZE = 64;

const NOISE_3D = /* glsl */ `
uniform float uSlice;
float worley3(vec3 p, int period, int seed) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  float best = 4.0;
  for (int z = -1; z <= 1; z += 1)
  for (int y = -1; y <= 1; y += 1)
  for (int x = -1; x <= 1; x += 1) {
    ivec3 o = ivec3(x, y, z);
    vec3 h = hash33(wrapCell3(i + o, period) + ivec3(seed * 31));
    vec3 d = vec3(o) + h - f;
    best = min(best, dot(d, d));
  }
  return 1.0 - clamp(sqrt(best), 0.0, 1.0);
}
float grad3(ivec3 c, vec3 d, int period, int seed) {
  vec3 g = hash33(wrapCell3(c, period) + ivec3(seed * 57)) * 2.0 - 1.0;
  return dot(g, d);
}
float perlin3(vec3 p, int period, int seed) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n = 0.0;
  for (int z = 0; z <= 1; z += 1)
  for (int y = 0; y <= 1; y += 1)
  for (int x = 0; x <= 1; x += 1) {
    vec3 o = vec3(x, y, z);
    vec3 w = mix(1.0 - u, u, o);
    n += grad3(i + ivec3(x, y, z), f - o, period, seed) * w.x * w.y * w.z;
  }
  return n;
}
void main() {
  vec3 p = vec3(vUv, uSlice);
  float perlin = 0.0;
  float amplitude = 0.55;
  int period = 4;
  for (int i = 0; i < 4; i += 1) {
    perlin += perlin3(p * float(period), period, i + 1) * amplitude;
    period *= 2;
    amplitude *= 0.5;
  }
  perlin = clamp(perlin * 0.85 + 0.5, 0.0, 1.0);
  float w1 = worley3(p * 4.0, 4, 3);
  float w2 = worley3(p * 8.0, 8, 5);
  float w3 = worley3(p * 16.0, 16, 7);
  float wfbm = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
  // Perlin-Worley: massa conexa com bordas de couve-flor
  float base = clamp((perlin - (1.0 - wfbm)) / max(1.0 - (1.0 - wfbm), 1e-3), 0.0, 1.0);
  float detail = w2 * 0.6 + w3 * 0.4;
  gl_FragColor = vec4(base, wfbm, detail, perlin);
}
`;

const CLOUDS = /* glsl */ `
uniform sampler3D uNoise;
uniform vec3 uSunDir;
uniform float uCover;
uniform vec2 uDrift;
uniform int uSteps;

const float BASE = 1.35;
const float TOP = 3.1;
const float EARTH = 620.0;

float remapTo(float v, float a, float b, float c, float d) {
  return c + clamp((v - a) / (b - a), 0.0, 1.0) * (d - c);
}

float cloudDensity(vec3 p, bool fine) {
  float h = (p.y - BASE) / (TOP - BASE);
  if (h < 0.0 || h > 1.0) return 0.0;
  vec3 q = vec3(p.xz + uDrift, p.y).xzy;
  vec4 low = texture(uNoise, q.xzy * vec3(0.075, 0.075, 0.11));
  // mapa de tempo: agrupa as nuvens em bancos, com claros entre eles
  float weather = texture(uNoise, vec3((p.xz + uDrift * 0.7) * 0.021, 0.37)).a;
  float cover = clamp(uCover + (weather - 0.5) * 0.95, 0.0, 1.0);
  // base chata, topo arredondado (cumulo)
  float profile = smoothstep(0.0, 0.10, h) * smoothstep(1.0, 0.28 + cover * 0.35, h);
  float shape = remapTo(mix(low.r, low.g, 0.35), 0.18, 0.82, 0.0, 1.0) * profile;
  float d = remapTo(shape, 1.0 - cover, 1.0, 0.0, 1.0);
  if (d <= 0.0 || !fine) return d;
  float detail = texture(uNoise, q.xzy * vec3(0.52, 0.52, 0.6)).b;
  float erosion = mix(1.0 - detail, detail, smoothstep(0.0, 0.35, h)) * 0.42;
  return remapTo(d, erosion * (1.0 - d * 0.6), 1.0, 0.0, 1.0);
}

float slabHit(float up, float height) {
  // chao curvo: as nuvens mergulham no horizonte em vez de fugir para o infinito
  float b = EARTH * up;
  return -b + sqrt(b * b + 2.0 * EARTH * height + height * height);
}

void main() {
  float azimuth = vUv.x * 6.2831853;
  float up = max(vUv.y * vUv.y, 0.0008);
  float side = sqrt(max(0.0, 1.0 - up * up));
  vec3 dir = vec3(cos(azimuth) * side, up, sin(azimuth) * side);

  float t0 = slabHit(up, BASE);
  float t1 = min(slabHit(up, TOP), t0 + 14.0);
  float stepLength = (t1 - t0) / float(uSteps);
  float jitter = hash33(ivec3(gl_FragCoord.xy, 7)).x;

  float transmit = 1.0;
  float sun = 0.0;
  float ambient = 0.0;
  float depth = 0.0;
  float weight = 0.0;

  for (int i = 0; i < uSteps; i += 1) {
    float t = t0 + (float(i) + jitter) * stepLength;
    float altitude = sqrt(EARTH * EARTH + t * t + 2.0 * EARTH * t * up) - EARTH;
    vec3 p = vec3(dir.x * t, altitude, dir.z * t);
    float density = cloudDensity(p, true);
    if (density > 0.003) {
      float optical = 0.0;
      float reach = 0.09;
      vec3 q = p;
      for (int j = 0; j < 5; j += 1) {
        q += uSunDir * reach;
        optical += cloudDensity(q, j < 2) * reach;
        reach *= 1.75;
      }
      float sigma = density * 7.5;
      float beer = exp(-optical * 6.0);
      // dispersao multipla barata: a luz nunca morre de vez dentro da nuvem
      float light = max(beer, exp(-optical * 1.5) * 0.42) * (1.0 - exp(-density * 9.0) * 0.45);
      float h = clamp((p.y - BASE) / (TOP - BASE), 0.0, 1.0);
      float absorbed = 1.0 - exp(-sigma * stepLength);
      sun += transmit * absorbed * light;
      ambient += transmit * absorbed * (0.35 + 0.65 * h);
      depth += transmit * absorbed * t;
      weight += transmit * absorbed;
      transmit *= 1.0 - absorbed;
      if (transmit < 0.015) break;
    }
  }

  float alpha = 1.0 - transmit;
  float distance = weight > 0.0 ? depth / weight : 0.0;
  float haze = 1.0 - exp(-distance * 0.045);
  alpha *= smoothstep(0.0, 0.05, up);
  float k = weight > 0.0 ? alpha / weight : 0.0;
  gl_FragColor = vec4(sun * k, ambient * k, haze * alpha, alpha);
}
`;

export type CloudBakerOptions = { width: number; height: number; steps: number };

export class CloudBaker {
  /** o ceu mostra mix(textureA, textureB, blend) */
  textureA: THREE.Texture;
  textureB: THREE.Texture;
  blend = 0;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly noise: THREE.WebGL3DRenderTarget;
  private targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly geometry = createFullscreenTriangle();
  private readonly material: THREE.ShaderMaterial;
  private readonly tilesX = 16;
  private readonly tilesY = 4;
  private tile = 0;
  private clock = 0;
  /** segundos para cruzar da nuvem A para a B */
  private interval = 9;
  private relighting = false;

  constructor(renderer: THREE.WebGLRenderer, options: CloudBakerOptions) {
    this.renderer = renderer;
    this.noise = this.bakeNoise();
    this.targets = [0, 1, 2].map(
      () =>
        new THREE.WebGLRenderTarget(options.width, options.height, {
          depthBuffer: false,
          wrapS: THREE.RepeatWrapping,
          wrapT: THREE.ClampToEdgeWrapping,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
        }),
    ) as CloudBaker["targets"];

    this.material = createBakeMaterial(CLOUDS, {
      uNoise: { value: this.noise.texture },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uCover: { value: 0.5 },
      uDrift: { value: new THREE.Vector2() },
      uSteps: { value: options.steps },
    });
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    this.textureA = this.targets[0].texture;
    this.textureB = this.targets[1].texture;
  }

  private bakeNoise() {
    const target = new THREE.WebGL3DRenderTarget(NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, { depthBuffer: false });
    target.texture.wrapS = THREE.RepeatWrapping;
    target.texture.wrapT = THREE.RepeatWrapping;
    target.texture.wrapR = THREE.RepeatWrapping;
    target.texture.minFilter = THREE.LinearFilter;
    target.texture.magFilter = THREE.LinearFilter;

    const material = createBakeMaterial(NOISE_3D, { uSlice: { value: 0 } });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);

    withRenderState(this.renderer, () => {
      for (let slice = 0; slice < NOISE_SIZE; slice += 1) {
        material.uniforms.uSlice.value = (slice + 0.5) / NOISE_SIZE;
        this.renderer.setRenderTarget(target, slice);
        this.renderer.render(scene, this.camera);
      }
    });
    material.dispose();
    return target;
  }

  private setMoment(time: number, sun: THREE.Vector3, cover: number) {
    this.material.uniforms.uSunDir.value.copy(sun);
    this.material.uniforms.uCover.value = cover;
    this.material.uniforms.uDrift.value.set(time * 0.012, time * 0.0045);
  }

  private bakeWhole(target: THREE.WebGLRenderTarget) {
    withRenderState(this.renderer, () => {
      target.scissorTest = false;
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.scene, this.camera);
    });
  }

  private bakeTile(target: THREE.WebGLRenderTarget, index: number) {
    const width = target.width / this.tilesX;
    const height = target.height / this.tilesY;
    withRenderState(this.renderer, () => {
      this.renderer.autoClear = false;
      target.scissorTest = true;
      target.scissor.set((index % this.tilesX) * width, Math.floor(index / this.tilesX) * height, width, height);
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.scene, this.camera);
    });
  }

  /** primeira imagem: calculada inteira, por tras do veu de carregamento */
  prime(sun: THREE.Vector3, cover: number) {
    this.setMoment(this.clock, sun, cover);
    this.bakeWhole(this.targets[0]);
    this.textureA = this.targets[0].texture;
    this.textureB = this.targets[0].texture;
    this.blend = 0;
    this.tile = 0;
    this.clock += this.interval;
    this.setMoment(this.clock, sun, cover);
  }

  /** a hora mudou: refaz a luz das nuvens com pressa e cruza em ~1,5s */
  relight(sun: THREE.Vector3, cover: number) {
    // a nuvem B atual pode estar na tela: escreve no alvo livre, nao nela
    const [front, back, spare] = this.targets;
    this.targets = [front, spare, back];
    this.setMoment(this.clock, sun, cover);
    this.tile = 0;
    this.relighting = true;
  }

  update(delta: number, animate: boolean) {
    if (!animate && !this.relighting) return;

    const total = this.tilesX * this.tilesY;
    const back = this.targets[1];
    if (this.tile < total) {
      const perFrame = this.relighting ? 4 : 1;
      for (let i = 0; i < perFrame && this.tile < total; i += 1) {
        this.bakeTile(back, this.tile);
        this.tile += 1;
      }
      if (this.tile < total) return;
      this.textureB = back.texture;
      this.blend = 0;
    }

    this.blend = Math.min(1, this.blend + delta / (this.relighting ? 1.5 : this.interval));
    if (this.blend < 1) return;

    // B virou o presente: gira os alvos e comeca a proxima nuvem
    const [front, next, spare] = this.targets;
    this.targets = [next, spare, front];
    this.textureA = next.texture;
    this.textureB = next.texture;
    this.blend = 0;
    this.tile = 0;
    this.relighting = false;
    this.clock += this.interval;
    this.setMoment(this.clock, this.material.uniforms.uSunDir.value, this.material.uniforms.uCover.value);
  }

  dispose() {
    this.targets.forEach((target) => target.dispose());
    this.noise.dispose();
    this.material.dispose();
    this.geometry.dispose();
  }
}
