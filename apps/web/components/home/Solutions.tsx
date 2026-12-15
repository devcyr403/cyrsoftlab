import { SolutionCard, Tag } from "@/components/ds";
import { NEEDS, SOLUTIONS } from "@/lib/content/solutions";

/** Chapitre 3 : une solution par métier, puis les besoins auxquels nous répondons. */
export function Solutions() {
  return (
    <section id="solutions" aria-labelledby="solutions-titre" className="scroll-mt-8">
      <div className="cs-chapter">
        <div className="cs-chapter__head">
          <p className="label cs-kicker m-0">Solutions</p>
          <h2 id="solutions-titre" className="display-l m-0 text-ink">
            Une solution taillée pour votre métier.
          </h2>
          <p className="lead m-0 text-ink-muted">
            Quatre exemples de ce que nous construisons. Chaque projet part de votre activité, pas d’un modèle tout fait.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {SOLUTIONS.map((s) => (
            <SolutionCard
              key={s.slug}
              sector={s.sector}
              title={s.title}
              benefit={s.benefit}
              action="Voir la solution"
              href={`/solutions/${s.slug}`}
              demo
            />
          ))}
        </div>

        <div className="flex flex-col gap-6">
          <h3 className="heading-2 m-0 text-ink">Vous vous reconnaissez ?</h3>
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {NEEDS.map((n) => (
              <li key={n.tag} className="cs-glass flex flex-col gap-3 rounded-lg p-6">
                <Tag>{n.tag}</Tag>
                <p className="heading-3 m-0 text-ink">{n.q}</p>
                <p className="body-s m-0 text-ink-muted">{n.a}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
