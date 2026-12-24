# Jardim, primeira entrega: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Caminhar em primeira pessoa pelo vale, com chão convincente de perto e um canteiro de orquídeas, rosas e hibiscos à beira do lago, com grama que se dobra e pétalas no ar.

**Architecture:** Lógica pura em `lib/garden/` (caminhada, canteiros, geometria, espalhamento), desenhada por componentes novos em `components/3d/`. A posição de quem caminha é um uniform único lido pelo material de planta.

**Tech Stack:** Next 16.1.6, React 19, three 0.179.1, @react-three/fiber 9, Electron (`desktop/`), Vitest (novo, só dev).

**Spec:** `docs/superpowers/specs/2026-12-24-jardim-design.md`

## Global Constraints

- Branch `jardim`. Sem motor de física. Nenhuma dependência nova além de `vitest`.
- Nada de modelos, fotos ou texturas baixadas: tudo gerado em código.
- Comentários em português sem acentos, como no resto do código; texto de interface em português com acentos.
- Altura dos olhos 1,6 m; raio da clareira 26 m.
- Meta: 60 fps em 1080p no perfil `high` numa RTX 3050 6 GB.
- Folhas com mensagens, órbita, perfis e `desktop/` continuam funcionando.
- Todo material novo passa por `attachAtmosphere` (ou `createPlantMaterial`, que já passa).
- Todo commit termina com `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

- Alt+Tab com uma tecla apertada: a pessoa não pode continuar andando (Task 2).
- Quadro longo (janela minimizada, cena refeita): sem salto através da água ou do limite (Task 1).
- Trocar o perfil gráfico enquanto caminha: a pose é mantida (Task 2).
- Teclar em um campo de texto ou com um painel aberto: não anda (Task 2).
- `prefers-reduced-motion` ou modo mínimo: sem pétalas e sem balanço de cabeça (Task 6).

---

### Task 1: Matemática da caminhada

**Files:** Create `lib/garden/walk.ts`, `lib/garden/walk.test.ts`, `vitest.config.mts`. Modify `package.json` (`"test": "vitest run"`).

**Interfaces — Produces:**
`EYE_HEIGHT = 1.6`, `WALK_SPEED = 1.8`, `RUN_SPEED = 3.6`, `CLEARING_RADIUS = 26`, `TRUNK_RADIUS = 0.75`;
`type WalkPose = { x: number; z: number; yaw: number; pitch: number }`;
`type WalkInput = { forward: number; strafe: number; run: boolean }` (forward e strafe em -1..1);
`canStand(x: number, z: number): boolean`; `stepWalk(pose: WalkPose, input: WalkInput, dt: number): WalkPose`.

- [ ] **Step 1:** `npm install` e `npm install -D vitest`. Config com alias `@` para a raiz.
- [ ] **Step 2:** Escrever os testes:

```ts
const at = (x: number, z: number, yaw = 0) => ({ x, z, yaw, pitch: 0 });
const go = { forward: 1, strafe: 0, run: false };

