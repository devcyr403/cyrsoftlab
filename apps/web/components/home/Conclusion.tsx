import { Button } from "@/components/ds";
import { CONTACT, whatsappLink } from "@/lib/site";

/** Chapitre 7, la conclusion : un appel clair à un premier échange. */
export function Conclusion() {
  return (
    <section id="conclusion" aria-labelledby="conclusion-titre" className="cs-stage scroll-mt-8">
      <div className="cs-chapter items-start">
        <h2 id="conclusion-titre" className="display-xl m-0 max-w-[14ch] text-ink">
          Votre idée mérite mieux qu’un brouillon.
        </h2>
        <p className="lead m-0 max-w-[52ch] text-ink-muted">
          Racontez-nous votre projet lors d’un premier échange. Vous repartez avec des pistes concrètes,
          que vous travailliez avec nous ou non.
        </p>
        <div className="flex flex-wrap gap-4">
          <Button href="/reserver" arrow>
            Réserver un échange
          </Button>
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
