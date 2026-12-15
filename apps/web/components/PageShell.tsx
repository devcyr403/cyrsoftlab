import type { ReactNode } from "react";
import "@/components/home/home.css";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** Gabarit des pages intérieures : en-tête, contenu, pied de page. */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

/** En-tête de page intérieure, sur le foyer. */
export function PageIntro({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="cs-chapter !pb-12 !pt-12">
      <div className="cs-chapter__head">
        <p className="label cs-kicker m-0">{kicker}</p>
        <h1 className="display-l m-0 text-ink">{title}</h1>
        {children}
      </div>
    </div>
  );
}
