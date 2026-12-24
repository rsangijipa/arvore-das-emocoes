import type { WalkInput } from "@/lib/garden/walk";

/** botoes de direcao na tela: valem como as teclas, mas quem os aperta esta fora da cena */
export const padKeys = createKeyState();

/** teclado e botoes ao mesmo tempo: soma sem passar do passo cheio */
export function mergeInput(a: WalkInput, b: WalkInput): WalkInput {
  const axis = (value: number) => Math.max(-1, Math.min(1, value));
  return { forward: axis(a.forward + b.forward), strafe: axis(a.strafe + b.strafe), run: a.run || b.run };
}

/** Teclas apertadas, pelo `KeyboardEvent.code`: vale para qualquer layout de teclado. */
export function createKeyState() {
  const held = new Set<string>();
  const any = (...codes: string[]) => (codes.some((code) => held.has(code)) ? 1 : 0);
  return {
    down: (code: string) => void held.add(code),
    up: (code: string) => void held.delete(code),
    clear: () => held.clear(),
    read: (): WalkInput => ({
      forward: any("KeyW", "ArrowUp") - any("KeyS", "ArrowDown"),
      strafe: any("KeyD", "ArrowRight") - any("KeyA", "ArrowLeft"),
      run: any("ShiftLeft", "ShiftRight") === 1,
    }),
  };
}
