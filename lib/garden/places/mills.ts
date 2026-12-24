/** Cataventos ao longo da trilha do pavilhao, virados para quem chega. */
export const MILLS = [
  { id: "catavento", x: 21.6, z: 15.4, yaw: -1.9 },
  { id: "catavento-2", x: 23.4, z: 10.6, yaw: -1.3 },
  { id: "catavento-3", x: 25.8, z: 14.8, yaw: -1.8 },
  { id: "catavento-4", x: 27.6, z: 10, yaw: -1.4 },
  { id: "catavento-5", x: 29, z: 14.4, yaw: -1.7 },
] as const;

/** torque do vento contra o atrito do eixo: acelera devagar e para devagar */
export function stepMill(spin: { angle: number; speed: number }, wind: number, dt: number) {
  const step = Math.min(dt, 0.05);
  spin.speed += (Math.max(0, wind) * 2.4 - spin.speed * 0.8) * step;
  spin.angle += spin.speed * step;
}
