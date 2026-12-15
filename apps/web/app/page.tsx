import { Suspense } from "react";
import { ApiStatus, ApiStatusFallback } from "@/components/ApiStatus";
import { Button, Tag } from "@/components/ds";
import { SiteHeader } from "@/components/SiteHeader";

/** Page d'accueil provisoire du lot 1 : en-tête, foyer, boutons du design system, état de l'API. */
export default function HomePage() {
  return (
    <div className="cs-stage flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="top" className="flex flex-1 flex-col justify-center gap-12 px-8 pb-24 pt-12 lg:px-16">
        <div className="flex max-w-[16ch] flex-col gap-6 sm:max-w-none">
          <Tag kind="step">Page provisoire — fondations</Tag>
          <h1 className="display-xl max-w-[12ch] text-ink">Vous avez l&apos;idée. Nous la forgeons.</h1>
          <p className="lead max-w-[56ch] text-ink-muted">
            Applications, boutiques, paiements, WhatsApp, IA : dites-nous ce que fait votre entreprise et regardez votre
            outil prendre forme.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Button href="/#reserver" arrow>
            Réserver un échange
          </Button>
          <Button variant="glass" href="/#solutions">
            Voir les solutions
          </Button>
          <Button variant="ghost" href="/#methode">
            Comment on travaille
          </Button>
        </div>

        <Suspense fallback={<ApiStatusFallback />}>
          <ApiStatus />
        </Suspense>
      </main>
    </div>
  );
}
