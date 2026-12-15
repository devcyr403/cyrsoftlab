"use client";

import { useCallback, useState } from "react";
import { Button, Field } from "@/components/ds";
import { ApiError, type Appointment, type AppointmentEndpoints, type Slot } from "@/lib/api";
import { longDay, offsetLabel, time } from "@/lib/dates";
import { SlotChooser } from "./SlotChooser";

export interface AppointmentCardProps {
  appointment: Appointment;
  endpoints: AppointmentEndpoints;
  onChange: (a: Appointment) => void;
  /** Niveau du titre de la carte. */
  headingLevel?: 2 | 3;
}

/** Résumé d'un rendez-vous et ses actions : ajouter à l'agenda, modifier, annuler. */
export function AppointmentCard({ appointment: a, endpoints, onChange, headingLevel = 3 }: AppointmentCardProps) {
  const [mode, setMode] = useState<"view" | "reschedule" | "cancel">("view");
  const [chosen, setChosen] = useState<Slot | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const loadSlots = useCallback((from: string, days: number) => endpoints.slots(from, days), [endpoints]);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const active = ["demande", "confirme", "reporte"].includes(a.status);

  async function run(action: () => Promise<Appointment>) {
    setBusy(true);
    setError("");
    try {
      onChange(await action());
      setMode("view");
      setChosen(null);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.status === 409) setReloadKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="cs-glass flex flex-col gap-6 rounded-lg p-6 sm:px-8" aria-labelledby={`rdv-${a.id}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <Heading id={`rdv-${a.id}`} className="heading-3 m-0">
          {a.format.name}
        </Heading>
        <span className="annotation text-ink-muted">{a.status_label}</span>
      </div>
      <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <dt className="annotation text-ink-muted">Date</dt>
          <dd className="m-0 font-semibold">{longDay(a.start)}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="annotation text-ink-muted">Heure</dt>
          <dd className="m-0 font-semibold">
            {time(a.start)} ({offsetLabel(a.start)})
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="annotation text-ink-muted">Durée</dt>
          <dd className="m-0 font-semibold">{a.format.duration_minutes} min</dd>
        </div>
      </dl>
      {a.status === "demande" ? (
        <p className="body-s m-0 text-ink-muted">L’équipe vous confirme ce rendez-vous par e-mail.</p>
      ) : null}
      {a.meet_url && active ? (
        <p className="body-s m-0">
          Lien de la visio :{" "}
          <a className="cs-focusable break-all text-ember-text underline" href={a.meet_url} rel="noopener noreferrer" target="_blank">
            {a.meet_url}
          </a>
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="body-s m-0 text-danger">
          {error}
        </p>
      ) : null}

      {mode === "reschedule" ? (
        <div className="flex flex-col gap-6">
          <SlotChooser load={loadSlots} selected={chosen?.start ?? null} onSelect={setChosen} reloadKey={reloadKey} />
          <div className="flex flex-wrap items-center gap-4">
            <Button
              variant="ember"
              arrow
              disabled={!chosen || busy}
              onClick={() => chosen && run(() => endpoints.reschedule(chosen.start))}
            >
              Confirmer le nouveau créneau
            </Button>
            <Button variant="ghost" onClick={() => setMode("view")}>
              Retour
            </Button>
          </div>
        </div>
      ) : mode === "cancel" ? (
        <div className="flex flex-col gap-4">
          <Field
            label="Motif (facultatif)"
            value={reason}
            onChange={setReason}
            help="Il nous aide à vous proposer un autre moment si besoin."
          />
          <div className="flex flex-wrap items-center gap-4">
            <Button disabled={busy} onClick={() => run(() => endpoints.cancel(reason))}>
              Confirmer l’annulation
            </Button>
            <Button variant="ghost" onClick={() => setMode("view")}>
              Garder le rendez-vous
            </Button>
          </div>
        </div>
      ) : active ? (
        <div className="flex flex-wrap items-center gap-4">
          <a className="cs-btn cs-btn--pill cs-focusable" href={endpoints.icsUrl} download>
            Ajouter à mon agenda
          </a>
          {a.can_change ? (
            <>
              <Button variant="glass" onClick={() => setMode("reschedule")}>
                Modifier
              </Button>
              <Button variant="ghost" onClick={() => setMode("cancel")}>
                Annuler le rendez-vous
              </Button>
            </>
          ) : (
            <p className="body-s m-0 text-ink-muted">
              À moins de {a.change_limit_hours} heures du rendez-vous, la modification se fait en nous écrivant.
            </p>
          )}
        </div>
      ) : null}
    </article>
  );
}
