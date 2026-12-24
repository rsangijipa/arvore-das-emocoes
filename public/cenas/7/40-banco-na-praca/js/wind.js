import { valueNoise2D, clamp, lerp } from './math.js';

/**
 * Centralized environmental wind field shared by trees, foliage, grass,
 * falling leaves, dust motes, fountain ripples, and spatial audio.
 */
export class WindSystem {
  constructor() {
    this.baseStrength = 0.38; // 0..1 user-adjustable
    this.weatherMultiplier = 1.0;
    this.time = 0;
    this.gustEnvelope = 0.35;
    this.currentSpeed = 0.35;
    this.direction = { x: 0.86, z: 0.51 }; // normalized horizontal wind vector
    this.angle = Math.atan2(this.direction.z, this.direction.x);
    this.turbulence = 0.2;
  }

  setBaseStrength(val) {
    this.baseStrength = clamp(val, 0, 1);
  }

  setWeatherMultiplier(mult) {
    this.weatherMultiplier = clamp(mult, 0.2, 2.2);
  }

  update(dt, motionEnabled = true) {
    if (!motionEnabled) {
      this.currentSpeed = lerp(this.currentSpeed, 0, Math.min(1, dt * 4));
      return;
    }
    this.time += dt;

    // Multi-frequency gust envelope (natural gusts rather than pure sine)
    const n1 = valueNoise2D(this.time * 0.14, 3.7, 901);
    const n2 = valueNoise2D(this.time * 0.38, 11.2, 902);
    const n3 = valueNoise2D(this.time * 0.85, 23.4, 903);
    const rawGust = n1 * 0.55 + n2 * 0.32 + n3 * 0.13;
    const targetGust = clamp(rawGust * 1.35 - 0.15, 0.08, 1.0);
    this.gustEnvelope = lerp(this.gustEnvelope, targetGust, Math.min(1, dt * 1.8));

    // Subtle wind direction wander
    const dirShift = (valueNoise2D(this.time * 0.07, 1.1, 904) - 0.5) * 0.55;
    const a = 0.54 + dirShift;
    this.angle = a;
    this.direction.x = Math.cos(a);
    this.direction.z = Math.sin(a);

    const targetSpeed = this.baseStrength * this.weatherMultiplier * (0.35 + 0.95 * this.gustEnvelope);
    this.currentSpeed = lerp(this.currentSpeed, targetSpeed, Math.min(1, dt * 2.5));
    this.turbulence = this.currentSpeed * (0.4 + n3 * 0.6);
  }

  /**
   * Sample spatial wind vector at (x, y, z)
   */
  sampleAt(x, y, z, out = { x: 0, y: 0, z: 0 }) {
    const t = this.time;
    const phase = x * 0.22 + z * 0.18 - t * (1.2 + this.currentSpeed * 1.8);
    const wave = Math.sin(phase) * 0.5 + valueNoise2D(x * 0.15 + t * 0.4, z * 0.15 - t * 0.3, 911);
    const heightFactor = clamp(0.45 + y * 0.12, 0.4, 1.6);
    const mag = this.currentSpeed * (0.65 + 0.55 * wave) * heightFactor;
    out.x = this.direction.x * mag;
    out.y = (wave - 0.5) * this.currentSpeed * 0.25;
    out.z = this.direction.z * mag;
    return out;
  }
}
