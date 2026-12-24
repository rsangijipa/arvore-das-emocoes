"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { FlyingLeafPhase } from "@/components/3d/FlyingLeaf";
import type { TreeSceneApi } from "@/components/3d/scene/types";

type LeafFlowOptions = {
  seed: number;
  leafCount: number;
  messageOpen: boolean;
  quoteMappingKey: string;
  onSceneApi: (api: TreeSceneApi) => void;
  onLeafPick: (leafIndex: number) => void;
  onLeafArrive: () => void;
  onLeafReleased: () => void;
  onHoverChange: (hovering: boolean) => void;
};

/**
 * Ciclo de vida da folha-mensagem: na copa -> voando -> aberta -> de volta.
 * Separado da cena para que o fluxo emocional nao dependa de nada visual.
 */
export function useLeafFlow({
  seed,
  leafCount,
  messageOpen,
  quoteMappingKey,
  onSceneApi,
  onLeafPick,
  onLeafArrive,
  onLeafReleased,
  onHoverChange,
}: LeafFlowOptions) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [phase, setPhase] = useState<FlyingLeafPhase>("idle");
  const [read, setRead] = useState<number[]>([]);

  const [prevSeed, setPrevSeed] = useState(seed);
  if (seed !== prevSeed) {
    setPrevSeed(seed);
    setActive(null);
    setPhase("idle");
    setRead([]);
    setHovered(null);
  }

  const [prevMappingKey, setPrevMappingKey] = useState(quoteMappingKey);
  if (quoteMappingKey !== prevMappingKey) {
    setPrevMappingKey(quoteMappingKey);
    setRead([]);
  }

  const [prevMessageOpen, setPrevMessageOpen] = useState(messageOpen);
  if (messageOpen !== prevMessageOpen) {
    setPrevMessageOpen(messageOpen);
    if (!messageOpen && phase === "held") setPhase("returning");
  }

  useEffect(() => {
    document.body.style.cursor = hovered === null ? "auto" : "pointer";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered]);

  const pickLeaf = useCallback(
    (index: number) => {
      if (phase !== "idle" || index < 0 || index >= leafCount) return;
      setActive(index);
      setPhase("flying");
      setHovered(null);
      onLeafPick(index);
    },
    [leafCount, onLeafPick, phase],
  );

  /** sorteia entre as ainda nao lidas; `leaving` e a folha que acabou de voltar */
  const drawLeaf = useCallback(
    (leaving: number | null) => {
      const others = Array.from({ length: leafCount }, (_, index) => index).filter((index) => index !== leaving);
      const unread = others.filter((index) => !read.includes(index));
      const pool = unread.length > 0 ? unread : others;
      return pool[Math.floor(Math.random() * pool.length)];
    },
    [leafCount, read],
  );

  /** "Outra folha" pedida enquanto a anterior ainda volta: espera, nao se perde */
  const queuedRef = useRef(false);

  const pickRandomLeaf = useCallback(() => {
    if (leafCount === 0) return;
    if (phase === "returning") {
      queuedRef.current = true;
      return;
    }
    pickLeaf(drawLeaf(null));
  }, [drawLeaf, leafCount, phase, pickLeaf]);

  useEffect(() => {
    onSceneApi({ pickRandomLeaf, pickLeaf });
  }, [onSceneApi, pickLeaf, pickRandomLeaf]);

  const handleArrive = useCallback(() => {
    setPhase("held");
    onLeafArrive();
  }, [onLeafArrive]);

  const handleReturned = useCallback(() => {
    setRead((current) => (active !== null && !current.includes(active) ? [...current, active] : current));
    onLeafReleased();
    if (queuedRef.current && leafCount > 1) {
      queuedRef.current = false;
      const next = drawLeaf(active);
      setActive(next);
      setPhase("flying");
      onLeafPick(next);
      return;
    }
    queuedRef.current = false;
    setActive(null);
    setPhase("idle");
  }, [active, drawLeaf, leafCount, onLeafPick, onLeafReleased]);

  // a cena pode remontar no meio da leitura (troca de perfil, contexto WebGL
  // restaurado): avisa a interface para ela nao esperar uma folha que ja nao existe
  const releaseOnUnmount = useRef<(() => void) | null>(null);
  useEffect(() => {
    releaseOnUnmount.current = phase === "idle" ? null : onLeafReleased;
  }, [onLeafReleased, phase]);
  useEffect(() => () => releaseOnUnmount.current?.(), []);

  const handleHover = useCallback(
    (index: number | null) => {
      setHovered(index);
      onHoverChange(index !== null);
    },
    [onHoverChange],
  );

  return { hovered, active, phase, read, pickLeaf, handleArrive, handleReturned, handleHover };
}
