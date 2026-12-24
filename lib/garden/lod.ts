/**
 * Economia de placa: 0 = nao desenha, 1 = molde leve, 2 = molde detalhado.
 * A folga entre entrar e sair de cada faixa evita piscar na fronteira.
 */
export type Lod = 0 | 1 | 2;

export function lodLevel(current: Lod, distance: number, far: number): Lod {
  if (distance > far + (current > 0 ? 4 : 0)) return 0;
  return distance < (current === 2 ? 9 : 7) ? 2 : 1;
}
