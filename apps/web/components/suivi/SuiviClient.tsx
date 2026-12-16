"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { surPageApercu } from "@/lib/effets/apercu";
import { initialiser, pageAffichee } from "@/lib/suivi";
import type { ConfigSuivi } from "@/lib/suivi/types";
import { Bandeau } from "./Bandeau";

/** Initialise le module de suivi et envoie une page vue à chaque page affichée (navigation interne comprise). */
export function SuiviClient({ config }: { config: ConfigSuivi }) {
  const pathname = usePathname();
  useEffect(() => {
    if (surPageApercu()) return;
    initialiser(config);
    pageAffichee();
  }, [config, pathname]);
  return <Bandeau config={config} />;
}
