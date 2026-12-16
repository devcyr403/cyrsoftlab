import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { getSite } from "@/lib/site-data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { contenus } = await getSite();
  const paths = [
    "/",
    ...contenus.cartes_solutions.map((s) => `/solutions/${s.slug}`),
    "/reserver",
    "/mentions-legales",
    "/confidentialite",
    ...(contenus.conditions.corps.trim() ? ["/conditions-generales"] : []),
  ];
  return paths.map((p) => ({ url: `${SITE.url}${p === "/" ? "" : p}`, priority: p === "/" ? 1 : 0.6 }));
}
