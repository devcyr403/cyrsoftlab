/**
 * Identité et coordonnées de CyrSoftLab, lues dans l'environnement (apps/web/.env.example).
 * Aucune valeur n'est inventée : un champ vide n'est pas affiché.
 */

const clean = (v: string | undefined) => (v ?? "").trim();

export const SITE = {
  name: "CyrSoftLab",
  url: clean(process.env.NEXT_PUBLIC_SITE_URL) || "http://localhost:3000",
  description:
    "Applications, boutiques en ligne, paiements, WhatsApp et IA : CyrSoftLab construit l'outil numérique de votre entreprise, de l'idée au lancement.",
  tagline: "Solutions numériques sur mesure, de l'idée au lancement.",
};

export const CONTACT = {
  email: clean(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  whatsapp: clean(process.env.NEXT_PUBLIC_CONTACT_WHATSAPP),
  phone: clean(process.env.NEXT_PUBLIC_CONTACT_PHONE),
  city: clean(process.env.NEXT_PUBLIC_CONTACT_CITY),
};

export const LEGAL = {
  name: clean(process.env.NEXT_PUBLIC_LEGAL_NAME),
  address: clean(process.env.NEXT_PUBLIC_LEGAL_ADDRESS),
  registration: clean(process.env.NEXT_PUBLIC_LEGAL_ID),
  publisher: clean(process.env.NEXT_PUBLIC_PUBLISHER),
  host: clean(process.env.NEXT_PUBLIC_HOST_NAME),
};

/** Lien wa.me à partir d'un numéro au format international (chiffres seulement). */
export function whatsappLink(number: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}`;
}

export const hasContact = Boolean(CONTACT.email || CONTACT.whatsapp || CONTACT.phone);
