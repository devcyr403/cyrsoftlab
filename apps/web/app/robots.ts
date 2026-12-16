import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { getSite } from "@/lib/site-data";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { parametres } = await getSite();
  // Indexation coupée dans l'admin (Référencement) : aucun moteur n'est invité à parcourir le site.
  if (!parametres.referencement.indexation) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/", "/comptes/", "/agenda/", "/interne/", "/apercu-effets"] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
