"use client";

import type { CSSProperties } from "react";
import { usePlan } from "@/lib/plan";

/**
 * Téléphone pliable en CSS : à gauche l'application de démonstration, à droite le plan.
 * Il s'ouvre à mesure que des outils sont posés (`openness`). Sert aussi de version légère de l'ouverture.
 */
export function PlanPhone({ forceOpen = false, label }: { forceOpen?: boolean; label?: string }) {
  const { sector, activeTools, openness } = usePlan();
  const open = forceOpen ? 1 : openness;
  return (
    <figure
      className="cs-device m-0"
      style={{ "--open": open } as CSSProperties}
      aria-label={label ?? `Aperçu du prototype : ${sector.planTitle.toLowerCase()}, ${activeTools.length} outil(s) posé(s)`}
    >
      <div className="cs-device__hinge">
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
            <p className="body-s m-0 text-ink-muted">Ajoutez des outils depuis l’établi : ils apparaissent ici.</p>
          ) : (
            activeTools.map((t) => (
              <div key={t.id} className="cs-screen__item">
                {t.adds}
              </div>
            ))
          )}
          <div className="mt-auto flex flex-col gap-1">
            <p className="label m-0 text-ink-muted">Prochaine étape</p>
            <p className="body-s m-0 font-semibold">Un échange avec l’équipe, à votre rythme</p>
          </div>
        </div>
      </div>
      <figcaption className="sr-only">
        {activeTools.length === 0
          ? "Aucun outil posé pour l’instant."
          : `Outils posés : ${activeTools.map((t) => t.adds).join(", ")}.`}
      </figcaption>
    </figure>
  );
}
