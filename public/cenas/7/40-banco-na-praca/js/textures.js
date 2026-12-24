import { SeededRNG, fbm2D, ridgedNoise2D, valueNoise2D, clamp } from './math.js';

/**
 * Procedural PBR TextureGenerator
 * Generates albedo (sRGB), tangent-space normalMap, roughnessMap, aoMap,
 * and metalnessMap with proper WebGL disposal tracking.
 */
export class TextureGenerator {
  constructor(THREE, maxAnisotropy = 4) {
    this.THREE = THREE;
    this.maxAnisotropy = maxAnisotropy;
    this.textures = [];
  }

  register(tex, srgb = false, repeat = null) {
    const THREE = this.THREE;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(this.maxAnisotropy, 8);
    if (repeat) tex.repeat.set(repeat[0], repeat[1]);
    tex.needsUpdate = true;
    this.textures.push(tex);
    return tex;
  }

  _makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  /**
   * Converts a grayscale height Float32Array (0..1) into a tangent-space NormalMap DataTexture.
   */
  _heightToNormalTexture(height, w, h, strength = 2.4) {
    const THREE = this.THREE;
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const ym = (y - 1 + h) % h;
      const yp = (y + 1) % h;
      for (let x = 0; x < w; x++) {
        const xm = (x - 1 + w) % w;
        const xp = (x + 1) % w;
        const tl = height[ym * w + xm];
        const t  = height[ym * w + x];
        const tr = height[ym * w + xp];
        const l  = height[y * w + xm];
        const r  = height[y * w + xp];
        const bl = height[yp * w + xm];
        const b  = height[yp * w + x];
        const br = height[yp * w + xp];

        const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
        const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

        let nx = -dx * strength;
        let ny = -dy * strength;
        let nz = 1.0;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;

        const idx = (y * w + x) * 4;
        data[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return this.register(tex, false);
  }

  _arrayToGrayTexture(arr, w, h) {
    const THREE = this.THREE;
    const data = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const v = Math.round(clamp(arr[i], 0, 1) * 255);
      const idx = i * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return this.register(tex, false);
  }

  /**
   * Tropical aged hardwood (Ipê / Cumaru) with longitudinal grain, knots,
   * fine pores, micro-cracks, degraded varnish, moisture stains, and edge wear.
   */
  createWoodTextures(variantSeed = 11, tintShift = 0, isEndGrain = false) {
    const w = isEndGrain ? 256 : 512;
    const h = 256;
    const rng = new SeededRNG(variantSeed);

    const albedoCanvas = this._makeCanvas(w, h);
    const actx = albedoCanvas.getContext('2d');
    const img = actx.createImageData(w, h);
    const heightArr = new Float32Array(w * h);
    const roughArr = new Float32Array(w * h);
    const aoArr = new Float32Array(w * h);

    // Knots
    const knots = [];
    const knotCount = isEndGrain ? 0 : rng.int(1, 3);
    for (let k = 0; k < knotCount; k++) {
      knots.push({
        u: rng.range(0.14, 0.86),
        v: rng.range(0.22, 0.78),
        rx: rng.range(0.035, 0.065),
        ry: rng.range(0.06, 0.12)
      });
    }

    // Moisture stain centers
    const stains = [];
    for (let s = 0; s < 2; s++) {
      stains.push({
        u: rng.range(0.1, 0.9),
        v: rng.range(0.1, 0.9),
        r: rng.range(0.08, 0.18)
      });
    }

    const baseR = 116 + tintShift * 26;
    const baseG = 66 + tintShift * 17;
    const baseB = 36 + tintShift * 10;

    for (let y = 0; y < h; y++) {
      const v = y / h;
      const edgeWear = Math.pow(Math.abs(v - 0.5) * 2.0, 2.4); // worn plank edges
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;

        let grain = 0;
        let knotInfluence = 0;

        if (isEndGrain) {
          const dx = (u - 0.52) * 1.4;
          const dy = (v - 0.48) * 1.4;
          const dist = Math.hypot(dx, dy) + fbm2D(u * 6, v * 6, 3, variantSeed + 5) * 0.12;
          const rings = Math.sin(dist * 58.0) * 0.5 + 0.5;
          const pores = valueNoise2D(u * 90, v * 90, variantSeed + 17);
          grain = rings * 0.7 + pores * 0.3;
        } else {
          // Knot deflection
          let vDeflect = 0;
          for (const kn of knots) {
            const du = (u - kn.u) / kn.rx;
            const dv = (v - kn.v) / kn.ry;
            const d2 = du * du + dv * dv;
            if (d2 < 3.5) {
              const f = Math.exp(-d2 * 0.85);
              knotInfluence = Math.max(knotInfluence, Math.exp(-d2 * 1.8));
              vDeflect += (v - kn.v) * f * 0.32;
            }
          }

          const warp = fbm2D(u * 4.5, (v + vDeflect) * 12.0, 3, variantSeed) * 0.08;
          const ringFreq = 26 + (variantSeed % 7) * 2;
          const fiber = Math.sin(((v + vDeflect) + warp) * ringFreq * Math.PI);
          const fineFibers = fbm2D(u * 46, (v + vDeflect) * 95, 2, variantSeed + 31);
          const pores = valueNoise2D(u * 140, v * 210, variantSeed + 61);
          grain = (fiber * 0.5 + 0.5) * 0.46 + fineFibers * 0.34 + pores * 0.2;
        }

        // Longitudinal micro-cracks
        const crackNoise = ridgedNoise2D(u * 7.5, v * 36.0, 3, variantSeed + 99);
        const crack = crackNoise > 0.86 ? (crackNoise - 0.86) / 0.14 : 0;

        // Degraded varnish patch mask (0 = bare weathered wood, 1 = intact varnish)
        const varnishMask = clamp(
          fbm2D(u * 3.8, v * 5.2, 3, variantSeed + 141) * 1.35 - 0.22 - edgeWear * 0.45,
          0,
          1
        );

        // Moisture darkening
        let damp = 0;
        for (const st of stains) {
          const d = Math.hypot(u - st.u, (v - st.v) * 0.7) / st.r;
          if (d < 1.0) damp = Math.max(damp, (1.0 - d) * 0.45);
        }

        // Micro-scratches across seat/slat
        const scratch = ridgedNoise2D(u * 22, v * 14, 2, variantSeed + 211);
        const scratchVal = scratch > 0.88 ? (scratch - 0.88) * 4.5 : 0;

        // Combine color
        const grainTone = 0.62 + grain * 0.56;
        const sunBleach = (1.0 - varnishMask) * 0.16 + edgeWear * 0.12;
        let r = baseR * grainTone + sunBleach * 55;
        let g = baseG * grainTone + sunBleach * 48;
        let b = baseB * grainTone + sunBleach * 40;

        // Darken knots, cracks, moisture
        r *= (1.0 - knotInfluence * 0.42) * (1.0 - crack * 0.55) * (1.0 - damp * 0.38);
        g *= (1.0 - knotInfluence * 0.45) * (1.0 - crack * 0.58) * (1.0 - damp * 0.40);
        b *= (1.0 - knotInfluence * 0.48) * (1.0 - crack * 0.55) * (1.0 - damp * 0.34);

        // Micro-scratches lighten slightly
        r += scratchVal * 28;
        g += scratchVal * 24;
        b += scratchVal * 18;

        const p = idx * 4;
        img.data[p]     = clamp(Math.round(r), 0, 255);
        img.data[p + 1] = clamp(Math.round(g), 0, 255);
        img.data[p + 2] = clamp(Math.round(b), 0, 255);
        img.data[p + 3] = 255;

        // Height, roughness, AO
        heightArr[idx] = clamp(0.45 + grain * 0.42 - crack * 0.5 - scratchVal * 0.18, 0, 1);
        roughArr[idx] = clamp(
          0.86 - varnishMask * 0.42 + (1.0 - grain) * 0.12 + crack * 0.15 + scratchVal * 0.25 - damp * 0.14,
          0.26,
          0.98
        );
        aoArr[idx] = clamp(1.0 - crack * 0.62 - (1.0 - grain) * 0.18 - knotInfluence * 0.2, 0.25, 1.0);
      }
    }

    actx.putImageData(img, 0, 0);
    return {
      map: this.register(new this.THREE.CanvasTexture(albedoCanvas), true),
      normalMap: this._heightToNormalTexture(heightArr, w, h, isEndGrain ? 2.2 : 2.6),
      roughnessMap: this._arrayToGrayTexture(roughArr, w, h),
      aoMap: this._arrayToGrayTexture(aoArr, w, h)
    };
  }

  /**
   * Cast iron with dark green-black municipal paint, chipped edges, and localized rust.
   */
  createCastIronTextures(seed = 505) {
    const w = 256;
    const h = 256;
    const canvas = this._makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const heightArr = new Float32Array(w * h);
    const roughArr = new Float32Array(w * h);
    const metalArr = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;

        const castGrain = valueNoise2D(u * 48, v * 48, seed) * 0.5 + valueNoise2D(u * 110, v * 110, seed + 3) * 0.5;
        const peelNoise = fbm2D(u * 6.5, v * 6.5, 4, seed + 19);
        const rustMask = clamp((peelNoise - 0.58) * 5.2, 0, 1);
        const bareMetal = clamp((peelNoise - 0.52) * 8.0, 0, 1) * (1.0 - rustMask * 0.7);

        // Dark municipal forest-charcoal paint
        let r = 24 + castGrain * 10;
        let g = 30 + castGrain * 12;
        let b = 26 + castGrain * 10;

        // Bare iron
        r = r * (1 - bareMetal) + (78 + castGrain * 25) * bareMetal;
        g = g * (1 - bareMetal) + (80 + castGrain * 25) * bareMetal;
        b = b * (1 - bareMetal) + (84 + castGrain * 25) * bareMetal;

        // Localized rust oxidation
        r = r * (1 - rustMask) + (122 + castGrain * 34) * rustMask;
        g = g * (1 - rustMask) + (54 + castGrain * 20) * rustMask;
        b = b * (1 - rustMask) + (28 + castGrain * 14) * rustMask;

        const p = idx * 4;
        img.data[p]     = clamp(Math.round(r), 0, 255);
        img.data[p + 1] = clamp(Math.round(g), 0, 255);
        img.data[p + 2] = clamp(Math.round(b), 0, 255);
        img.data[p + 3] = 255;

        heightArr[idx] = clamp(castGrain * 0.45 + (1 - bareMetal - rustMask * 0.5) * 0.25, 0, 1);
        roughArr[idx] = clamp(0.42 + rustMask * 0.52 + (1 - bareMetal) * 0.14, 0.25, 0.96);
        metalArr[idx] = clamp(0.25 + bareMetal * 0.65 - rustMask * 0.2, 0.05, 0.92);
      }
    }
    ctx.putImageData(img, 0, 0);
    return {
      map: this.register(new this.THREE.CanvasTexture(canvas), true),
      normalMap: this._heightToNormalTexture(heightArr, w, h, 2.0),
      roughnessMap: this._arrayToGrayTexture(roughArr, w, h),
      metalnessMap: this._arrayToGrayTexture(metalArr, w, h)
    };
  }

  /**
   * Deeply fissured tropical tree bark with moss and lichen patches.
   */
  createBarkTextures(seed = 303) {
    const w = 256;
    const h = 512;
    const canvas = this._makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const heightArr = new Float32Array(w * h);
    const roughArr = new Float32Array(w * h);
    const aoArr = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;

        const warp = fbm2D(u * 5, v * 3, 3, seed) * 0.16;
        const furrow = ridgedNoise2D((u + warp) * 14, v * 4.5, 4, seed + 13);
        const plate = fbm2D(u * 22, v * 16, 3, seed + 41);
        const hVal = clamp(furrow * 0.72 + plate * 0.28, 0, 1);

        // Moss in crevices & lichen spots on ridges
        const mossMask = clamp((fbm2D(u * 5.2, v * 5.2, 3, seed + 77) - 0.52) * 3.8 * (1.0 - furrow * 0.65), 0, 1);
        const lichenMask = clamp((fbm2D(u * 14, v * 14, 2, seed + 93) - 0.68) * 5.5 * furrow, 0, 1);

        let r = 54 + hVal * 52;
        let g = 43 + hVal * 42;
        let b = 34 + hVal * 32;

        // Mossy green-olive
        r = r * (1 - mossMask) + 46 * mossMask;
        g = g * (1 - mossMask) + 74 * mossMask;
        b = b * (1 - mossMask) + 32 * mossMask;

        // Pale sage lichen
        r = r * (1 - lichenMask) + 128 * lichenMask;
        g = g * (1 - lichenMask) + 138 * lichenMask;
        b = b * (1 - lichenMask) + 114 * lichenMask;

        const p = idx * 4;
        img.data[p]     = clamp(Math.round(r), 0, 255);
        img.data[p + 1] = clamp(Math.round(g), 0, 255);
        img.data[p + 2] = clamp(Math.round(b), 0, 255);
        img.data[p + 3] = 255;

        heightArr[idx] = hVal;
        roughArr[idx] = clamp(0.95 - hVal * 0.1 + mossMask * 0.04, 0.75, 0.99);
        aoArr[idx] = clamp(0.32 + hVal * 0.68, 0.25, 1.0);
      }
    }
    ctx.putImageData(img, 0, 0);
    return {
      map: this.register(new this.THREE.CanvasTexture(canvas), true, [1, 2]),
      normalMap: this._heightToNormalTexture(heightArr, w, h, 3.6),
      roughnessMap: this._arrayToGrayTexture(roughArr, w, h),
      aoMap: this._arrayToGrayTexture(aoArr, w, h)
    };
  }

  /**
   * High-detail botanical foliage cluster texture with midribs, veins, and varied leaf ages.
   * No dark silhouettes: bright translucent greens, young lime, and warm golden leaves.
   */
  createFoliageClusterTexture(isBackground = false) {
    const size = 512;
    const canvas = this._makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const rng = new SeededRNG(isBackground ? 8812 : 4421);
    const palettes = isBackground
      ? [
          ['#4f7736', '#729c4c', '#98b962'],
          ['#5d843c', '#82a754', '#a8bf68'],
          ['#738e42', '#97aa4e', '#c0ba5b']
        ]
      : [
          ['#3f6d2b', '#62933f', '#89b457'],
          ['#4e7d32', '#78a549', '#a5c465'],
          ['#6d8b35', '#9cb046', '#cbbd58'],
          ['#8b8434', '#b49e42', '#d2b458']
        ];

    // Delicate twigs
    ctx.strokeStyle = '#4e3c2a';
    ctx.lineCap = 'round';
    for (let t = 0; t < 7; t++) {
      ctx.lineWidth = rng.range(2.2, 4.4);
      const sx = size * rng.range(0.3, 0.7);
      const sy = size * rng.range(0.68, 0.96);
      const ex = size * rng.range(0.14, 0.86);
      const ey = size * rng.range(0.14, 0.65);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(size * 0.5, size * 0.5, ex, ey);
      ctx.stroke();
    }

    const leafCount = isBackground ? 54 : 46;
    for (let i = 0; i < leafCount; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const dist = Math.sqrt(rng.next()) * (size * 0.36);
      const cx = size * 0.5 + Math.cos(angle) * dist;
      const cy = size * 0.5 + Math.sin(angle) * dist;
      const rot = angle + rng.range(-0.9, 0.9);
      const len = rng.range(36, 74);
      const wid = len * rng.range(0.36, 0.52);
      const pal = rng.pick(palettes);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      const grad = ctx.createLinearGradient(0, -len * 0.5, 0, len * 0.5);
      grad.addColorStop(0, pal[2]);
      grad.addColorStop(0.55, pal[1]);
      grad.addColorStop(1, pal[0]);
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(0, -len * 0.52);
      ctx.bezierCurveTo(wid * 0.85, -len * 0.22, wid * 0.92, len * 0.24, 0, len * 0.52);
      ctx.bezierCurveTo(-wid * 0.92, len * 0.24, -wid * 0.85, -len * 0.22, 0, -len * 0.52);
      ctx.closePath();
      ctx.fill();

      // Midrib & lateral veins
      ctx.strokeStyle = 'rgba(225, 240, 175, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, len * 0.48);
      ctx.lineTo(0, -len * 0.48);
      for (let v = -0.3; v <= 0.3; v += 0.15) {
        const vy = len * v;
        ctx.moveTo(0, vy);
        ctx.lineTo(wid * 0.45, vy - len * 0.09);
        ctx.moveTo(0, vy);
        ctx.lineTo(-wid * 0.45, vy - len * 0.09);
      }
      ctx.stroke();
      ctx.restore();
    }

    return this.register(new this.THREE.CanvasTexture(canvas), true);
  }

  /**
   * Single botanical leaf texture for 3D curved hero leaves near the camera & falling leaves.
   */
  createSingleLeafTexture(seed = 71) {
    const size = 256;
    const canvas = this._makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const grad = ctx.createLinearGradient(0, 14, 0, size - 14);
    grad.addColorStop(0, '#a6c660');
    grad.addColorStop(0.5, '#6a983e');
    grad.addColorStop(1, '#446d2b');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(size * 0.5, 16);
    ctx.bezierCurveTo(size * 0.84, size * 0.28, size * 0.82, size * 0.72, size * 0.5, size - 18);
    ctx.bezierCurveTo(size * 0.18, size * 0.72, size * 0.16, size * 0.28, size * 0.5, 16);
    ctx.closePath();
    ctx.fill();

    // Subtle organic spot / nibbled variation
    const rng = new SeededRNG(seed);
    ctx.fillStyle = 'rgba(130, 96, 42, 0.22)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(rng.range(90, 166), rng.range(70, 190), rng.range(4, 10), 0, Math.PI * 2);
      ctx.fill();
    }

    // Midrib and veins
    ctx.strokeStyle = 'rgba(220, 236, 165, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size - 18);
    ctx.lineTo(size * 0.5, 22);
    ctx.stroke();

    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const y = 52 + i * 28;
      const spread = 46 - Math.abs(i - 2.5) * 9;
      ctx.moveTo(size * 0.5, y);
      ctx.quadraticCurveTo(size * 0.5 + spread * 0.5, y - 10, size * 0.5 + spread, y - 20);
      ctx.moveTo(size * 0.5, y);
      ctx.quadraticCurveTo(size * 0.5 - spread * 0.5, y - 10, size * 0.5 - spread, y - 20);
    }
    ctx.stroke();

    return this.register(new this.THREE.CanvasTexture(canvas), true);
  }

  /**
   * Compacted Brazilian red earth / lateritic soil with sand grains & moisture variation.
   */
  createDirtTextures(seed = 202, repeat = [6, 6]) {
    const w = 512;
    const h = 512;
    const canvas = this._makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const heightArr = new Float32Array(w * h);
    const roughArr = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;

        const base = fbm2D(u * 8, v * 8, 4, seed);
        const grit = valueNoise2D(u * 96, v * 96, seed + 17);
        const pebble = ridgedNoise2D(u * 26, v * 26, 2, seed + 43);
        const dampPatch = clamp((fbm2D(u * 3.2, v * 3.2, 3, seed + 89) - 0.55) * 3.0, 0, 1);

        // Brazilian terra vermelha / compacted clay-loam
        let r = 114 + base * 42 + grit * 18;
        let g = 70 + base * 28 + grit * 12;
        let b = 46 + base * 20 + grit * 8;

        if (pebble > 0.84) {
          r += 24;
          g += 20;
          b += 16;
        }

        r *= (1.0 - dampPatch * 0.32);
        g *= (1.0 - dampPatch * 0.34);
        b *= (1.0 - dampPatch * 0.30);

        const p = idx * 4;
        img.data[p]     = clamp(Math.round(r), 0, 255);
        img.data[p + 1] = clamp(Math.round(g), 0, 255);
        img.data[p + 2] = clamp(Math.round(b), 0, 255);
        img.data[p + 3] = 255;

        heightArr[idx] = clamp(base * 0.55 + grit * 0.25 + (pebble > 0.84 ? 0.2 : 0), 0, 1);
        roughArr[idx] = clamp(0.96 - dampPatch * 0.28 - grit * 0.05, 0.55, 0.99);
      }
    }
    ctx.putImageData(img, 0, 0);
    return {
      map: this.register(new this.THREE.CanvasTexture(canvas), true, repeat),
      normalMap: this._heightToNormalTexture(heightArr, w, h, 2.2),
      roughnessMap: this._arrayToGrayTexture(roughArr, w, h)
    };
  }

  /**
   * Portuguese mosaic stone (pedra portuguesa) with mortar joints & subtle wear.
   */
  createPortugueseStoneTextures(repeat = [4, 4]) {
    const w = 512;
    const h = 512;
    const canvas = this._makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const rng = new SeededRNG(612);

    ctx.fillStyle = '#5f5951';
    ctx.fillRect(0, 0, w, h);

    const hCanvas = this._makeCanvas(w, h);
    const hctx = hCanvas.getContext('2d');
    hctx.fillStyle = '#383838';
    hctx.fillRect(0, 0, w, h);

    const cols = 16;
    const rows = 16;
    const cw = w / cols;
    const ch = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5 + (r % 2) * 0.22 + rng.range(-0.14, 0.14)) * cw;
        const cy = (r + 0.5 + rng.range(-0.14, 0.14)) * ch;
        const rad = cw * rng.range(0.36, 0.47);

        // Classic off-white / warm-gray / occasional dark basalt Portuguese stones
        const isDark = ((r + c) % 7 === 0) || (rng.next() < 0.08);
        const lum = isDark ? rng.int(52, 74) : rng.int(178, 214);
        const warm = isDark ? 0 : rng.int(-6, 12);

        ctx.fillStyle = `rgb(${lum + warm}, ${lum + Math.round(warm * 0.5)}, ${lum - Math.round(warm * 0.4)})`;
        ctx.beginPath();
        const sides = 5;
        for (let s = 0; s < sides; s++) {
          const a = (s / sides) * Math.PI * 2 + rng.range(-0.2, 0.2);
          const rr = rad * rng.range(0.84, 1.08);
          const px = cx + Math.cos(a) * rr;
          const py = cy + Math.sin(a) * rr;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        const hl = rng.int(180, 235);
        hctx.fillStyle = `rgb(${hl},${hl},${hl})`;
        hctx.fill();
      }
    }

    // Build height array from hCanvas
    const hImg = hctx.getImageData(0, 0, w, h).data;
    const heightArr = new Float32Array(w * h);
    const roughArr = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const hv = hImg[i * 4] / 255;
      heightArr[i] = hv;
      roughArr[i] = clamp(0.88 - hv * 0.18, 0.55, 0.96);
    }

    return {
      map: this.register(new this.THREE.CanvasTexture(canvas), true, repeat),
      normalMap: this._heightToNormalTexture(heightArr, w, h, 2.4),
      roughnessMap: this._arrayToGrayTexture(roughArr, w, h)
    };
  }

  /**
   * Interlocked concrete paver blocks (bloquete sextavado / retangular) for plaza walkways.
   */
  createInterlockedPaverTextures(repeat = [6, 6]) {
    const w = 512;
    const h = 512;
    const canvas = this._makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const hCanvas = this._makeCanvas(w, h);
    const hctx = hCanvas.getContext('2d');
    const rng = new SeededRNG(744);

    ctx.fillStyle = '#4e4942';
    ctx.fillRect(0, 0, w, h);
    hctx.fillStyle = '#282828';
    hctx.fillRect(0, 0, w, h);

    const bw = 64;
    const bh = 32;
    for (let row = 0; row < h / bh; row++) {
      const offset = (row % 2) * (bw * 0.5);
      for (let col = -1; col <= w / bw; col++) {
        const x = col * bw + offset;
        const y = row * bh;
        const tint = rng.int(128, 158);
        const warm = rng.int(-6, 10);
        ctx.fillStyle = `rgb(${tint + warm}, ${tint + Math.round(warm * 0.4)}, ${tint - 4})`;
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);

        const hl = rng.int(190, 230);
        hctx.fillStyle = `rgb(${hl},${hl},${hl})`;
        hctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }

    const hImg = hctx.getImageData(0, 0, w, h).data;
    const heightArr = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) heightArr[i] = hImg[i * 4] / 255;

    return {
      map: this.register(new this.THREE.CanvasTexture(canvas), true, repeat),
      normalMap: this._heightToNormalTexture(heightArr, w, h, 2.2)
    };
  }

  /**
   * Aged concrete / stone / asphalt textures with normal maps.
   */
  createConcreteTextures(baseRGB = [122, 114, 102], repeat = [3, 2], seed = 919) {
    const w = 256;
    const h = 256;
    const canvas = this._makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const heightArr = new Float32Array(w * h);
    const roughArr = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;
        const n = fbm2D(u * 7, v * 7, 3, seed);
        const fine = valueNoise2D(u * 64, v * 64, seed + 13);
        const crack = ridgedNoise2D(u * 5, v * 5, 2, seed + 29);
        const crackMask = crack > 0.9 ? (crack - 0.9) * 6 : 0;

        const factor = 0.8 + n * 0.28 + fine * 0.12 - crackMask * 0.25;
        const p = idx * 4;
        img.data[p]     = clamp(Math.round(baseRGB[0] * factor), 0, 255);
        img.data[p + 1] = clamp(Math.round(baseRGB[1] * factor), 0, 255);
        img.data[p + 2] = clamp(Math.round(baseRGB[2] * factor), 0, 255);
        img.data[p + 3] = 255;

        heightArr[idx] = clamp(n * 0.6 + fine * 0.4 - crackMask * 0.5, 0, 1);
        roughArr[idx] = clamp(0.84 + (1 - fine) * 0.12, 0.65, 0.98);
      }
    }
    ctx.putImageData(img, 0, 0);
    return {
      map: this.register(new this.THREE.CanvasTexture(canvas), true, repeat),
      normalMap: this._heightToNormalTexture(heightArr, w, h, 1.8),
      roughnessMap: this._arrayToGrayTexture(roughArr, w, h)
    };
  }

  /**
   * Brazilian ceramic roof tiles (telha colonial) texture.
   */
  createRoofTileTextures(repeat = [4, 3]) {
    const w = 256;
    const h = 256;
    const canvas = this._makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const heightArr = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      const rowStep = (v * 8) % 1;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;
        const wave = Math.sin(u * 14 * Math.PI) * 0.5 + 0.5;
        const weather = fbm2D(u * 5, v * 5, 3, 412);
        const shade = 0.65 + wave * 0.25 + (1 - rowStep) * 0.14 - weather * 0.18;

        const p = idx * 4;
        img.data[p]     = clamp(Math.round(166 * shade), 0, 255);
        img.data[p + 1] = clamp(Math.round(78 * shade), 0, 255);
        img.data[p + 2] = clamp(Math.round(48 * shade), 0, 255);
        img.data[p + 3] = 255;

        heightArr[idx] = clamp(wave * 0.7 + (1 - rowStep) * 0.3, 0, 1);
      }
    }
    ctx.putImageData(img, 0, 0);
    return {
      map: this.register(new this.THREE.CanvasTexture(canvas), true, repeat),
      normalMap: this._heightToNormalTexture(heightArr, w, h, 2.2)
    };
  }

  /**
   * Soft contact shadow radial decal.
   */
  createContactShadowTexture() {
    const c = this._makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, 'rgba(8, 5, 3, 0.62)');
    g.addColorStop(0.6, 'rgba(8, 5, 3, 0.25)');
    g.addColorStop(1, 'rgba(8, 5, 3, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return this.register(new this.THREE.CanvasTexture(c), true);
  }

  dispose() {
    for (const tex of this.textures) {
      if (tex && typeof tex.dispose === 'function') tex.dispose();
    }
    this.textures.length = 0;
  }
}
