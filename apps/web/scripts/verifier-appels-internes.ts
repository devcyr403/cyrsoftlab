/**
 * Vérifie que le serveur Next.js appelle l'API comme en production (CI, après les tests de bout en bout).
 *
 * En production, Django redirige vers https toute requête qui n'a pas X-Forwarded-Proto: https
 * (SECURE_SSL_REDIRECT). Les appels du serveur Next.js passent par le réseau Docker, sans Caddy : sans
 * l'en-tête, ils reçoivent un 301 vers https://api:8000 et échouent (incident du 16 décembre 2026, PR #26).
 *
 * Le script place devant l'API de test un relais qui se comporte de la même façon, lance une seconde instance
 * du site branchée sur ce relais, puis demande une page. Il échoue si un appel a été refusé, ou si la page
 * n'affiche pas les données de l'API (e-mail de la fiche Coordonnées, configuration de la neige).
 *
 * Prérequis : site construit (`pnpm build`), API sur API_CIBLE, e-mail et neige enregistrés (voir ci.yml).
 */

import { spawn } from "node:child_process";
import http from "node:http";

const API_CIBLE = new URL(process.env.API_CIBLE ?? "http://localhost:8000");
const PORT_RELAIS = 8100;
const PORT_SITE = 3300;
const SECRET = "secret-verification-appels-internes";
const EMAIL = process.env.EMAIL_ATTENDU ?? "ci-appels-internes@exemple.invalid";
const PAGE = "/mentions-legales";

const acceptes: string[] = [];
const refuses: string[] = [];

const relais = http.createServer((req, res) => {
  const ligne = `${req.method} ${req.url}`;
  if (req.headers["x-forwarded-proto"] !== "https") {
    refuses.push(ligne);
    res.writeHead(301, { Location: `https://${req.headers.host}${req.url}` });
    res.end();
    return;
  }
  acceptes.push(ligne);
  const amont = http.request(
    {
      hostname: API_CIBLE.hostname,
      port: API_CIBLE.port,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: API_CIBLE.host },
    },
    (reponse) => {
      res.writeHead(reponse.statusCode ?? 502, reponse.headers);
      reponse.pipe(res);
    },
  );
  amont.on("error", () => {
    res.writeHead(502);
    res.end();
  });
  req.pipe(amont);
});

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<number> {
  await new Promise<void>((ok) => relais.listen(PORT_RELAIS, ok));

  const site = spawn("pnpm", ["exec", "next", "start", "--port", String(PORT_SITE)], {
    env: { ...process.env, API_INTERNAL_URL: `http://localhost:${PORT_RELAIS}`, REVALIDATION_SECRET: SECRET },
    stdio: ["ignore", "inherit", "inherit"],
    detached: true,
  });
  const base = `http://localhost:${PORT_SITE}`;

  try {
    let pret = false;
    for (let i = 0; i < 60 && !pret; i++) {
      pret = await fetch(base).then((r) => r.ok, () => false);
      if (!pret) await attendre(1000);
    }
    if (!pret) throw new Error(`le site ne répond pas sur ${base}`);

    // Le build a mis en cache des réglages lus avant ce test : on vide le cache « site », comme le fait l'admin.
    const r = await fetch(`${base}/interne/revalider`, { method: "POST", headers: { "x-revalidation": SECRET } });
    if (r.status !== 204) throw new Error(`/interne/revalider a répondu ${r.status}`);

    let html = "";
    for (let i = 0; i < 10; i++) {
      html = await (await fetch(`${base}${PAGE}`)).text();
      if (html.includes(EMAIL) && html.includes("maxParticles")) break;
      await attendre(1000);
    }

    const erreurs: string[] = [];
    if (refuses.length) erreurs.push(`appels sans X-Forwarded-Proto: https (301 en production) :\n  ${refuses.join("\n  ")}`);
    if (!html.includes(EMAIL)) erreurs.push(`${PAGE} n'affiche pas l'e-mail de l'admin (${EMAIL}) : /api/site non lu`);
    if (!html.includes("maxParticles")) erreurs.push(`${PAGE} ne reçoit pas la neige : /api/effets/saisonniers non lu`);
    for (const chemin of ["/api/site", "/api/effets/saisonniers"]) {
      if (!acceptes.some((l) => l.includes(chemin))) erreurs.push(`aucun appel à ${chemin} n'est passé par le relais`);
    }

    if (erreurs.length) {
      console.error(`Échec :\n- ${erreurs.join("\n- ")}`);
      return 1;
    }
    console.log(`OK : ${acceptes.length} appels internes avec X-Forwarded-Proto: https, aucun refusé.`);
    return 0;
  } finally {
    if (site.pid) process.kill(-site.pid, "SIGTERM");
    relais.close();
  }
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(`Échec : ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  },
);
