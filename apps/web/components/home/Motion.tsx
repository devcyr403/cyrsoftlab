"use client";

import { useEffect } from "react";
import { useFinePointer, useReducedMotion } from "@/lib/motion";

/**
 * Couche d'animation de l'accueil : GSAP, ScrollTrigger et Lenis sont chargés à la première interaction
 * (défilement, souris, clavier, toucher), jamais quand l'utilisateur demande moins d'animations.
 * La page reste complète sans elle.
 */
export function Motion() {
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  useEffect(() => {
    if (reduced) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    const events = ["scroll", "wheel", "pointermove", "pointerdown", "keydown", "touchstart"] as const;
    const start = () => {
      events.forEach((e) => window.removeEventListener(e, start));
      void import("./motion-impl").then((m) => {
        if (!cancelled) cleanup = m.startMotion({ finePointer: fine });
      });
    };
    events.forEach((e) => window.addEventListener(e, start, { once: true, passive: true }));
    return () => {
      cancelled = true;
      events.forEach((e) => window.removeEventListener(e, start));
      cleanup?.();
    };
  }, [reduced, fine]);
  return null;
}
