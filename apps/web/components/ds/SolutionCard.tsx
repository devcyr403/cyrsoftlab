import { Button } from "./Button";
import { StatChip, type StatChipProps } from "./StatChip";
import { Tag } from "./Tag";

export interface SolutionCardProps {
  sector: string;
  /** 2 à 4 mots, affichés inclinés de -6°. */
  title: string;
  benefit: string;
  stats?: Omit<StatChipProps, "onEmber">[];
  action?: string;
  /** Lien du bouton d'action. */
  href?: string;
  demo?: boolean;
  /** Niveau du titre dans la page. */
  headingLevel?: 2 | 3;
}

/** Grande carte en dégradé liquide d'une solution métier (design-system/project/components/SolutionCard). */
export function SolutionCard({ sector, title, benefit, stats, action, href, demo, headingLevel = 3 }: SolutionCardProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className="cs-sol">
      <span className="cs-sol__blob cs-sol__blob--a cs-liquid" aria-hidden="true" />
      <span className="cs-sol__blob cs-sol__blob--b cs-liquid" aria-hidden="true" />
      <div>
        <div className="cs-sol__top">
          <span className="cs-sol__sector">{sector}</span>
          {demo ? <Tag kind="demo" onEmber /> : null}
        </div>
        <Heading className="cs-sol__title">{title}</Heading>
      </div>
      <div className="cs-sol__bottom">
        <div className="flex flex-col gap-4">
          <p className="cs-sol__benefit">{benefit}</p>
          {stats?.length ? (
            <div className="cs-sol__stats">
              {stats.map((s) => (
                <StatChip key={s.label} {...s} onEmber />
              ))}
            </div>
          ) : null}
        </div>
        {action && href ? (
          <Button href={href} arrow>
            {action}
          </Button>
        ) : null}
      </div>
    </article>
  );
}
