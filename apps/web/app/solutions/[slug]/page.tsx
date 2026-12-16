import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Button, Tag } from "@/components/ds";
import { JsonLd } from "@/components/JsonLd";
import { PageIntro, PageShell } from "@/components/PageShell";
import { Track } from "@/components/stats/Track";
import { SOLUTIONS } from "@/lib/content/solutions";
import { getSite } from "@/lib/site-data";
import { serviceLd } from "@/lib/structured";

async function solution(slug: string) {
  const site = await getSite();
  const s = site.contenus.cartes_solutions.find((x) => x.slug === slug);
  return s ? { s, site } : null;
}

export function generateStaticParams() {
  return SOLUTIONS.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/solutions/[slug]">): Promise<Metadata> {
  const found = await solution((await params).slug);
  if (!found) return {};
  const { s, site } = found;
  return {
    title: `${s.title} · ${s.sector}`,
    description: s.benefit,
    alternates: { canonical: `/solutions/${s.slug}` },
    openGraph: {
      title: `${s.title} · ${site.parametres.identite.nom}`,
      description: s.benefit,
      url: `/solutions/${s.slug}`,
    },
  };
}

/** Page d'une solution métier : bénéfice, outils, étapes et appel à l'échange. */
export default function SolutionPage({ params }: PageProps<"/solutions/[slug]">) {
  return (
    <PageShell>
      {/* Les quatre solutions sont prérendues ; une adresse inconnue est résolue à la demande (404). */}
      <Suspense fallback={<div className="min-h-[70dvh]" />}>
        <SolutionContent params={params} />
      </Suspense>
    </PageShell>
  );
}

async function SolutionContent({ params }: { params: Promise<{ slug: string }> }) {
  const found = await solution((await params).slug);
  if (!found) notFound();
  const { s, site } = found;
  const { contenus } = site;
  const t = contenus.page_solution;
  const metier = s.etabli ? contenus.metiers_etabli.find((m) => m.id === s.etabli) : undefined;
  const tools = metier ? metier.tools : (s.tools ?? []);
  return (
    <>
      <JsonLd data={serviceLd(s.title, s.benefit, `/solutions/${s.slug}`, site.parametres.identite.nom)} />
      <Track name="solution" detail={s.slug} />
      <div className="cs-stage">
        <PageIntro kicker={`Solutions · ${s.sector}`} title={s.title}>
          <p className="lead m-0 text-ink-muted">{s.benefit}</p>
        </PageIntro>
      </div>
      <section aria-labelledby="outils-titre" className="cs-chapter">
        <div className="flex flex-wrap items-center gap-4">
          <h2 id="outils-titre" className="heading-1 m-0 text-ink">
            {t.outils_titre}
          </h2>
          <Tag kind="demo" />
        </div>
        <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-3">
          {tools.map((t) => (
            <li key={t.title} className="cs-glass flex flex-col gap-3 rounded-lg p-6">
              <h3 className="heading-3 m-0 text-ink">{t.title}</h3>
              <p className="body m-0 text-ink-muted">{t.benefit}</p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="etapes-titre" className="bg-bg-sunken">
        <div className="cs-chapter">
          <h2 id="etapes-titre" className="heading-1 m-0 text-ink">
            {t.etapes_titre}
          </h2>
          <ol className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {contenus.etapes_methode.map((m, i) => (
              <li key={m.name} className="flex gap-4">
                <span className="stat w-8 flex-none text-ember-text" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="heading-3 m-0 text-ink">
                    <span className="sr-only">Étape {i + 1} : </span>
                    {m.name}
                  </h3>
                  <p className="body-s m-0 text-ink-muted">{m.gets}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section aria-labelledby="echange-titre" className="cs-stage">
        <div className="cs-chapter items-start">
          <h2 id="echange-titre" className="display-l m-0 max-w-[16ch] text-ink">
            {t.appel_titre}
          </h2>
          <Button href="/reserver" arrow>
            {t.appel_bouton}
          </Button>
        </div>
      </section>
    </>
  );
}
