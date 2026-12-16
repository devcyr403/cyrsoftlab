import type { Etape, IdFournisseur } from "./types";

/**
 * Nom de l'événement chez chaque fournisseur, pour chaque étape du site. Une étape absente n'est pas
 * envoyée à ce fournisseur. Seul fichier à modifier pour changer une correspondance (spécification du lot 8).
 * TikTok : « page » est la méthode ttq.page(), les autres sont des événements ttq.track().
 */
export const NOMS: Record<IdFournisseur, Partial<Record<Etape, string>>> = {
  meta: { page: "PageView", solution: "ViewContent", reservation_debut: "InitiateCheckout", reservation: "Schedule" },
  ga4: { page: "page_view", solution: "view_item", reservation_debut: "begin_checkout", reservation: "generate_lead" },
  ads: { reservation: "conversion" },
  tiktok: { page: "page", solution: "ViewContent", reservation_debut: "InitiateCheckout", reservation: "SubmitForm" },
};
