/**
 * Erreurs JavaScript du navigateur envoyées à l'API (/api/erreurs), qui les relaie au suivi des erreurs.
 * Seulement les scripts du site (pas les extensions du navigateur), 5 rapports au plus par page.
 */
let sent = 0;

function report(message: string, stack = "") {
  if (sent >= 5 || !message) return;
  sent += 1;
  const body = JSON.stringify({
    message: message.slice(0, 500),
    stack: stack.slice(0, 4000),
    path: location.pathname,
    source: "navigateur",
  });
  try {
    navigator.sendBeacon?.("/api/erreurs", new Blob([body], { type: "application/json" }));
  } catch {
    /* le rapport d'erreur ne doit jamais en provoquer une autre */
  }
}

window.addEventListener("error", (event) => {
  if (event.filename && !event.filename.startsWith(location.origin)) return;
  report(event.message, event.error instanceof Error ? (event.error.stack ?? "") : "");
});

window.addEventListener("unhandledrejection", (event) => {
  const reason: unknown = event.reason;
  if (reason instanceof Error) report(reason.message, reason.stack ?? "");
  else if (typeof reason === "string") report(reason);
});
