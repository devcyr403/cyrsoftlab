import { connection } from "next/server";
import { Tag } from "@/components/ds";
import { fetchApiHealth } from "@/lib/api";

/** Encart qui affiche l'état de l'API Django (rendu à chaque requête). */
export async function ApiStatus() {
  await connection();
  const health = await fetchApiHealth();

  if (!health) {
    return (
      <ApiStatusCard>
        <Tag>Erreur</Tag>
        <p className="body">
          <strong>API : indisponible.</strong> Le site ne parvient pas à joindre l&apos;API.
        </p>
      </ApiStatusCard>
    );
  }

  const ok = health.status === "ok";
  return (
    <ApiStatusCard>
      {ok ? <Tag kind="live">En service</Tag> : <Tag>Dégradée</Tag>}
      <p className="body">
        <strong>API : {health.status}</strong>
      </p>
      <ul className="body-s text-ink-muted">
        <li>Base de données : {health.db ? "ok" : "erreur"}</li>
        <li>Redis : {health.redis ? "ok" : "erreur"}</li>
      </ul>
    </ApiStatusCard>
  );
}

export function ApiStatusCard({ children }: { children: React.ReactNode }) {
  return (
    <section
      aria-label="État de l'API"
      aria-live="polite"
      className="cs-glass flex w-full max-w-sm flex-col gap-3 rounded-md p-6"
    >
      <p className="annotation uppercase text-ink-muted">État de l&apos;API</p>
      {children}
    </section>
  );
}

export function ApiStatusFallback() {
  return (
    <ApiStatusCard>
      <p className="body text-ink-muted">Vérification en cours…</p>
    </ApiStatusCard>
  );
}
