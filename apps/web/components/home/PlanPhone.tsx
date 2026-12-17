"use client";

import { type CSSProperties, useRef, useState } from "react";
import { useCompactViewport } from "@/lib/motion";
import { usePlan } from "@/lib/plan";

/**
 * Téléphone pliable en CSS : à gauche l'application de démonstration, à droite le plan.
 * Il s'ouvre à mesure que des outils sont posés (`openness`). Sert aussi de version légère de l'ouverture.
 */
export function PlanPhone({ forceOpen = false, label }: { forceOpen?: boolean; label?: string }) {
  const { sector, activeTools, activeIds, openness, libelles } = usePlan();
  const open = forceOpen ? 1 : openness;
  const compact = useCompactViewport();
  const rail = useRef<HTMLDivElement>(null);
  const [ecran, setEcran] = useState(0);
  // Les outils pas encore posés restent visibles en pointillés : le plan n'a jamais de grand vide.
  const restants = sector.tools.filter((t) => !activeIds.includes(t.id));
  // Mobile : l'écran affiché est celui dont le bord est le plus proche du début du rail.
  const surDefilement = () => {
    const el = rail.current;
    if (!el) return;
    const second = el.children[1] as HTMLElement | undefined;
    const pas = second ? second.offsetLeft - (el.children[0] as HTMLElement).offsetLeft : el.clientWidth;
    setEcran(Math.min(1, Math.max(0, Math.round(el.scrollLeft / Math.max(pas, 1)))));
  };
  return (
    <figure
      className="cs-device m-0"
      style={{ "--open": open } as CSSProperties}
      aria-label={label ?? `Aperçu du prototype : ${sector.planTitle.toLowerCase()}, ${activeTools.length} outil(s) posé(s)`}
    >
      <div
        ref={rail}
        className="cs-device__hinge"
        onScroll={compact ? surDefilement : undefined}
        // Sur mobile, le rail défile : il doit pouvoir recevoir le focus clavier.
        {...(compact ? { tabIndex: 0, role: "group", "aria-label": "Écrans du prototype, à faire glisser" } : {})}
      >
        <div className="cs-screen cs-screen--app" aria-hidden="true">
          <span
            className="cs-blob cs-liquid"
            style={{ width: 160, height: 160, right: -50, top: -40, borderRadius: "48% 52% 60% 40% / 55% 45% 55% 45%" }}
          />
          <p className="label m-0">[DÉMO]</p>
          <p className="cs-screen__title">{sector.appTitle}</p>
          {sector.items.map((it) => (
            <div key={it.name} className="cs-screen__row">
              <span>{it.name}</span>
              <span>{it.meta}</span>
            </div>
          ))}
          <span className="cs-screen__cta">{sector.appAction}</span>
        </div>
        <div className="cs-screen cs-screen--plan" aria-hidden="true">
          <p className="label m-0 text-ink-muted">Votre plan</p>
          <p className="heading-3 m-0">{sector.planTitle}</p>
          {activeTools.length === 0 ? (
            <p className="body-s m-0 text-ink-muted">{libelles.planVide}</p>
          ) : (
            activeTools.map((t) => (
              <div key={t.id} className="cs-screen__item">
                {t.adds}
              </div>
            ))
          )}
          {restants.map((t) => (
            <div key={t.id} className="cs-screen__slot">
              Outil à ajouter
            </div>
          ))}
          <div className="mt-auto flex flex-col gap-1">
            <p className="label m-0 text-ink-muted">Prochaine étape</p>
            <p className="body-s m-0 font-semibold">{libelles.prochaineEtape}</p>
          </div>
        </div>
      </div>
      <div className="cs-device__dots" aria-hidden="true">
        <span className="cs-device__dot" aria-current={ecran === 0} />
        <span className="cs-device__dot" aria-current={ecran === 1} />
      </div>
      <figcaption className="sr-only">
        {activeTools.length === 0
          ? "Aucun outil posé pour l’instant."
          : `Outils posés : ${activeTools.map((t) => t.adds).join(", ")}.`}
      </figcaption>
    </figure>
  );
}
