import { AssistantButton } from "@/components/assistant/AssistantButton";
import { Button } from "@/components/ds";
import { CONTACT, whatsappLink } from "@/lib/site";

/** Chapitre 7, la conclusion : un appel clair à un premier échange. */
export function Conclusion() {
  return (
    <section id="conclusion" aria-labelledby="conclusion-titre" className="cs-stage scroll-mt-8">
      <div className="cs-chapter items-start">
        <h2 id="conclusion-titre" className="display-xl m-0 max-w-[14ch] text-ink">
          Votre idée mérite d’exister.
        </h2>
        <p className="lead m-0 max-w-[52ch] text-ink-muted">
          Un premier échange pour comprendre votre projet et vous dire franchement ce que nous ferions.
        </p>
        <div className="flex flex-wrap gap-4">
          <Button href="/reserver" arrow>
            Réserver un échange
          </Button>
          <AssistantButton variant="glass">Parler à l’assistant</AssistantButton>
          {CONTACT.whatsapp ? (
            <Button variant="glass" href={whatsappLink(CONTACT.whatsapp)}>
              Écrire sur WhatsApp
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
