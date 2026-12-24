"use client";

import { useSyncExternalStore } from "react";

/** avisa quando a janela muda de monitor ou a pessoa usa o zoom do navegador */
function subscribe(notify: () => void) {
  let query: MediaQueryList;
  const watch = () => {
    query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    query.addEventListener("change", handle, { once: true });
  };
  const handle = () => {
    notify();
    watch();
  };
  watch();
  return () => query.removeEventListener("change", handle);
}

export function useDevicePixelRatio() {
  return useSyncExternalStore(
    subscribe,
    () => window.devicePixelRatio || 1,
    () => 1,
  );
}
