import { NextResponse, type NextRequest } from "next/server";
import { SOLUTIONS } from "@/lib/content/solutions";

const SLUGS = new Set(SOLUTIONS.map((s) => s.slug));

/**
 * Une solution inconnue doit répondre 404. Avec Cache Components, la page commence à être envoyée
 * (statut 200) avant que notFound() ne s'exécute : le contrôle se fait donc ici, avant le rendu.
 */
export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2] ?? "";
  if (SLUGS.has(slug)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/introuvable", request.url));
}

export const config = {
  matcher: "/solutions/:slug+",
};
