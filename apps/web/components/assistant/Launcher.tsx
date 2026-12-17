"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { OPEN_EVENT } from "@/lib/assistant";
import { surPageApercu } from "@/lib/effets/apercu";
import "./assistant.css";

// Le panneau (et ses appels à l'API) n'est chargé qu'à la première ouverture.
const Panel = dynamic(() => import("./Panel").then((m) => m.Panel), { ssr: false });

/** Bouton d'ouverture de l'assistant, présent sur toutes les pages publiques. */
export function Launcher() {
  const estApercu = useSyncExternalStore(
    () => () => {},
    surPageApercu,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const show = useCallback((depuis?: HTMLElement | null) => {
    // Qui ouvre : la pastille, un bouton de la page, ou sur l'accueil mobile l'avatar de la barre du bas.
    const actif = document.activeElement;
    opener.current = depuis ?? (actif instanceof HTMLElement && actif !== document.body ? actif : null);
    setLoaded(true);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    // Le focus revient sur l'élément qui a ouvert le panneau, sinon sur la pastille.
    requestAnimationFrame(() => {
      const cible = opener.current;
      (cible?.isConnected && cible.getClientRects().length > 0 ? cible : button.current)?.focus();
    });
  }, []);

  useEffect(() => {
    const surOuverture = (e: Event) => show((e as CustomEvent<{ opener: HTMLElement | null }>).detail?.opener);
    window.addEventListener(OPEN_EVENT, surOuverture);
    return () => window.removeEventListener(OPEN_EVENT, surOuverture);
  }, [show]);

  // Pas d'assistant dans l'aperçu des effets (cadre de l'admin).
  if (estApercu) return null;

  return (
    <>
      <button
        ref={button}
        type="button"
        className="cs-assist-launch cs-focusable"
        aria-expanded={open}
        aria-controls="cs-assistant"
        hidden={open}
        onClick={() => show(button.current)}
      >
        <span className="cs-assist-launch__avatar" aria-hidden="true">
          C
        </span>
        Assistant
      </button>
      {loaded ? <Panel open={open} onClose={close} /> : null}
    </>
  );
}
