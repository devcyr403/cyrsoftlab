/**
 * Appels du serveur Next.js vers l'API Django sur le réseau Docker (http://api:8000).
 *
 * En production, Django redirige toute requête http vers https (SECURE_SSL_REDIRECT) et ne reconnaît le
 * https qu'à l'en-tête X-Forwarded-Proto (SECURE_PROXY_SSL_HEADER), posé par Caddy pour les visiteurs.
 * Ces appels internes ne passent pas par Caddy : sans l'en-tête, l'API répond 301 vers https://api:8000,
 * que personne ne sert, et l'appel échoue. Le trafic reste interne au réseau Docker.
 */

export const API_INTERNE = (process.env.API_INTERNAL_URL || "http://localhost:8000").replace(/\/$/, "");

export function fetchInterne(chemin: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("X-Forwarded-Proto", "https");
  return fetch(`${API_INTERNE}${chemin}`, { ...init, headers });
}
