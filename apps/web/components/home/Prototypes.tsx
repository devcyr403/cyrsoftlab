import type { CSSProperties } from "react";
import { Button, Tag } from "@/components/ds";
import { PROTOTYPES } from "@/lib/content/prototypes";

const TONE = {
  ember: "[background:var(--gradient-ember)] text-on-ember",
  sunken: "bg-bg-sunken text-ink border border-line-strong",
  live: "bg-live-wash text-ink border border-line-strong",
} as const;

/** Chapitre 6 : prototypes de l'atelier. Ce sont des démonstrations, pas des projets clients. */
export function Prototypes() {
  return (
    <section id="prototypes" aria-labelledby="prototypes-titre" className="scroll-mt-8">
      <div className="cs-chapter">
        <div className="cs-chapter__head">
          <p className="label cs-kicker m-0">Prototypes de l’atelier — étape 05</p>
          <h2 id="prototypes-titre" className="display-l m-0 text-ink">
            Ce que nous pouvons construire, à essayer.
          </h2>
          <p className="lead m-0 text-ink-muted">
            Nos réalisations clients prendront place ici. En attendant, voici des prototypes de démonstration, clairement
            identifiés comme tels.
          </p>
        </div>
        <ul className="m-0 grid list-none gap-8 p-0 md:grid-cols-3">
          {PROTOTYPES.map((p) => (
            <li
              key={p.t}
              className={`flex min-h-[360px] flex-col gap-4 rounded-xl p-8 shadow-float motion-safe:rotate-[var(--tilt)] max-md:rotate-0 ${TONE[p.tone]}`}
              style={{ "--tilt": `${p.tilt / 3}deg` } as CSSProperties}
            >
              <Tag kind="demo" onEmber={p.tone === "ember"} />
              <h3 className="heading-1 m-0">{p.t}</h3>
              <p className="body m-0 opacity-90">{p.d}</p>
              <Button variant={p.tone === "ember" ? "pill" : "glass"} disabled className="mt-auto self-start">
                Bientôt
              </Button>
            </li>
          ))}
        </ul>
        <div className="cs-glass flex flex-wrap items-center justify-between gap-4 rounded-lg p-6">
          <p className="body m-0 text-ink">
            <strong>Votre projet ici ?</strong> Racontez-nous votre idée : nous en faisons le prochain prototype de
            l’atelier.
          </p>
          <Button href="/reserver" arrow>
            Réserver un échange
          </Button>
        </div>
      </div>
    </section>
  );
}
