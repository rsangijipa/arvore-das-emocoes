import type { WalkInput } from "@/lib/garden/walk";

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
