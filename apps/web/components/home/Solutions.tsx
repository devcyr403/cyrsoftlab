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
        <div className="grid gap-6 md:grid-cols-2">
          {contenus.cartes_solutions.map((s) => (
            <SolutionCard
              key={s.slug}
              sector={s.sector}
              title={s.title}
              benefit={s.benefit}
              action={t.bouton_carte}
              href={`/solutions/${s.slug}`}
              demo
            />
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
