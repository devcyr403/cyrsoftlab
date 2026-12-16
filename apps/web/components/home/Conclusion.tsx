import { AssistantButton } from "@/components/assistant/AssistantButton";
import { Button } from "@/components/ds";
import { whatsappLink } from "@/lib/site";
import { getSite } from "@/lib/site-data";

/** Chapitre 7, la conclusion : un appel clair à un premier échange. */
export async function Conclusion() {
  const { contenus, parametres } = await getSite();
  const t = contenus.conclusion;
  const whatsapp = parametres.coordonnees.whatsapp;
  return (
    <section id="conclusion" aria-labelledby="conclusion-titre" className="cs-stage scroll-mt-8">
      <div className="cs-chapter items-start">
        <h2 id="conclusion-titre" className="display-xl m-0 max-w-[14ch] text-ink">
          {t.titre}
        </h2>
        <p className="lead m-0 max-w-[52ch] text-ink-muted">
          {t.introduction}
        </p>
        <div className="flex flex-wrap gap-4">
          <Button href="/reserver" arrow>
            {t.bouton_reserver}
          </Button>
          <AssistantButton variant="glass">{t.bouton_assistant}</AssistantButton>
          {whatsapp ? (
            <Button variant="glass" href={whatsappLink(whatsapp)}>
              {t.bouton_whatsapp}
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
