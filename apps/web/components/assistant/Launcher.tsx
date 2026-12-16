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

  const show = useCallback(() => {
    setLoaded(true);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    // Le focus revient sur le bouton qui a ouvert le panneau.
    requestAnimationFrame(() => button.current?.focus());
  }, []);

  useEffect(() => {
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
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
        onClick={show}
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
