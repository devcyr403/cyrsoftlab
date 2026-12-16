"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { lireEffet } from "@/lib/effets/config";
import { useReducedMotion } from "@/lib/motion";
import type { EffetConfig, Theme } from "@/lib/effets/types";
import { EffetCanvas } from "./EffetCanvas";

/**
 * Aperçu de l'admin (Réglages, Effets saisonniers) : cette page est affichée dans un cadre de l'admin
 * et reçoit les réglages du formulaire par postMessage, sans rien enregistrer. Elle ignore l'activation,
 * la période, les appareils et les pages ; elle respecte « réduire les animations ».
 */
export function ApercuEffets() {
  const [config, setConfig] = useState<EffetConfig | null>(null);
  // `useReducedMotion` vaut « vrai » côté serveur : sans ce garde-fou, le message s'afficherait un instant.
  const monte = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const reduit = useReducedMotion();

  useEffect(() => {
    const surMessage = (e: MessageEvent) => {
      // Seule la page qui contient ce cadre (l'admin) peut envoyer des réglages.
      if (e.source !== window.parent || !e.data || e.data.type !== "cs-effet-apercu") return;
      const lue = lireEffet(e.data.config);
      if (lue) setConfig(lue);
      const theme: Theme | null = e.data.theme === "jour" || e.data.theme === "nuit" ? e.data.theme : null;
      if (theme) document.documentElement.setAttribute("data-theme", theme);
    };
    window.addEventListener("message", surMessage);
    if (window.parent !== window) window.parent.postMessage({ type: "cs-effet-apercu-pret" }, "*");
    return () => window.removeEventListener("message", surMessage);
  }, []);

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeContent: "center",
        gap: "var(--space-3)",
        padding: "var(--space-6)",
        textAlign: "center",
      }}
    >
      <p style={{ fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 5vw, 2.5rem)", fontWeight: 700 }}>
        Vous avez l&apos;idée. Nous la forgeons.
      </p>
      <p style={{ color: "var(--ink-muted)" }}>
        {monte && reduit
          ? "Votre appareil demande de réduire les animations : l'effet n'est pas affiché."
          : "Texte d'exemple pour juger de la lisibilité sous l'effet."}
      </p>
      {config && !reduit ? <EffetCanvas config={config} apercu /> : null}
    </main>
  );
}
