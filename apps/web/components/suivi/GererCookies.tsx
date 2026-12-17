"use client";

import { demanderLeChoix } from "@/lib/suivi/consentement";

/** Rouvre le bandeau pour changer ou retirer son choix. */
export function GererCookies({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={`${className ?? ""} cursor-pointer border-0 bg-transparent p-0 text-left`}
      onClick={demanderLeChoix}
    >
      Gérer mes cookies
    </button>
  );
}
