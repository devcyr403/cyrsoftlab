"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ds";
import { type Appointment, appointmentByToken, tokenEndpoints } from "@/lib/api";
import { AppointmentCard } from "./AppointmentCard";

/** Rendez-vous ouvert depuis le lien d'un e-mail : pas besoin de se connecter. */
export function TokenAppointment({ token }: { token: string }) {
  const [appointment, setAppointment] = useState<Appointment | null | undefined>(undefined);
  const [error, setError] = useState("");
  const endpoints = useMemo(() => tokenEndpoints(token), [token]);

  useEffect(() => {
    appointmentByToken(token).then(
      ({ status, data }) => setAppointment(status === 200 ? data : null),
      (e: Error) => setError(e.message),
    );
  }, [token]);

  if (error) {
    return (
      <p role="alert" className="body m-0 text-danger">
        {error}
      </p>
    );
  }
  if (appointment === undefined) {
    return (
      <p className="body m-0 text-ink-muted" role="status">
        Chargement…
      </p>
    );
  }
  if (appointment === null) {
    return (
      <div className="flex flex-col items-start gap-6">
        <p className="body m-0 text-ink-muted">
          Ce lien ne correspond à aucun rendez-vous. Il a peut-être été copié incomplètement.
        </p>
        <Button href="/mon-espace" arrow>
          Ouvrir mon espace
        </Button>
      </div>
    );
  }
  return <AppointmentCard appointment={appointment} endpoints={endpoints} onChange={setAppointment} headingLevel={2} />;
}
