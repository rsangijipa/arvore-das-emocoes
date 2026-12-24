import { expect, test } from "vitest";

import { createKeyState, mergeInput } from "@/lib/garden/keys";

test("W e seta para cima andam para a frente", () => {
  for (const code of ["KeyW", "ArrowUp"]) {
    const keys = createKeyState();
    keys.down(code);
    expect(keys.read().forward).toBe(1);
  }
});

test("A e seta esquerda andam para o lado", () => {
  for (const code of ["KeyA", "ArrowLeft"]) {
    const keys = createKeyState();
    keys.down(code);
    expect(keys.read().strafe).toBe(-1);
  }
});

test("opostos se anulam e Shift corre", () => {
  const keys = createKeyState();
  keys.down("KeyW");
  keys.down("KeyS");
  keys.down("ShiftLeft");
  expect(keys.read()).toEqual({ forward: 0, strafe: 0, run: true });
});

test("soltar e limpar zeram", () => {
  const keys = createKeyState();
  keys.down("KeyD");
  keys.up("KeyD");
  expect(keys.read().strafe).toBe(0);
  keys.down("KeyW");
  keys.down("ShiftRight");
  keys.clear();
  expect(keys.read()).toEqual({ forward: 0, strafe: 0, run: false });
});

test("teclado e botoes juntos nao dobram o passo", () => {
  const ahead = { forward: 1, strafe: 0, run: false };
  const aside = { forward: 1, strafe: -1, run: true };
  expect(mergeInput(ahead, aside)).toEqual({ forward: 1, strafe: -1, run: true });
});
