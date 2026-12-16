import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalDoc } from "@/components/LegalDoc";
import { Markdown } from "@/components/Markdown";
import { PageIntro, PageShell } from "@/components/PageShell";
import { getSite, remplir } from "@/lib/site-data";

export async function generateMetadata(): Promise<Metadata> {
  const { contenus } = await getSite();
  if (!contenus.conditions.corps.trim()) return {};
  return {
    title: contenus.seo.titre_conditions,
    description: contenus.seo.description_conditions,
    alternates: { canonical: "/conditions-generales" },
  };
}

/** Page publiée seulement quand le texte est rédigé dans l'admin (Textes du site > Conditions générales). */
export default async function ConditionsGeneralesPage() {
  const { parametres: p, contenus } = await getSite();
  const t = contenus.conditions;
  if (!t.corps.trim()) notFound();
  return (
    <PageShell>
      <div className="cs-stage">
        <PageIntro kicker={t.surtitre} title={t.titre} />
      </div>
      <LegalDoc>
        <Markdown>{remplir(t.corps, p)}</Markdown>
      </LegalDoc>
    </PageShell>
  );
}
