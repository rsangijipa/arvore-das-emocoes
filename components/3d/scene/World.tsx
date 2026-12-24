"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { lazy, useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { AirLife } from "@/components/3d/AirLife";
import { Fauna } from "@/components/3d/Fauna";
import { FlyingLeaf } from "@/components/3d/FlyingLeaf";
import { Foliage } from "@/components/3d/Foliage";
import { Forest } from "@/components/3d/Forest";
import { ForestFloor } from "@/components/3d/ForestFloor";
import { GroundCover } from "@/components/3d/GroundCover";
import { Horizon } from "@/components/3d/Horizon";
import { Lake } from "@/components/3d/Lake";
import { Meadow } from "@/components/3d/Meadow";
import { MessageLeaves } from "@/components/3d/MessageLeaves";
import { CameraRig, type Framing } from "@/components/3d/scene/CameraRig";
import { Lighting } from "@/components/3d/scene/Lighting";
import { useLeafFlow } from "@/components/3d/scene/useLeafFlow";
import type { TreeSceneProps } from "@/components/3d/scene/types";
import { Shore } from "@/components/3d/Shore";
import { Sky } from "@/components/3d/Sky";
import { SunShafts } from "@/components/3d/SunShafts";
import { Terrain } from "@/components/3d/Terrain";
import { TreeBark } from "@/components/3d/TreeBark";
import { Vapors } from "@/components/3d/Vapors";
import { useGpuResource } from "@/hooks/useGpuResource";
import { createSurfaceTextures, type SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import { MESSAGE_LEAF_COUNT } from "@/lib/theme/scene-tokens";
import { generateTree, type TreeData } from "@/lib/tree/generateTree";
import type { QualityConfig } from "@/types/performance";

/** so o perfil alto baixa o codigo de pos-processamento */
const PostEffects = lazy(() => import("@/components/3d/scene/PostEffects"));

const TREE_OFFSET = new THREE.Vector3(0, 0, 0);

type WorldProps = TreeSceneProps & { quality: QualityConfig };

/** Espera as texturas assadas antes de montar qualquer coisa que dependa delas. */
export function World(props: WorldProps) {
  const { gl } = useThree();
  const resolution = props.quality.surfaceResolution;
  const surfaces = useGpuResource(useCallback(() => createSurfaceTextures(gl, resolution), [gl, resolution]));

  return (
    <>
      {surfaces ? <Landscape key={props.quality.profile} {...props} surfaces={surfaces} /> : null}
      {props.quality.postprocessing ? <PostEffects /> : null}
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

function Landscape(props: WorldProps & { surfaces: SurfaceTextures }) {
  const { quality, surfaces, seed, isMobile, reduceMotion, sensoryMode, emotionalProfile, introActive } = props;
  const { onSceneReady } = props;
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

  const flow = useLeafFlow({ ...props, leafCount: tree.messageLeaves.length });
  const busy = flow.phase !== "idle";

  const calm = sensoryMode === "calm";
  const windStrength = quality.windStrength * emotionalProfile.wind * (still ? 0 : calm ? 0.45 : 1);

  /** brisa que passa pelo chao: 0 parado, 1 normal */
  const breeze = animate ? Math.min(1.2, windStrength / quality.windStrength) : 0;

  // menos bichos e menos polen quando a pessoa pede calma; nada disso no minimo
  const crowd = Math.min(1, 0.35 + emotionalProfile.particleIntensity) * (calm ? 0.35 : 1);
  const some = (count: number) => Math.max(1, Math.round(count * crowd));

  // o veu de carregamento so sai depois do primeiro quadro desenhado
  const framesRef = useRef(0);
  useFrame(() => {
    framesRef.current += 1;
    if (framesRef.current === 3) onSceneReady();
  });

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
      />

      <Sky sceneVariant={props.sceneVariant} clouds={quality.clouds} animate={animate} />
      <Terrain surfaces={surfaces} terrain={quality.terrain} receiveShadow crownRadius={tree.crownRadius} />
      <Lake water={quality.water} animate={animate} />
      <Forest forest={quality.forest} />
      <Meadow
        grass={quality.grass}
        flowers={quality.flowers}
        seed={seed}
        breeze={breeze}
      />
      <Shore reeds={quality.reeds} lilies={quality.lilies} breeze={breeze} animate={animate} />
      <Horizon animate={animate} />
      <ForestFloor surfaces={surfaces} quality={quality} seed={seed} breeze={breeze} />
      <GroundCover
        surfaces={surfaces}
        quality={quality}
        seed={seed}
        crownRadius={tree.crownRadius}
        windStrength={reduceMotion ? windStrength * 0.35 : windStrength}
      />
      {animate ? (
        <>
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
        <TreeBark
          surfaces={surfaces}
          branches={tree.branches}
          roots={tree.roots}
          detail={quality.detail}
          reliefSteps={quality.barkRelief}
          windStrength={windStrength}
          reduceMotion={reduceMotion}
        />
        <Foliage
          surfaces={surfaces}
          leaves={tree.leaves}
          crownCenter={tree.crownCenter}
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

      <CameraRig
        seed={seed}
        framing={framing}
        introActive={introActive}
        busy={busy}
        reduceMotion={reduceMotion}
        still={still}
        isMobile={isMobile}
      />
    </>
  );
}
