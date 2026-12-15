/** État renvoyé par GET /api/health. */
export interface ApiHealth {
  status: "ok" | "degraded";
  db: boolean;
  redis: boolean;
}

/**
 * Adresse de l'API vue depuis le serveur Next.js (réseau Docker en dev et en prod).
 * Lue à l'exécution : jamais figée dans le build.
 */
function apiBaseUrl(): string {
  return process.env.API_INTERNAL_URL ?? "http://localhost:8000";
}

/** Interroge la santé de l'API ; renvoie null si elle ne répond pas. */
export async function fetchApiHealth(timeoutMs = 2000): Promise<ApiHealth | null> {
  try {
    const res = await fetch(`${apiBaseUrl()}/api/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "application/json" },
    });
    if (!res.ok && res.status !== 503) return null;
    return (await res.json()) as ApiHealth;
  } catch {
    return null;
  }
}
