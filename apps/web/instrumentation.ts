import type { Instrumentation } from "next";

/** Erreurs du serveur Next.js relayées au suivi des erreurs par l'API Django (même réseau Docker). */
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  const api = (process.env.API_INTERNAL_URL || "http://localhost:8000").replace(/\/$/, "");
  const message = err instanceof Error ? err.message : String(err);
  const digest = typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : "";
  try {
    await fetch(`${api}/api/erreurs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: message.slice(0, 500),
        stack: err instanceof Error ? (err.stack ?? "").slice(0, 4000) : "",
        path: request.path.split("?")[0].slice(0, 200),
        digest: digest.slice(0, 100),
        source: "serveur",
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    /* API injoignable : l'erreur reste dans les journaux du conteneur */
  }
};
