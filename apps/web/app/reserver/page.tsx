import type { Metadata } from "next";
import { Button } from "@/components/ds";
import { PageIntro, PageShell } from "@/components/PageShell";
import { CONTACT, hasContact, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Réserver un échange",
  description: "Parlez-nous de votre projet. La réservation en ligne d'un créneau arrive bientôt.",
  alternates: { canonical: "/reserver" },
};

/** Réservation : annoncée sans être simulée (lot 3). Affiche les moyens de contact renseignés. */
export default function ReserverPage() {
  return (
    <PageShell>
      <div className="cs-stage min-h-[70dvh]">
        <PageIntro kicker="Premier échange" title="Réserver un échange">
          <p className="lead m-0 text-ink-muted">
            Bientôt, vous choisirez ici un créneau et recevrez un lien de visioconférence. Votre plan préparé dans
            l’atelier sera repris automatiquement.
          </p>
        </PageIntro>
        <div className="cs-chapter !pt-0">
          {hasContact ? (
            <div className="flex flex-col gap-6">
              <h2 className="heading-2 m-0 text-ink">En attendant, écrivez-nous</h2>
              <div className="flex flex-wrap gap-4">
                {CONTACT.whatsapp ? (
                  <Button href={whatsappLink(CONTACT.whatsapp)} arrow>
                    Écrire sur WhatsApp
                  </Button>
                ) : null}
                {CONTACT.email ? (
                  <Button variant="glass" href={`mailto:${CONTACT.email}`}>
                    {CONTACT.email}
                  </Button>
                ) : null}
                {CONTACT.phone ? (
                  <Button variant="ghost" href={`tel:${CONTACT.phone.replace(/\s/g, "")}`}>
                    {CONTACT.phone}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="body m-0 max-w-[60ch] text-ink-muted">
              La prise de rendez-vous ouvre très prochainement. Revenez sur cette page dans quelques jours.
            </p>
          )}
          <Button variant="ghost" href="/#etabli">
            Retourner à l’atelier
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
