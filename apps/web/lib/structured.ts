import { CONTACT, LEGAL, SITE } from "./site";

/** Organisation CyrSoftLab : seuls les champs renseignés dans l'environnement sont publiés. */
export function organizationLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    ...(LEGAL.name ? { legalName: LEGAL.name } : {}),
    ...(CONTACT.email ? { email: CONTACT.email } : {}),
    ...(CONTACT.phone ? { telephone: CONTACT.phone } : {}),
    ...(LEGAL.address ? { address: LEGAL.address } : {}),
  };
}

export function serviceLd(name: string, description: string, path: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    description,
    url: `${SITE.url}${path}`,
    provider: { "@type": "Organization", name: SITE.name, url: SITE.url },
  };
}
