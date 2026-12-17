"use client";

import { useEffect, useRef } from "react";
import { demarrer } from "@/lib/effets/moteur";
import type { EffetConfig } from "@/lib/effets/types";

/**
 * Le canvas d'un effet : plein écran, fixe, sans prise sur la souris ni le clavier. Les styles sont en
 * ligne (aucune feuille de style à charger) ; le moteur n'est téléchargé qu'au montage de ce composant.
 * z-index 15 : au-dessus du contenu, sous le dock (20), la barre mobile (30) et l'assistant (40) :
 * rien de ce qui est interactif en bas d'écran n'est recouvert par l'effet.
 */
export function EffetCanvas({ config, apercu = false }: { config: EffetConfig; apercu?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let arret: (() => void) | null = null;
    let annule = false;
    demarrer(canvas, config).then(
      (stop) => {
        if (annule) stop();
        else arret = stop;
      },
      () => {
        /* moteur introuvable ou canvas refusé : le site reste sans effet */
      },
    );
    return () => {
      annule = true;
      arret?.();
    };
  }, [config]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-effet={config.kind}
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: apercu ? 1 : 15,
      }}
    />
  );
}
