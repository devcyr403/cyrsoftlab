"use client";

import { useEffect, useRef, useState } from "react";

type Signaux = {
  coeurs: number | null;
  memoire: number | null;
  connexion: string | null;
  economie: boolean;
  ecran: string;
  agent: string;
};

type Props = {
  /** Résultat de isCapableMobile() au moment du choix initial. */
  capable: boolean | null;
  /** La 3D est demandée (automatiquement ou par le bouton). */
  demandee: boolean;
  /** La 3D a rendu sa première image. */
  prete: boolean;
  /** Rendu en cours (ouverture visible à l'écran). */
  visible: boolean;
};

/**
 * Panneau de diagnostic, affiché seulement avec « ?diag3d » dans l'adresse. Il sert à relever sur un appareil réel
 * les signaux lus par isCapableMobile et la fluidité mesurée de la 3D, pour fixer les seuils d'après des mesures.
 * Rien n'est envoyé : tout reste à l'écran.
 */
export function Diag3D({ capable, demandee, prete, visible }: Props) {
  // Monté seulement côté client (après le choix initial) : la lecture de navigator est sans risque ici.
  const [signaux] = useState<Signaux>(() => {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { effectiveType?: string; saveData?: boolean };
    };
    return {
      coeurs: nav.hardwareConcurrency ?? null,
      memoire: nav.deviceMemory ?? null,
      connexion: nav.connection?.effectiveType ?? null,
      economie: Boolean(nav.connection?.saveData),
      ecran: `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}x`,
      agent: navigator.userAgent,
    };
  });
  const [delai, setDelai] = useState<number | null>(null);
  const [fps, setFps] = useState<{
    moy: number;
    min: number;
    lentes: number;
  } | null>(null);
  const demande = useRef<number | null>(null);

  // Instant de la demande de 3D ; les mesures repartent à zéro quand elle est retirée.
  useEffect(() => {
    demande.current = demandee ? performance.now() : null;
  }, [demandee]);

  // Délai jusqu'à la première image, puis fluidité : images par seconde sur 5 s une fois la 3D affichée.
  useEffect(() => {
    if (!demandee || !prete || !visible) return;
    let raf = 0;
    const t0 = performance.now();
    if (demande.current !== null) {
      const ecart = Math.round(t0 - demande.current);
      raf = requestAnimationFrame(() => setDelai(ecart));
    }
    let dernier = t0;
    const durees: number[] = [];
    const boucle = (t: number) => {
      durees.push(t - dernier);
      dernier = t;
      if (t - t0 < 5000) {
        raf = requestAnimationFrame(boucle);
        return;
      }
      const utiles = durees.slice(5);
      const total = utiles.reduce((a, b) => a + b, 0);
      setFps({
        moy: Math.round((utiles.length / total) * 1000),
        min: Math.round(1000 / Math.max(...utiles)),
        lentes: utiles.filter((d) => d > 33).length,
      });
    };
    raf = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(raf);
  }, [demandee, prete, visible]);

  const lignes: [string, string][] = [
    ["cœurs", String(signaux.coeurs)],
    [
      "mémoire (Go)",
      signaux.memoire === null ? "non annoncée" : String(signaux.memoire),
    ],
    ["connexion", signaux.connexion ?? "non annoncée"],
    ["économie de données", signaux.economie ? "oui" : "non"],
    ["écran", signaux.ecran],
    ["jugé capable", capable === null ? "pas encore" : capable ? "oui" : "non"],
    ["3D demandée", demandee ? "oui" : "non"],
    ["délai jusqu'à la 3D", demandee && delai !== null ? `${delai} ms` : "n/a"],
    [
      "images/s (moy.)",
      fps ? String(fps.moy) : prete ? "mesure en cours (5 s)" : "n/a",
    ],
    ["images/s (pire)", fps ? String(fps.min) : "n/a"],
    ["images > 33 ms", fps ? String(fps.lentes) : "n/a"],
  ];

  return (
    <aside
      aria-label="Diagnostic 3D"
      className="bg-bg-raised text-ink border-line-strong absolute left-0 top-0 z-20 max-w-[min(100%,22rem)] rounded-md border p-3 text-xs"
    >
      <p className="font-medium">Diagnostic 3D [DÉMO]</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {lignes.map(([nom, valeur]) => (
          <div key={nom} className="contents">
            <dt className="text-ink-muted">{nom}</dt>
            <dd className="break-words">{valeur}</dd>
          </div>
        ))}
      </dl>
      <p className="text-ink-muted mt-2 break-words">{signaux.agent}</p>
    </aside>
  );
}
