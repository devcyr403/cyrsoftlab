"use client";

import { useEffect } from "react";
import { useFinePointer, useReducedMotion } from "@/lib/motion";

/**
 * Couche d'animation de l'accueil : GSAP, ScrollTrigger et Lenis sont chargés après le premier affichage,
 * jamais quand l'utilisateur demande moins d'animations. La page reste complète sans elle.
 */
export function Motion() {
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  useEffect(() => {
    if (reduced) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    const start = () =>
      void import("./motion-impl").then((m) => {
        if (!cancelled) cleanup = m.startMotion({ finePointer: fine });
      });
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200));
    const handle = idle(start);
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback && typeof handle === "number") window.cancelIdleCallback(handle);
      cleanup?.();
    };
  }, [reduced, fine]);
  return null;
}
