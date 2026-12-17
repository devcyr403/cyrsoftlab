import { Button } from "@/components/ds";
import { ForgedTitle } from "./ForgedTitle";
import { getSite } from "@/lib/site-data";
import { HeroStage } from "./HeroStage";

/** Chapitre 1, l'ouverture : la promesse, deux actions et le téléphone qui se déplie. */
export async function Hero() {
  const t = (await getSite()).contenus.ouverture;
  return (
    <section id="top" aria-labelledby="ouverture-titre" className="cs-stage relative overflow-hidden">
      <div className="mx-auto grid min-h-[min(100dvh,960px)] max-w-[1280px] grid-cols-[minmax(0,1fr)] items-center gap-8 px-8 pb-16 pt-24 md:gap-12 md:pt-32 lg:grid-cols-[1.05fr_1fr] lg:px-16">
        <div className="flex flex-col gap-6">
          <ForgedTitle id="ouverture-titre" text={t.titre} className="display-xl m-0 max-w-[13ch] text-ink" />
          <p className="lead m-0 max-w-[52ch] text-ink-muted">
            {t.introduction}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Button href="/#etabli" arrow>
              {t.bouton_principal}
            </Button>
            <Button variant="ghost" href="/#methode">
              {t.bouton_secondaire}
            </Button>
          </div>
        </div>
        {/* Espace réservé : l'ouverture 3D (chargée à la demande) prendra exactement cette place. */}
        <HeroStage />
      </div>
    </section>
  );
}
