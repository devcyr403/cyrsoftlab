"use client";

import { useEffect } from "react";
import { surPageApercu } from "@/lib/effets/apercu";
import { type TrackName, track, trackOnce } from "@/lib/track";

/** Envoie une étape du parcours à l'affichage de la page. `once` : une fois par onglet. */
export function Track({ name, detail = "", once = false }: { name: TrackName; detail?: string; once?: boolean }) {
  useEffect(() => {
    // L'aperçu des effets (cadre de l'admin) n'est pas une visite.
    if (surPageApercu()) return;
    if (once) trackOnce(name, detail);
    else track(name, detail);
  }, [name, detail, once]);
  return null;
}
