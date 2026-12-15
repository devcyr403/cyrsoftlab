import type { MetadataRoute } from "next";
import { SOLUTIONS } from "@/lib/content/solutions";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", ...SOLUTIONS.map((s) => `/solutions/${s.slug}`), "/reserver", "/mentions-legales", "/confidentialite"];
  return paths.map((p) => ({ url: `${SITE.url}${p === "/" ? "" : p}`, priority: p === "/" ? 1 : 0.6 }));
}
