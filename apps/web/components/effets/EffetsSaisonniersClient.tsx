"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useReducedMotion } from "@/lib/motion";
import { CHEMIN_APERCU } from "@/lib/effets/apercu";
import { appareilPour, pageConcernee } from "@/lib/effets/config";
import type { Appareil, EffetConfig } from "@/lib/effets/types";
import { EffetCanvas } from "./EffetCanvas";

function abonnerTaille(rappel: () => void) {
  window.addEventListener("resize", rappel);
  return () => window.removeEventListener("resize", rappel);
}

/** Appareil courant (mobile, tablette, ordinateur) ; suit la rotation et le redimensionnement. */
function useAppareil(): Appareil | null {
  return useSyncExternalStore(
    abonnerTaille,
    () => appareilPour(window.innerWidth),
    () => null,
  );
}

/** Vrai entre le début et la fin programmés ; le basculement se fait à l'heure, sans recharger la page. */
function useDansLaPeriode(debut: string | null, fin: string | null): boolean {
  const [dedans, setDedans] = useState(false);
  useEffect(() => {
    let minuteur = 0;
    const verifier = () => {
      const maintenant = Date.now();
      const d = debut ? Date.parse(debut) : Number.NEGATIVE_INFINITY;
      const f = fin ? Date.parse(fin) : Number.POSITIVE_INFINITY;
      setDedans(maintenant >= d && maintenant < f);
      const prochain = maintenant < d ? d : maintenant < f ? f : Number.POSITIVE_INFINITY;
      // setTimeout plafonne à ~24 jours : au-delà, on revérifie à ce délai.
      if (Number.isFinite(prochain)) minuteur = window.setTimeout(verifier, Math.min(prochain - maintenant + 50, 2 ** 31 - 1));
    };
    verifier();
    return () => window.clearTimeout(minuteur);
  }, [debut, fin]);
  return dedans;
}

function Effet({ config }: { config: EffetConfig }) {
  const appareil = useAppareil();
  const pathname = usePathname();
  const dansLaPeriode = useDansLaPeriode(config.start, config.end);
  // Sur mobile, la neige laisse la place aux braises : plus sobres, dans la matière de la marque, et sans voile
  // gris sur le texte. Les réglages de l'admin (quantité, vitesse, opacité) s'appliquent aux deux.
  // Objet mémorisé : le moteur ne redémarre pas à chaque rendu.
  const reglages = useMemo(
    () => (appareil === "mobile" && config.kind === "neige" ? { ...config, kind: "braises" } : config),
    [appareil, config],
  );
  const actif =
    dansLaPeriode &&
    appareil !== null &&
    config.devices.includes(appareil) &&
    pageConcernee(pathname, config.pages);
  return actif ? <EffetCanvas config={reglages} /> : null;
}

/**
 * Effets saisonniers du site, selon la configuration de l'admin. Rien n'est affiché (et aucun code de
 * moteur n'est téléchargé) quand l'effet est désactivé, hors période, hors des pages ou appareils
 * choisis, ou quand le visiteur demande moins d'animations.
 */
export function EffetsSaisonniersClient({ effets }: { effets: EffetConfig[] }) {
  const reduit = useReducedMotion();
  const pathname = usePathname();
  if (reduit || effets.length === 0 || pathname.startsWith(CHEMIN_APERCU)) return null;
  return (
    <>
      {effets.map((e) => (
        <Effet key={e.kind} config={e} />
      ))}
    </>
  );
}
