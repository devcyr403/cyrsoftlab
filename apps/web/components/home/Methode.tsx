import { METHOD_STEPS } from "@/lib/content/methode";

/** Chapitre 4 : la méthode en six étapes, ce que nous faisons et ce que vous recevez. */
export function Methode() {
  return (
    <section id="methode" aria-labelledby="methode-titre" className="scroll-mt-8 bg-bg-sunken">
      <div className="cs-chapter">
        <div className="cs-chapter__head">
          <p className="label cs-kicker m-0">Méthode — étape 03</p>
          <h2 id="methode-titre" className="display-l m-0 text-ink">
            De l’idée au lancement, sans zone d’ombre.
          </h2>
          <p className="lead m-0 text-ink-muted">
            Six étapes. À chacune, vous savez ce que nous faisons et ce que vous recevez.
          </p>
        </div>
        <ol className="m-0 grid list-none gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
          {METHOD_STEPS.map((s, i) => (
            <li key={s.name} className="flex flex-col gap-4 rounded-lg border border-line-strong bg-bg-raised p-8">
              <div className="flex items-baseline justify-between gap-4">
                <span className="stat text-ember-text" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="label text-ink-muted">{s.when}</span>
              </div>
              <h3 className="heading-2 m-0 text-ink">
                <span className="sr-only">Étape {i + 1} : </span>
                {s.name}
              </h3>
              <p className="body m-0 text-ink-muted">{s.does}</p>
              <p className="body-s m-0 mt-auto border-t border-line-strong pt-4 text-ink">
                <span className="label text-ink-muted">Vous recevez : </span>
                {s.gets}
              </p>
            </li>
          ))}
        </ol>
        <p className="body m-0 text-ink">Vous validez chaque étape avant que nous passions à la suivante.</p>
      </div>
    </section>
  );
}
