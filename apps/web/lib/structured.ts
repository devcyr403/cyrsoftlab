import { SITE } from "./site";
import type { Parametres } from "./site-data";

/** Organisation : seuls les champs renseignés dans l'admin sont publiés. */
export function organizationLd(p: Parametres, description: string): Record<string, unknown> {
  const { identite, coordonnees: c, legal } = p;
  const sameAs = Object.values(c.reseaux).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: identite.nom,
    url: SITE.url,
    description,
    ...(identite.logo ? { logo: `${SITE.url}${identite.logo}` } : {}),
    ...(legal.raison_sociale ? { legalName: legal.raison_sociale } : {}),
    ...(c.email ? { email: c.email } : {}),
    ...(c.telephone ? { telephone: c.telephone } : {}),
    ...(legal.siege || c.adresse ? { address: legal.siege || c.adresse } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function serviceLd(name: string, description: string, path: string, nom: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    description,
    url: `${SITE.url}${path}`,
    provider: { "@type": "Organization", name: nom, url: SITE.url },
  };
}
