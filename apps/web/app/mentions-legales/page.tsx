import type { Metadata } from "next";
import { LegalDoc } from "@/components/LegalDoc";
import { PageIntro, PageShell } from "@/components/PageShell";
import { CONTACT, LEGAL, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Éditeur, hébergeur et contact du site CyrSoftLab.",
  alternates: { canonical: "/mentions-legales" },
};

const ROWS = (
  [
    ["Éditeur", LEGAL.name],
    ["Adresse", LEGAL.address],
    ["Immatriculation", LEGAL.registration],
    ["Directeur ou directrice de la publication", LEGAL.publisher],
    ["Contact", CONTACT.email],
    ["Hébergeur", LEGAL.host],
  ] as const
).filter(([, v]) => v);

export default function MentionsLegalesPage() {
  return (
    <PageShell>
      <div className="cs-stage">
        <PageIntro kicker="Informations légales" title="Mentions légales" />
      </div>
      <LegalDoc>
        {ROWS.length ? (
          <dl className="m-0 grid gap-x-8 gap-y-3 sm:grid-cols-[auto_1fr]">
            {ROWS.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="label text-ink-muted">{k}</dt>
                <dd className="body m-0">{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>Les informations sur l’éditeur et l’hébergeur du site sont en cours de publication.</p>
        )}
        <h2>Propriété intellectuelle</h2>
        <p>
          Les textes, visuels et éléments graphiques de {SITE.name} sont protégés. Toute reproduction demande un
          accord écrit préalable.
        </p>
        <h2>Exemples de démonstration</h2>
        <p>
          Les contenus marqués [Démo] sont des exemples construits par l’atelier pour illustrer nos services. Ils ne
          décrivent pas des projets réalisés pour des clients.
        </p>
      </LegalDoc>
    </PageShell>
  );
}
