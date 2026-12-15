"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ds";
import { api, ApiError } from "@/lib/api";
import { longDay } from "@/lib/dates";

interface Pending {
  created_at: string;
  nouvelle: boolean;
}

/** Droits du visiteur : télécharger ses données, demander la suppression de son compte. */
export function MesDonnees() {
  const [pending, setPending] = useState<Pending | null | undefined>(undefined);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Pending | null>("/api/comptes/suppression")
      .then(({ data }) => setPending(data ?? null))
      .catch(() => setPending(null));
  }, []);

  const ask = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api<Pending>("/api/comptes/suppression", { method: "POST" });
      setPending(data);
      setConfirming(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "La demande n’a pas pu partir. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex max-w-[640px] flex-col gap-4" aria-labelledby="vos-donnees">
      <h2 id="vos-donnees" className="heading-2 m-0">
        Vos données
      </h2>
      <p className="body m-0 text-ink-muted">
        Téléchargez ce que nous gardons à votre sujet : compte, demandes, rendez-vous et conversations avec
        l’assistant.
      </p>
      <div>
        {/* Lien direct : le navigateur enregistre le fichier renvoyé par l'API. */}
        <a href="/api/comptes/mes-donnees" download className="cs-btn cs-btn--glass cs-btn--sm cs-focusable">
          Télécharger mes données
        </a>
      </div>

      <div role="status" className="flex flex-col items-start gap-4">
        {pending ? (
          <p className="body m-0">
            Demande de suppression envoyée le {longDay(pending.created_at).toLowerCase()}. L’équipe supprime votre
            compte et vous le confirme par e-mail.
          </p>
        ) : pending === null && !confirming ? (
          <Button variant="ghost" onClick={() => setConfirming(true)}>
            Demander la suppression de mon compte
          </Button>
        ) : null}
      </div>

      {confirming && !pending ? (
        <div className="flex flex-col items-start gap-4 rounded-md border border-line-strong p-6">
          <p className="body m-0">
            Votre compte, vos demandes, vos rendez-vous et vos conversations avec l’assistant seront supprimés. Les
            rendez-vous à venir seront annulés. Cette suppression est définitive.
          </p>
          <div className="flex flex-wrap gap-4">
            <Button onClick={ask} disabled={busy}>
              Confirmer la demande
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Garder mon compte
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="body-s m-0 text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}
