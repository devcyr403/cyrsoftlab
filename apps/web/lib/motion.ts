"use client";

import { useSyncExternalStore } from "react";

function subscribeMedia(query: string) {
  return (onChange: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  };
}

/** Vrai quand le visiteur demande moins d'animations. Côté serveur : vrai (aucun mouvement par défaut). */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMedia("(prefers-reduced-motion: reduce)"),
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
}

/** Vrai sur un appareil avec souris (survol précis). */
export function useFinePointer(): boolean {
  return useSyncExternalStore(
    subscribeMedia("(hover: hover) and (pointer: fine)"),
    () => window.matchMedia("(hover: hover) and (pointer: fine)").matches,
    () => false,
  );
}

/** Vrai sur un écran de moins de 768 px (mobile). Côté serveur : faux, la version large sert de base. */
export function useCompactViewport(): boolean {
  return useSyncExternalStore(
    subscribeMedia("(max-width: 767.98px)"),
    () => window.matchMedia("(max-width: 767.98px)").matches,
    () => false,
  );
}
