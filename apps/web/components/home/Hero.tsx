import { Button } from "@/components/ds";
import { ForgedTitle } from "./ForgedTitle";
import { PlanPhone } from "./PlanPhone";

/** Chapitre 1, l'ouverture : la promesse, deux actions et le téléphone qui se déplie. */
export function Hero() {
  return (
    <section id="ouverture" aria-labelledby="ouverture-titre" className="cs-stage relative overflow-hidden">
      <div className="mx-auto grid min-h-[min(100dvh,960px)] max-w-[1280px] grid-cols-[minmax(0,1fr)] items-center gap-12 px-8 pb-16 pt-32 lg:grid-cols-[1.05fr_1fr] lg:px-16">
        <div className="flex flex-col gap-6">
          <ForgedTitle id="ouverture-titre" text="Vous avez l’idée. Nous la forgeons." className="display-xl m-0 max-w-[13ch] text-ink" />
          <p className="lead m-0 max-w-[52ch] text-ink-muted">
            Applications, boutiques, paiements, WhatsApp, IA : dites-nous ce que fait votre entreprise et regardez votre
            outil prendre forme.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Button href="/#etabli" arrow>
              Construire mon prototype
            </Button>
            <Button variant="ghost" href="/#methode">
              Voir comment on travaille
            </Button>
          </div>
        </div>
        {/* Espace réservé : l'ouverture 3D (chargée à la demande) prendra exactement cette place. */}
        <div id="ouverture-scene" className="relative h-[480px] md:h-[620px]">
          <PlanPhone forceOpen label="Aperçu d’une application de démonstration sur un téléphone pliable" />
        </div>
      </div>
    </section>
  );
}
