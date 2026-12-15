"use client";

import { useEffect, useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY, type ThemeMode } from "@/lib/theme";

export interface ThemeToggleProps {
  /** Mode affiché. Sans value, le composant lit data-theme sur <html>. */
  value?: ThemeMode;
  /** Sans onChange, le composant pose data-theme sur <html> et retient le choix (localStorage « cs-theme »). */
  onChange?: (mode: ThemeMode) => void;
}

const FADE_CLASS = "cs-theme-fade";

function readTheme(): ThemeMode {
  return document.documentElement.getAttribute("data-theme") === "jour" ? "jour" : "nuit";
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function storedChoice(): ThemeMode | null {
  try {
    const t = window.localStorage.getItem(THEME_STORAGE_KEY);
    return t === "jour" || t === "nuit" ? t : null;
  } catch {
    return null;
  }
}

/** Pose le mode sur <html> avec un fondu des couleurs (immédiat si les animations sont réduites). */
function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  if (root.getAttribute("data-theme") === mode) return;
  root.classList.add(FADE_CLASS);
  root.setAttribute("data-theme", mode);
  const ms = parseFloat(getComputedStyle(root).getPropertyValue("--duration-base")) || 0;
  window.setTimeout(() => root.classList.remove(FADE_CLASS), ms + 50);
}

const SUN = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const MOON = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);

/** Interrupteur Jour / Nuit (design-system/project/components/ThemeToggle). */
export function ThemeToggle({ value, onChange }: ThemeToggleProps) {
  // Côté serveur le mode est inconnu : l'état visuel vient du CSS ([data-theme] .cs-theme__opt[data-mode]).
  const current = useSyncExternalStore(subscribe, readTheme, () => null);
  const mode = value ?? current;

  // Sans choix retenu, le site suit les changements de préférence de l'appareil.
  useEffect(() => {
    if (onChange) return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const follow = () => {
      if (!storedChoice()) applyTheme(mq.matches ? "jour" : "nuit");
    };
    mq.addEventListener("change", follow);
    return () => mq.removeEventListener("change", follow);
  }, [onChange]);

  function choose(m: ThemeMode) {
    if (onChange) {
      onChange(m);
      return;
    }
    applyTheme(m);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, m);
    } catch {
      // Stockage indisponible (navigation privée) : le choix vaut pour la page en cours.
    }
  }

  const option = (m: ThemeMode, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      className="cs-theme__opt cs-focusable"
      data-mode={m}
      aria-pressed={mode === null ? undefined : mode === m}
      onClick={() => choose(m)}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="cs-theme cs-glass" role="group" aria-label="Mode d'affichage">
      {option("jour", "Jour", SUN)}
      {option("nuit", "Nuit", MOON)}
    </div>
  );
}
