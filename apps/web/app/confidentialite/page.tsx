import type { Metadata } from "next";
import { Tag } from "@/components/ds";
import { LegalDoc } from "@/components/LegalDoc";
import { Markdown } from "@/components/Markdown";
import { PageIntro, PageShell } from "@/components/PageShell";
import { getSite, remplir } from "@/lib/site-data";

export async function generateMetadata(): Promise<Metadata> {
  const { contenus } = await getSite();
  return {
    title: contenus.seo.titre_confidentialite,
    description: contenus.seo.description_confidentialite,
    alternates: { canonical: "/confidentialite" },
  };
}

export default async function ConfidentialitePage() {
  const { parametres: p, contenus } = await getSite();
  const t = contenus.confidentialite;
  return (
    <PageShell>
      <div className="cs-stage">
        <PageIntro kicker={t.surtitre} title={t.titre}>
          {t.avertissement ? <Tag className="self-start">{t.avertissement}</Tag> : null}
        </PageIntro>
      </div>
      <LegalDoc>
        <Markdown>{remplir(t.corps, p)}</Markdown>
      </LegalDoc>
    </PageShell>
  );
}
