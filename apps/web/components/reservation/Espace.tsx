"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ds";
import { type Appointment, booking, currentUser, logout, type Me, sessionEndpoints } from "@/lib/api";
import { AppointmentCard } from "./AppointmentCard";
import { CodeLogin } from "./CodeLogin";
import { MesDonnees } from "./MesDonnees";

/** Espace du visiteur : rendez-vous à venir et passés, modification, annulation, déconnexion. */
export function Espace() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [list, setList] = useState<Appointment[] | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    setError("");
    try {
      const user = await currentUser();
      setMe(user);
      if (user) {
        setList(await booking.mine());
        setNow(Date.now());
      }
    } catch (e) {
      setError((e as Error).message);
      setMe(null);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial depuis l'API
    load();
  }, [load]);

  if (me === undefined) {
    return (
      <p className="body m-0 text-ink-muted" role="status">
        Chargement…
      </p>
    );
  }

  if (me === null) {
    return (
      <div className="flex max-w-[640px] flex-col gap-6">
        <p className="body m-0 text-ink-muted">
          Connectez-vous avec l’adresse utilisée pour réserver : vous recevez un code à 6 chiffres.
        </p>
        {error ? (
          <p role="alert" className="body-s m-0 text-danger">
            {error}
          </p>
        ) : null}
        <CodeLogin onSuccess={load} submitLabel="Valider" />
      </div>
    );
  }

  const replace = (a: Appointment) => setList((l) => (l ?? []).map((x) => (x.id === a.id ? a : x)));
  const upcoming = (list ?? []).filter(
    (a) => new Date(a.end).getTime() >= now && ["demande", "confirme", "reporte"].includes(a.status),
  );
  const past = (list ?? []).filter((a) => !upcoming.includes(a)).reverse();

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-wrap items-center gap-4">
        <p className="body m-0 text-ink-muted">Connecté avec {me.email}.</p>
        <Button
          variant="ghost"
          onClick={async () => {
            await logout().catch(() => undefined);
            setMe(null);
            setList(null);
          }}
        >
          Se déconnecter
        </Button>
      </div>

      <section className="flex flex-col gap-6" aria-labelledby="a-venir">
        <h2 id="a-venir" className="heading-2 m-0">
          À venir
        </h2>
        {upcoming.length ? (
          upcoming.map((a) => (
            <AppointmentCard key={a.id} appointment={a} endpoints={sessionEndpoints(a)} onChange={replace} />
          ))
        ) : (
          <div className="flex flex-col items-start gap-4">
            <p className="body m-0 text-ink-muted">Aucun rendez-vous prévu.</p>
            <Button href="/reserver" arrow>
              Réserver un échange
            </Button>
          </div>
        )}
      </section>

      {past.length ? (
        <section className="flex flex-col gap-6" aria-labelledby="passes">
          <h2 id="passes" className="heading-2 m-0">
            Passés et annulés
          </h2>
          {past.map((a) => (
            <AppointmentCard key={a.id} appointment={a} endpoints={sessionEndpoints(a)} onChange={replace} />
          ))}
        </section>
      ) : null}

      <MesDonnees />
    </div>
  );
}
