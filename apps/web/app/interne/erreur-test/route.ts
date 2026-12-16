import { connection } from "next/server";

/**
 * Déclenche une erreur serveur pour vérifier son relais vers l'API (scripts/verifier-appels-internes.ts, en CI).
 * Répond 404 sauf si ERREUR_TEST_INTERNE=1, posée seulement par ce script ; Caddy ne sert jamais /interne/.
 */
export async function GET(): Promise<Response> {
  // Lue à chaque requête, jamais au build.
  await connection();
  if (process.env.ERREUR_TEST_INTERNE !== "1") return new Response(null, { status: 404 });
  throw new Error("Erreur de test : relais des erreurs du serveur vers l'API");
}
