"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { AirLife } from "@/components/3d/AirLife";
import { Cordyline } from "@/components/3d/Cordyline";
import { SpecimenEffects } from "@/components/3d/SpecimenEffects";
import { SpecimenLens } from "@/components/3d/SpecimenLens";
import { FocusRig } from "@/components/3d/scene/FocusRig";
import { useFocus } from "@/lib/garden/focus";
import { Fauna } from "@/components/3d/Fauna";
import { FishDeck } from "@/components/3d/FishDeck";
import { FlyingLeaf } from "@/components/3d/FlyingLeaf";
import { Foliage } from "@/components/3d/Foliage";
import { Forest } from "@/components/3d/Forest";
import { GardenBeds } from "@/components/3d/GardenBeds";
import { ForestFloor } from "@/components/3d/ForestFloor";
import { GroundCover } from "@/components/3d/GroundCover";
import { Buildings } from "@/components/3d/Buildings";
import { Places } from "@/components/3d/Places";
import { Stream } from "@/components/3d/Stream";
import { TrailDetails } from "@/components/3d/TrailDetails";
import { Greenhouse } from "@/components/3d/Greenhouse";
import { Horizon } from "@/components/3d/Horizon";
import { Lake } from "@/components/3d/Lake";
import { Meadow } from "@/components/3d/Meadow";
import { NearGrass } from "@/components/3d/NearGrass";
import { Petals } from "@/components/3d/Petals";
import { MessageLeaves } from "@/components/3d/MessageLeaves";
import { CameraRig, type Framing } from "@/components/3d/scene/CameraRig";
import { Lighting } from "@/components/3d/scene/Lighting";
import { useLeafFlow } from "@/components/3d/scene/useLeafFlow";
import { WalkRig } from "@/components/3d/scene/WalkRig";
import type { TreeSceneProps } from "@/components/3d/scene/types";
import { Shore } from "@/components/3d/Shore";
import { Sky } from "@/components/3d/Sky";
import { SunShafts } from "@/components/3d/SunShafts";
import { Terrain } from "@/components/3d/Terrain";
import { TreeBark } from "@/components/3d/TreeBark";
import { Vapors } from "@/components/3d/Vapors";
import { useSurfaceTextures } from "@/hooks/useSurfaceTextures";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import { MESSAGE_LEAF_COUNT } from "@/lib/theme/scene-tokens";
import { generateTree, type TreeData } from "@/lib/tree/generateTree";
import { useSceneStatus } from "@/store/useSceneStatus";
import type { QualityConfig } from "@/types/performance";

/** so o perfil alto baixa o codigo de pos-processamento */
const PostEffects = lazy(() => import("@/components/3d/scene/PostEffects"));

const TREE_OFFSET = new THREE.Vector3(0, 0, 0);

type WorldProps = TreeSceneProps & {
  quality: QualityConfig;
  /** muda quando algum ajuste exige refazer a cena */
  buildKey: string;
};

/** parte da barra que cabe a cada fase; o resto e o download do codigo da cena */
const BAKE_FROM = 0.1;
const BAKE_SHARE = 0.32;
const BUILD_FROM = BAKE_FROM + BAKE_SHARE;

/**
 * A paisagem entra em cena uma parte por quadro. Montar tudo de uma vez travaria
 * a aba por segundos com a tela parada; assim cada parte compila o proprio shader
 * no quadro dela e a barra de carregamento acompanha.
 */
const BUILD_STEPS = [
  "Acendendo o céu",
  "Erguendo as montanhas",
  "Enchendo o lago",
  "Plantando a floresta",
  "Semeando o campo",
  "Montando o píer e a cabana",
  "Espalhando pedras e samambaias",
  "Crescendo o tronco",
  "Abrindo as folhas",
  "Soltando os pássaros",
] as const;

/** quadros extras sob o veu: sombras, reflexo e nuvens assentam antes de aparecer */
const SETTLE_FRAMES = 4;

/** Espera as texturas assadas antes de montar qualquer coisa que dependa delas. */
export function World(props: WorldProps) {
  const { gl } = useThree();
  const { surfaceResolution, anisotropy, postprocessing, occlusion } = props.quality;
  const advance = useSceneStatus((state) => state.advance);
  const surfaces = useSurfaceTextures(
    gl,
    surfaceResolution,
    anisotropy,
    useCallback((part: number) => advance(BAKE_FROM + part * BAKE_SHARE, "Esculpindo casca, pedra e folha"), [advance]),
  );
  const [effectsReady, setEffectsReady] = useState(false);

  return (
    <>
      {surfaces ? (
        // a chave muda junto com as texturas: material nenhum sobrevive a textura
        // que ele guardou (era isso que deixava a copa preta ao trocar de perfil)
        <Landscape
          key={`${props.buildKey}-${surfaces.barkColor.uuid}`}
          {...props}
          surfaces={surfaces}
          finishReady={!postprocessing || effectsReady}
        />
      ) : null}
      {postprocessing ? (
        <Suspense fallback={null}>
          <PostEffects occlusion={occlusion} onReady={() => setEffectsReady(true)} />
        </Suspense>
      ) : null}
    </>
  );
}

