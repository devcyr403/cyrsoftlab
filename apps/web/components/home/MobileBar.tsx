"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ds";
import { openAssistant } from "@/lib/assistant";
import { usePlan } from "@/lib/plan";

type Mode = "compact" | "plan" | "full";

/**
 * Barre du bas sur mobile : la seule couche fixe de l'accueil. Elle porte toujours l'avatar de l'assistant
 * et change d'appel selon le chapitre :
 * - « compact » (ouverture, conclusion) : avatar seul, ces chapitres ont déjà leurs propres boutons ;
 * - « plan » (zone de travail de l'atelier) : résumé du plan et « Emporter mon plan » ;
 * - « full » ailleurs : « Réserver un échange ».
 */
export function MobileBar({ label, planLabel }: { label: string; planLabel: string }) {
  const { sector, activeTools } = usePlan();
  const [mode, setMode] = useState<Mode>("compact");

  useEffect(() => {
    const visible = new Set<string>();
    const update = () => {
      if (visible.has("etabli-travail")) setMode("plan");
      else if (visible.has("top") || visible.has("conclusion")) setMode("compact");
      else setMode("full");
    };
    const suivre = (ids: string[], options?: IntersectionObserverInit) => {
      const cibles = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        update();
      }, options);
      cibles.forEach((c) => io.observe(c));
      return io;
    };
    // La zone de travail compte quand elle occupe le haut de l'écran : le résumé du plan ne cache pas le titre du chapitre.
    const chapitres = suivre(["top", "conclusion"]);
    const travail = suivre(["etabli-travail"], { rootMargin: "0px 0px -45% 0px" });
    return () => {
      chapitres.disconnect();
      travail.disconnect();
    };
  }, []);

  const n = activeTools.length;
  return (
    <div
      className={`cs-mobilebar cs-mobilebar--${mode}${mode === "compact" ? "" : " cs-glass"}`}
      {...(mode === "plan" ? { role: "region", "aria-label": "Votre plan" } : {})}
    >
      {mode === "full" ? (
        <Button href="/reserver" size="sm" arrow>
          {label}
        </Button>
      ) : null}
      {mode === "plan" ? (
        <>
          <span className="cs-mobilebar__plan">{n ? `Votre plan · ${n} outil${n > 1 ? "s" : ""}` : "Votre plan"}</span>
          <span className="sr-only">
            {n ? `${sector.label} : ${activeTools.map((t) => t.adds).join(", ")}` : "Ajoutez un outil pour commencer"}
          </span>
          <Button href="/reserver" size="sm">
            {planLabel}
          </Button>
        </>
      ) : null}
      <button
        type="button"
        className="cs-mobilebar__assist cs-focusable"
        aria-label="Ouvrir l’assistant"
        aria-haspopup="dialog"
        aria-controls="cs-assistant"
        onClick={(e) => openAssistant(e.currentTarget)}
      >
        <span aria-hidden="true">C</span>
      </button>
    </div>
  );
}
