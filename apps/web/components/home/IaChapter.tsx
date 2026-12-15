"use client";

import { useState } from "react";
import { AssistantMessage, Tag } from "@/components/ds";
import { CAPABILITIES, SCENARIOS } from "@/lib/content/ia";

/** Chapitre 5 : un message arrive, l'IA le comprend, les actions suivent. Scénarios de démonstration. */
export function IaChapter() {
  const [id, setId] = useState(SCENARIOS[0]!.id);
  const sc = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]!;
  return (
    <section id="ia" aria-labelledby="ia-titre" className="scroll-mt-8">
      <div className="cs-chapter">
        <div className="cs-chapter__head">
          <p className="label cs-kicker m-0">IA et automatisation — étape 04</p>
          <h2 id="ia-titre" className="display-l m-0 text-ink">
            Vos tâches répétitives, prises en charge.
          </h2>
          <p className="lead m-0 text-ink-muted">
            Un message arrive, l’IA le comprend, l’action se fait. Choisissez un exemple et regardez.
          </p>
        </div>

        <div className="cs-seg" role="group" aria-label="Situation">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="cs-seg__opt cs-focusable"
              aria-pressed={s.id === id}
              onClick={() => setId(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch" aria-live="polite">
          <article className="cs-glass flex flex-1 flex-col gap-4 rounded-lg p-6">
            <div className="flex items-center justify-between gap-4">
              <h3 className="label m-0 text-ink-muted">1 · Message reçu · {sc.time}</h3>
              <Tag kind="demo" />
            </div>
            <AssistantMessage from="visitor">{sc.message}</AssistantMessage>
          </article>
          <span className="cs-wire" aria-hidden="true" />
          <article className="cs-glass flex flex-1 flex-col gap-4 rounded-lg p-6">
            <h3 className="label m-0 text-ink-muted">2 · Compris</h3>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
              {sc.fields.map((f) => (
                <div key={f.k} className="contents">
                  <dt className="body-s text-ink-muted">{f.k}</dt>
                  <dd className="body-s m-0 font-semibold text-ink">{f.v}</dd>
                </div>
              ))}
            </dl>
          </article>
          <span className="cs-wire" aria-hidden="true" />
          <article className="cs-glass flex flex-1 flex-col gap-4 rounded-lg p-6">
            <h3 className="label m-0 text-ink-muted">3 · Fait</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {sc.actions.map((a) => (
                <li key={a} className="body-s flex items-center gap-3 text-ink">
                  <span className="size-2.5 flex-none rounded-pill bg-live" aria-hidden="true" />
                  {a}
                </li>
              ))}
            </ul>
          </article>
        </div>

        <p className="body m-0 text-ink-muted">
          Vous gardez la main : chaque action automatique peut être relue et validée par votre équipe avant de partir.
        </p>
        <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-3">
          {CAPABILITIES.map((c) => (
            <li key={c.t} className="flex flex-col gap-2">
              <h3 className="heading-3 m-0 text-ink">{c.t}</h3>
              <p className="body m-0 text-ink-muted">{c.d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
