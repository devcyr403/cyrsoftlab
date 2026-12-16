import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

/**
 * Appelé par l'API (conteneur Django, réseau interne) après un enregistrement dans la rubrique Site de l'admin.
 * Protégé par REVALIDATION_SECRET ; Caddy ne sert jamais /interne/ depuis l'extérieur.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.REVALIDATION_SECRET ?? "";
  const recu = request.headers.get("x-revalidation") ?? "";
  const a = Buffer.from(recu);
  const b = Buffer.from(secret);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) {
    return new Response(null, { status: 404 });
  }
  // Expiration immédiate : la personne qui vient d'enregistrer voit sa modification au prochain affichage.
  revalidateTag("site", { expire: 0 });
  return new Response(null, { status: 204 });
}
