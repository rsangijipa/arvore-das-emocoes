"use client";

import { useEffect, useState } from "react";

/**
 * Recurso de GPU com ciclo de vida de EFEITO, nao de memo.
 *
 * Textura assada mora num render target: `dispose` apaga o conteudo e ninguem o
 * refaz sozinho (diferente de geometria e material, que o three reenvia). Por
 * isso ela precisa nascer e morrer no mesmo par efeito/limpeza; com `useMemo`, a
 * dupla montagem do modo estrito deixaria a cena com texturas pretas.
 */
export function useGpuResource<T extends { dispose: () => void }>(create: () => T): T | null {
  const [resource, setResource] = useState<T | null>(null);

  useEffect(() => {
    const created = create();
    // o recurso so pode existir depois da montagem: precisa do contexto WebGL
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResource(created);
    return () => {
      setResource(null);
      created.dispose();
    };
  }, [create]);

  return resource;
}
