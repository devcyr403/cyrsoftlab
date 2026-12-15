"use client";

import { useEffect } from "react";
import { type TrackName, track, trackOnce } from "@/lib/track";

/** Envoie une étape du parcours à l'affichage de la page. `once` : une fois par onglet. */
export function Track({ name, detail = "", once = false }: { name: TrackName; detail?: string; once?: boolean }) {
  useEffect(() => {
    if (once) trackOnce(name, detail);
    else track(name, detail);
  }, [name, detail, once]);
  return null;
}
