import { Button, SolutionCard, Tag } from "@/components/ds";
import { getSite } from "@/lib/site-data";

/** Chapitre 3 : une solution par métier, puis les besoins auxquels nous répondons. */
export async function Solutions() {
  const { contenus } = await getSite();
  const t = contenus.solutions;
  return (
    <section id="solutions" aria-labelledby="solutions-titre" className="scroll-mt-8">
      <div className="cs-chapter">
        <div className="cs-chapter__head">
          <p className="label cs-kicker m-0">{t.surtitre}</p>
          <h2 id="solutions-titre" className="display-l m-0 text-ink">
            {t.titre}
          </h2>
          <p className="lead m-0 text-ink-muted">
            {t.introduction}
          </p>
        </div>
        {/* Mobile : un rail horizontal (une carte et demie visible) au lieu de quatre cartes empilées. */}
        <div className="grid gap-6 max-md:-mx-8 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:gap-4 max-md:overflow-x-auto max-md:overscroll-x-contain max-md:px-8 max-md:pb-10 max-md:-mb-4 max-md:[scrollbar-width:none] md:grid-cols-2">
          {contenus.cartes_solutions.map((s) => (
            <div key={s.slug} className="max-md:w-[82%] max-md:flex-none max-md:snap-center max-md:scroll-ml-8 [&>article]:h-full">
              <SolutionCard
                sector={s.sector}
                title={s.title}
                benefit={s.benefit}
                action={t.bouton_carte}
                href={`/solutions/${s.slug}`}
                demo
              />
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h3 className="heading-2 m-0 text-ink">{t.besoins_titre}</h3>
            <p className="body m-0 max-w-[60ch] text-ink-muted">
              {t.besoins_introduction}
            </p>
          </div>
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {contenus.besoins.map((n) => (
              <li key={n.tag} className="cs-glass flex flex-col gap-3 rounded-lg p-6">
                <Tag>{n.tag}</Tag>
                <p className="heading-3 m-0 text-ink">{n.q}</p>
                <p className="body-s m-0 text-ink-muted">{n.a}</p>
              </li>
            ))}
          </ul>
          <Button href="/reserver" variant="glass" arrow className="self-start">
            {t.besoins_bouton}
          </Button>
        </div>
      </div>
    </section>
  );
}
