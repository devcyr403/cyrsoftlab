import type { Metadata } from "next";
import { LegalDoc } from "@/components/LegalDoc";
import { Markdown } from "@/components/Markdown";
import { PageIntro, PageShell } from "@/components/PageShell";
import { getSite, remplir } from "@/lib/site-data";

export async function generateMetadata(): Promise<Metadata> {
  const { contenus } = await getSite();
  return {
    title: contenus.seo.titre_mentions,
    description: contenus.seo.description_mentions,
    alternates: { canonical: "/mentions-legales" },
  };
}

export default async function MentionsLegalesPage() {
  const { parametres: p, contenus } = await getSite();
  const t = contenus.mentions;
  const { legal, coordonnees } = p;
  // Seules les lignes renseignées dans l'admin (Informations légales) sont affichées.
  const rows = (
    [
      ["Éditeur", legal.raison_sociale],
      ["Forme juridique", legal.forme_juridique],
      ["Capital social", legal.capital],
      ["Siège social", legal.siege],
      ["Immatriculation (RCCM)", legal.immatriculation],
      ["Identifiant fiscal (NIF)", legal.identifiant_fiscal],
      ["Directeur ou directrice de la publication", legal.directeur_publication],
      ["Contact", coordonnees.email],
      ["Téléphone", coordonnees.telephone],
      ["Hébergeur", legal.hebergeur],
    ] as const
  ).filter(([, v]) => v);
  return (
    <PageShell>
      <div className="cs-stage">
        <PageIntro kicker={t.surtitre} title={t.titre} />
      </div>
      <LegalDoc>
        {rows.length ? (
          <dl className="m-0 grid gap-x-8 gap-y-3 sm:grid-cols-[auto_1fr]">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="label text-ink-muted">{k}</dt>
                <dd className="body m-0 whitespace-pre-line">{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>{t.en_attente}</p>
        )}
        <Markdown>{remplir(t.corps, p)}</Markdown>
      </LegalDoc>
    </PageShell>
  );
}