test("yaw 0 anda para -Z na velocidade de caminhada", () => {
  const next = stepWalk(at(0, 8), go, 0.05);
  expect(next.x).toBeCloseTo(0);
  expect(next.z).toBeCloseTo(8 - WALK_SPEED * 0.05);
});
test("diagonal nao e mais rapida", () => {
  const next = stepWalk(at(0, 8), { forward: 1, strafe: 1, run: false }, 0.05);
  expect(Math.hypot(next.x, next.z - 8)).toBeCloseTo(WALK_SPEED * 0.05);
});
test("quadro longo conta como no maximo 0.05 s", () => {
  expect(stepWalk(at(0, 8), go, 3).z).toBeCloseTo(8 - WALK_SPEED * 0.05);
});
test("nao sai da clareira, nao entra no tronco nem no lago", () => {
  expect(canStand(0, CLEARING_RADIUS + 0.1)).toBe(false);
  expect(canStand(0, 0.2)).toBe(false);
  expect(canStand(LAKE_CENTER.x, LAKE_CENTER.y)).toBe(false);
  expect(canStand(0, 8)).toBe(true);
});
test("na borda desliza no eixo livre", () => {
  const next = stepWalk(at(25.99, 0, 0), { forward: 1, strafe: 1, run: false }, 0.05);
  expect(next.z).toBeLessThan(0);
  expect(Math.hypot(next.x, next.z)).toBeLessThanOrEqual(CLEARING_RADIUS);
});
```

- [ ] **Step 3:** `npm test`, esperado FAIL (módulo não existe).
- [ ] **Step 4:** Implementar. Frente = `(-sin yaw, -cos yaw)`, direita = `(cos yaw, -sin yaw)`. Seco: `terrainHeight > WATER_LEVEL + 0.12 || lakeDistance > 1.7`. Se o passo inteiro for proibido, tentar só X, depois só Z.
- [ ] **Step 5:** `npm test`, esperado PASS. Commit `Matematica da caminhada`.

### Task 2: Modo caminhar na cena e na interface

**Files:** Create `lib/garden/walker.ts`, `lib/garden/keys.ts`, `lib/garden/keys.test.ts`, `components/3d/scene/WalkRig.tsx`. Modify `components/3d/scene/types.ts`, `components/3d/scene/World.tsx`, `components/experience/ExperienceRoot.tsx`.

**Interfaces — Consumes:** Task 1. **Produces:**
`WALKER = { uWalker: { value: THREE.Vector3 } }` com (x, z, raio de influencia; 0 = desligado) e `walkerPose: WalkPose` persistente no modulo;
`createKeyState(): { down(code: string): void; up(code: string): void; clear(): void; read(): WalkInput }`;
`TreeSceneProps.walking: boolean`; `<WalkRig reduceMotion={boolean} still={boolean} />`.

- [ ] **Step 1:** Testes: `KeyW` e `ArrowUp` dão `forward 1`; `KeyA` e `ArrowLeft` dão `strafe -1`; opostos se anulam; `ShiftLeft` liga `run`; depois de `clear()` tudo é zero.
- [ ] **Step 2:** `npm test` FAIL, implementar `keys.ts`, `npm test` PASS.
- [ ] **Step 3:** `WalkRig`: teclas em `window`, ignorando eventos cujo alvo é `input`, `textarea`, `select` ou está dentro de `[role="dialog"]`; `clear()` em `blur` e `visibilitychange`; arrastar no canvas gira `yaw` e `pitch` (pitch limitado a ±1.2 rad); `camera.position.y = terrainHeight + EYE_HEIGHT`; `camera.fov = 60` ao entrar e 38 ao sair, com `updateProjectionMatrix()`; `WALKER.uWalker.value.set(x, z, 0.9)` por quadro e raio 0 ao desmontar. Pose inicial `{ x: 0, z: 9, yaw: 0, pitch: -0.05 }`.
- [ ] **Step 4:** Em `World.tsx` renderizar `walking ? <WalkRig/> : <CameraRig/>`. Em `ExperienceRoot.tsx` estado `walking`, tecla `C`, botão `hud-panel` "Caminhar" / "Voltar à órbita" à esquerda do botão "Gráficos"; `Escape` sai do modo quando nenhum painel está aberto. Escondido no toque (`isMobile`).
- [ ] **Step 5:** `npm run dev` e conferir: andar, olhar, abrir uma folha caminhando, voltar à órbita, trocar o perfil gráfico andando (pose mantida), Alt+Tab com `W` apertado (para).
- [ ] **Step 6:** `npx tsc --noEmit && npm run lint && npm test`. Commit `Modo caminhar`.

### Task 3: Canteiro com orquídeas, rosas e hibiscos

**Files:** Create `lib/garden/beds.ts`, `lib/garden/beds.test.ts`, `lib/garden/flowerGeometry.ts`, `components/3d/GardenBeds.tsx`. Modify `lib/environment/scatter.ts`, `types/performance.ts`, `lib/theme/scene-tokens.ts`, `components/3d/scene/World.tsx`.

**Interfaces — Produces:**
`type GardenSpecies = "orchid" | "rose" | "hibiscus"`; `type Bed = { id: string; x: number; z: number; radius: number; species: GardenSpecies }`;
`BEDS: readonly Bed[]`; `bedAt(x: number, z: number): Bed | null`;
`scatterBed(bed: Bed, count: number, seed: number): PlantInstances`;
`createGardenFlower(species: GardenSpecies, seed: number): THREE.BufferGeometry` (metros, base em y = 0, cores por vertice);
`QualityConfig.garden: number` plantas por canteiro: ultra 90, high 65, medium 40, safe 18 (entra no dial `meadow`).

Pontos de partida dos canteiros (raio 1,4): rosas (-2, -11), hibiscos (1, -13.5), orquídeas (-4, -14.5). Mover se o teste reprovar.

- [ ] **Step 1:** Testes: todo canteiro está inteiro dentro de `CLEARING_RADIUS`, fora da água (`isDry`) e com `trailDistance > radius`; canteiros não se sobrepõem; `scatterBed(bed, 65, 7)` devolve 65 matrizes, todas com `bedAt === bed`, e é determinístico; nenhuma posição de `scatterGrass(15000, 24, 7)` ou `scatterFlowers(420, 17, 5, 7)` cai em um canteiro; cada `createGardenFlower` tem altura entre 0,2 e 1,6 m.
- [ ] **Step 2:** `npm test` FAIL.
- [ ] **Step 3:** Implementar. Em `scatter.ts`, rejeitar pontos com `bedAt`. Geometrias com `MeshSink` e `addRibbon` de `meadowGeometry.ts`: rosa em arbusto com pétalas em espiral; hibisco com cinco pétalas largas e coluna central; orquídea com haste arqueada, sépalas e labelo. Referências de forma e cor no repositório Sangi3D, `Cenas 3D/Jogos/7 - Cenas 3D/`: `30-rosa-de-jardim` (`createRosePetalGeometry`), `36-jardim-de-orquideas` (`buildAnatomicalFlower`), `08-hibiscus-rosa-sinensis`.
- [ ] **Step 4:** `GardenBeds({ count, seed, breeze })` com `createPlantMaterial({ meadow: false, glow: "#FFF2D8", roughness: 0.55 })`, `plantInstances` (com `castShadow: true`) e `Meshes`, no mesmo passo "Semeando o campo" do `Meadow`.
- [ ] **Step 5:** `npm test` PASS; conferir visualmente de perto, caminhando; `npx tsc --noEmit && npm run lint`. Commit `Canteiro de orquideas, rosas e hibiscos`.

### Task 4: Plantas que se dobram à passagem

**Files:** Modify `lib/environment/plantMaterial.ts`. Create `lib/environment/plantMaterial.test.ts`.

**Interfaces — Consumes:** `WALKER.uWalker`. **Produces:** `PlantUniforms.uWalker`.

- [ ] **Step 1:** Teste: `createPlantMaterial(...).uniforms.uWalker === WALKER.uWalker` para dois materiais. Rodar, FAIL.
- [ ] **Step 2:** No `VERTEX_MAIN`: `press = uWalker.z > 0 ? 1 - smoothstep(0, uWalker.z, distancia da raiz) : 0`; somar a `push`, para longe de quem passa, `press * 0.7 * pow(plantHeight, 1.0)` convertido para o espaco da instancia. Chave de cache `plant-v4-`.
- [ ] **Step 3:** `npm test` PASS; conferir que a grama abre ao passar e que em órbita nada muda. Commit `Grama se dobra a passagem`.

### Task 5: Chão de perto

**Files:** Create `lib/garden/nearGrass.ts`, `lib/garden/nearGrass.test.ts`, `components/3d/NearGrass.tsx`. Modify `components/3d/Terrain.tsx`, `types/performance.ts`, `lib/theme/scene-tokens.ts`, `components/3d/scene/World.tsx`.

**Interfaces — Produces:** `scatterNearGrass(cx: number, cz: number, radius: number, count: number, seed: number): PlantInstances`; `QualityConfig.nearGrass: number`: ultra 5000, high 3000, medium 1500, safe 0 (dial `meadow`).

- [ ] **Step 1:** Testes: nunca mais que `count`; tudo dentro de `radius` de (cx, cz); nenhuma touceira em canteiro, trilha ou água; duas chamadas com centros a 2 m devolvem posições idênticas na área comum (grade de células com semente por célula). Rodar, FAIL.
- [ ] **Step 2:** Implementar, PASS.
- [ ] **Step 3:** `NearGrass`: só quando `walking`; raio 7 m; refazer as matrizes no mesmo `InstancedMesh` quando quem caminha andar mais de 1 m; `uReach = 7` medido a partir de `uWalker.xy` (opção nova `followWalker: boolean` em `createPlantMaterial`, padrão `false`).
- [ ] **Step 4:** Em `Terrain.tsx`, depois da relva, camada fina para `eyeDistance < 8.0`: segunda amostra de `uMeadow` e `uSoil` em `xz * 1.9` modulando cor e `tilt`, com desvanecimento entre 5 e 8 m. Chave `terrain-v11`.
- [ ] **Step 5:** Conferir de perto, sem emenda nem “pulo” de touceiras ao andar. `npx tsc --noEmit && npm run lint && npm test`. Commit `Chao de perto`.

### Task 6: Pétalas no ar

**Files:** Create `components/3d/Petals.tsx`. Modify `types/performance.ts`, `lib/theme/scene-tokens.ts`, `components/3d/scene/World.tsx`.

**Interfaces — Consumes:** `BEDS`, `WALKER.uWalker`. **Produces:** `QualityConfig.petals: number`: ultra 160, high 110, medium 60, safe 20 (dial `life`).

- [ ] **Step 1:** `Petals({ count, seed })`: quads instanciados, queda e deriva no vertex shader (mesma direção de vento de `windSway`), nascendo sobre os canteiros, com um sopro para longe de quem passa; cor por espécie.
- [ ] **Step 2:** Montar junto de `Fauna` (bloco `has(9) && animate`), com a contagem passando por `some()`.
- [ ] **Step 3:** Conferir que somem com movimento reduzido e no modo mínimo. Commit `Petalas no ar`.

### Task 7: Conferência e programa de Windows

**Files:** Modify `README.md`.

- [ ] **Step 1:** `npx tsc --noEmit && npm run lint && npm test && npm run build`, tudo sem erro.
- [ ] **Step 2:** `cd desktop && npm install && npm run dist`; saem os dois executáveis em `desktop/dist`.
- [ ] **Step 3:** Na RTX 3050, 1080p, perfil `high`, contador de FPS ligado: anotar o FPS parado no canteiro, andando e em órbita. Abaixo de 60, reduzir `nearGrass` e `garden` antes de qualquer outra coisa e anotar.
- [ ] **Step 4:** README: seção "Jardim" com os controles. Commit `Documenta o jardim`.
