"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/motion";
import { usePlan } from "@/lib/plan";
import { PlanPhone } from "./PlanPhone";

const Scene3D = lazy(() => import("./Scene3D"));

/** Appareil modeste ou économie de données : la version légère s'impose. */
function isWeakDevice(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (
    (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory || 8) <= 2 || Boolean(nav.connection?.saveData)
  );
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Scène de l'ouverture. La version légère (CSS) est rendue par le serveur et occupe l'emplacement réservé ;
 * la 3D se charge après le premier affichage sur ordinateur, quand l'appareil s'y prête, et la remplace une fois
 * prête. Sur mobile, elle ne se charge qu'à la demande (bouton « Version 3D »).
 */
export function HeroStage() {
  const { sector, activeTools } = usePlan();
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [webgl, setWebgl] = useState(false);
  const [want3d, setWant3d] = useState(false);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);

  // Choix initial, après le premier affichage.
  useEffect(() => {
    if (reduced) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300));
    const handle = idle(() => {
      const gl = hasWebGL();
      setWebgl(gl);
      // 3D automatique sur ordinateur seulement ; sur mobile, elle reste disponible par le bouton.
      const desktop = window.matchMedia("(min-width: 768px) and (pointer: fine)").matches;
      setWant3d(gl && desktop && !isWeakDevice() && location.hash !== "#version-legere");
    });
    const onHash = () => {
      if (location.hash === "#version-legere") setWant3d(false);
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      if (window.cancelIdleCallback && typeof handle === "number") window.cancelIdleCallback(handle);
    };
  }, [reduced]);

  // Rendu suspendu quand l'ouverture sort de l'écran.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const show3d = want3d && !reduced;
  const on3d = show3d && ready;

  return (
    <div ref={box} id="ouverture-scene" className="relative h-[520px] md:h-[620px]">
      <div className={on3d ? "invisible absolute inset-0" : "absolute inset-0"}>
        <PlanPhone forceOpen label="Aperçu d’une application de démonstration sur un téléphone pliable" />
      </div>
      {show3d ? (
        <div className={on3d ? "absolute inset-0" : "pointer-events-none absolute inset-0 opacity-0"}>
          <Suspense fallback={null}>
            <Scene3D sector={sector} tools={activeTools} running={visible} onReady={() => setReady(true)} />
          </Suspense>
        </div>
      ) : null}
      {webgl && !reduced ? (
        <button
          type="button"
          className="cs-btn cs-btn--glass cs-btn--sm cs-focusable absolute bottom-0 right-0 z-10 max-md:hidden"
          onClick={() => {
            setWant3d((v) => !v);
            setReady(false);
          }}
        >
          {show3d ? "Version légère" : "Version 3D"}
        </button>
      ) : null}
    </div>
  );
}