/** metade do campo de visao vertical (38 graus), ver TreeScene */
const HALF_VIEW = Math.tan(THREE.MathUtils.degToRad(19));

/** a proporcao da tela decide a distancia: em retrato a copa tambem precisa caber */
function frameTree(tree: TreeData, aspect: number): Framing {
  const height = Math.max(2.5, tree.height);
  const radius = Math.max(1.4, tree.crownRadius);
  const base = Math.max(height * 1.5, radius * 2.7) * 1.12;
  const toFitCrown = (radius * 0.86) / (HALF_VIEW * aspect);
  return {
    height,
    distance: THREE.MathUtils.clamp(toFitCrown, base, base * 1.75),
    targetY: height * 0.46,
    cameraY: height * 0.44,
  };
}

function Landscape(props: WorldProps & { surfaces: SurfaceTextures; finishReady: boolean }) {
  const { quality, surfaces, seed, isMobile, reduceMotion, sensoryMode, emotionalProfile, introActive } = props;
  const { finishReady } = props;
  const { advance, finish } = useSceneStatus.getState();
  const still = sensoryMode === "minimal";
  const animate = !still && !reduceMotion;

  const tree = useMemo(
    () =>
      generateTree({
        seed,
        maxOrder: quality.branchOrder,
        trunkHeight: 2.35,
        trunkRadius: 0.27,
        leafTarget: quality.sprigCount,
        messageLeafCount: MESSAGE_LEAF_COUNT,
        leafDensity: quality.leafDensity,
      }),
    [quality.branchOrder, quality.leafDensity, quality.sprigCount, seed],
  );
  // arredondado: a barra do navegador movel nao pode reenquadrar a cena
  const aspect = useThree(({ size }) => Math.round((size.width / Math.max(1, size.height)) * 5) / 5 || 0.4);
  const framing = useMemo(() => frameTree(tree, aspect), [aspect, tree]);

  const focused = useFocus((state) => state.focus !== null);
  const flow = useLeafFlow({ ...props, leafCount: tree.messageLeaves.length });
  const busy = flow.phase !== "idle";

  const calm = sensoryMode === "calm";
  const windStrength = quality.windStrength * emotionalProfile.wind * (still ? 0 : calm ? 0.45 : 1);

  /** brisa que passa pelo chao: 0 parado, 1 normal */
  const breeze = animate ? Math.min(1.2, windStrength / quality.windStrength) : 0;

  // menos bichos e menos polen quando a pessoa pede calma; nada disso no minimo
  const crowd = Math.min(1, 0.35 + emotionalProfile.particleIntensity) * (calm ? 0.35 : 1);
  const some = (count: number) => Math.max(1, Math.round(count * crowd));

  const [built, setBuilt] = useState(0);
  const settledRef = useRef(0);
  const complete = built >= BUILD_STEPS.length;
  useFrame(() => {
    if (!complete) {
      setBuilt((value) => Math.min(BUILD_STEPS.length, value + 1));
      advance(BUILD_FROM + ((built + 1) / (BUILD_STEPS.length + 1)) * (1 - BUILD_FROM), BUILD_STEPS[built]);
      return;
    }
    if (!finishReady || settledRef.current > SETTLE_FRAMES) return;
    settledRef.current += 1;
    // o veu so sai depois de a cena INTEIRA ter sido desenhada
    if (settledRef.current === SETTLE_FRAMES) finish();
  });
  /** a parte `step` da paisagem ja pode entrar? */
  const has = (step: number) => built > step;

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    console.info(
      `[arvore] semente ${seed} | ${tree.branches.length} galhos | ${tree.leaves.length} raminhos | ` +
        `altura ${tree.height.toFixed(2)} | copa ${tree.crownRadius.toFixed(2)}`,
    );
  }, [seed, tree]);

  return (
    <>
      <Lighting
        sceneVariant={props.sceneVariant}
        shadowMapSize={quality.shadowMapSize}
        shadowInterval={still ? 0 : quality.shadowInterval}
        shadowExtent={Math.max(7, tree.crownRadius * 1.9, tree.height * 0.95)}
        targetY={framing.targetY}
        ambientScale={emotionalProfile.ambientLight}
        assembling={!complete}
      />

      {has(0) ? <Sky sceneVariant={props.sceneVariant} clouds={quality.clouds} animate={animate} /> : null}
      {has(1) ? (
        <Terrain surfaces={surfaces} terrain={quality.terrain} receiveShadow crownRadius={tree.crownRadius} />
      ) : null}
      {has(2) ? <Lake water={quality.water} animate={animate} /> : null}
      {has(3) ? <Forest forest={quality.forest} /> : null}
      {has(5) ? <FishDeck animate={animate} seed={seed} /> : null}
      {has(2) ? <Stream animate={animate} /> : null}
      {has(5) ? <Buildings /> : null}
      {has(6) ? <Places breeze={breeze} /> : null}
      {has(6) ? <TrailDetails breeze={breeze} /> : null}
      {has(5) ? <Greenhouse count={quality.garden} seed={seed} breeze={breeze} /> : null}
      {has(4) ? (
        <Meadow
          grass={quality.grass}
          farGrass={quality.farGrass}
          flowers={quality.flowers}
          seed={seed}
          breeze={breeze}
        />
      ) : null}
      {has(4) ? <GardenBeds count={quality.garden} seed={seed} breeze={breeze} /> : null}
      {has(4) ? <Cordyline breeze={breeze} /> : null}
      {props.walking && !introActive && complete ? <SpecimenLens /> : null}
      {focused ? <SpecimenEffects count={quality.garden} seed={seed} /> : null}
      {has(4) && props.walking && !introActive && quality.nearGrass > 0 ? (
        <NearGrass count={quality.nearGrass} blades={quality.grass.blades} seed={seed} breeze={breeze} />
      ) : null}
      {has(5) ? (
        <>
          <Shore reeds={quality.reeds} lilies={quality.lilies} breeze={breeze} animate={animate} />
          <Horizon animate={animate} />
        </>
      ) : null}
      {has(6) ? (
        <>
          <ForestFloor surfaces={surfaces} quality={quality} seed={seed} breeze={breeze} />
          <GroundCover
            surfaces={surfaces}
            quality={quality}
            seed={seed}
            crownRadius={tree.crownRadius}
            windStrength={reduceMotion ? windStrength * 0.35 : windStrength}
          />
        </>
      ) : null}
      {has(9) && animate ? (
        <>
          <Petals count={some(quality.petals)} seed={seed} />
          <Fauna
            birds={some(quality.birds)}
            butterflies={some(quality.butterflies)}
            seed={seed}
            dimmed={busy || introActive}
          />
          <AirLife
            surfaces={surfaces}
            motes={some(quality.windParticles)}
            fireflies={some(quality.fireflies)}
            seeds={some(quality.seeds)}
            fallingLeaves={some(Math.round(quality.litter / 20))}
            crownRadius={tree.crownRadius}
            crownHeight={tree.height}
            seed={seed}
            dimmed={busy || introActive}
          />
          <SunShafts
            count={some(quality.sunShafts)}
            crownCenter={tree.crownCenter}
            crownRadius={tree.crownRadius}
            seed={seed}
            dimmed={busy || introActive}
          />
          <Vapors density={quality.detail * (calm ? 0.6 : 1)} dimmed={busy || introActive} />
        </>
      ) : null}

      <group position={TREE_OFFSET}>
        {has(7) ? (
          <TreeBark
            surfaces={surfaces}
            branches={tree.branches}
            roots={tree.roots}
            detail={quality.detail}
            reliefSteps={quality.barkRelief}
            windStrength={windStrength}
            reduceMotion={reduceMotion}
          />
        ) : null}
        {has(8) ? (
          <>
            <Foliage
              surfaces={surfaces}
              leaves={tree.leaves}
              crownCenter={tree.crownCenter}
              crownRadius={tree.crownRadius}
              sprig={quality.sprig}
              windStrength={windStrength}
              reduceMotion={reduceMotion}
            />
            <MessageLeaves
              leaves={tree.messageLeaves}
              styles={props.leafStyles}
              windStrength={windStrength}
              reduceMotion={reduceMotion}
              isMobile={isMobile}
              hiddenIndex={busy ? flow.active : null}
              hoveredIndex={flow.hovered}
              readIndices={flow.read}
              onHover={flow.handleHover}
              onSelect={flow.pickLeaf}
            />
          </>
        ) : null}
      </group>

      <FlyingLeaf
        leaf={flow.active === null ? null : (tree.messageLeaves[flow.active] ?? null)}
        style={flow.active === null ? null : (props.leafStyles[flow.active] ?? null)}
        treeOffset={TREE_OFFSET}
        phase={flow.phase}
        reduceMotion={reduceMotion}
        upright={props.leafUpright}
        onArrive={flow.handleArrive}
        onReturned={flow.handleReturned}
      />

      {props.walking && !introActive && focused ? (
        <FocusRig reduceMotion={reduceMotion} />
      ) : props.walking && !introActive ? (
        <WalkRig reduceMotion={reduceMotion} still={still} />
      ) : (
        <CameraRig
        seed={seed}
        framing={framing}
        introActive={introActive}
        busy={busy}
        reduceMotion={reduceMotion}
        still={still}
        isMobile={isMobile}
        />
      )}
    </>
  );
}
