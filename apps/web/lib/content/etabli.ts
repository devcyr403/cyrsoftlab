/** L'établi : métiers, outils et aperçu du téléphone (maquettes/project/Main.dc.html). Exemples [DÉMO]. */

export type SectorId = "restaurant" | "boutique" | "events";

export interface Tool {
  id: string;
  title: string;
  benefit: string;
  /** Ce que l'outil ajoute au prototype et au plan. */
  adds: string;
}

export interface Sector {
  id: SectorId;
  label: string;
  /** Titre de l'écran de l'application de démonstration. */
  appTitle: string;
  appAction: string;
  planTitle: string;
  items: { name: string; meta: string }[];
  tools: Tool[];
}

export const SECTORS: Sector[] = [
  {
    id: "restaurant",
    label: "Restaurant",
    appTitle: "Commande et paiement",
    appAction: "Commander",
    planTitle: "Votre restaurant",
    items: [
      { name: "Attiéké poisson", meta: "2 500 F" },
      { name: "Poulet braisé", meta: "4 000 F" },
      { name: "Jus de bissap", meta: "500 F" },
    ],
    tools: [
      {
        id: "pay",
        title: "Commande et paiement",
        benefit: "Vos clients commandent et paient depuis leur téléphone, sans appeler.",
        adds: "Paiement mobile",
      },
      {
        id: "wa",
        title: "Réponses WhatsApp",
        benefit: "Menu, horaires, livraison : les questions fréquentes reçoivent une réponse, même la nuit.",
        adds: "Assistant WhatsApp",
      },
      {
        id: "book",
        title: "Réservation de tables",
        benefit: "Vos clients réservent en ligne et reçoivent un rappel la veille.",
        adds: "Réservations",
      },
    ],
  },
  {
    id: "boutique",
    label: "Boutique",
    appTitle: "Votre boutique en ligne",
    appAction: "Ajouter au panier",
    planTitle: "Votre boutique",
    items: [
      { name: "Robe en wax", meta: "15 000 F" },
      { name: "Sac en raphia", meta: "9 000 F" },
      { name: "Sandales en cuir", meta: "12 000 F" },
    ],
    tools: [
      {
        id: "shop",
        title: "Boutique en ligne",
        benefit: "Votre catalogue ouvert jour et nuit, avec panier et suivi de commande.",
        adds: "Catalogue et panier",
      },
      {
        id: "pay",
        title: "Paiement mobile",
        benefit: "Vos clients paient comme ils en ont l’habitude, et vous voyez chaque paiement.",
        adds: "Paiement mobile",
      },
      {
        id: "wa",
        title: "Commandes WhatsApp",
        benefit: "Une commande passée sur WhatsApp arrive directement dans votre tableau de bord.",
        adds: "Commandes WhatsApp",
      },
    ],
  },
  {
    id: "events",
    label: "Événements",
    appTitle: "Billets en un scan",
    appAction: "Acheter un billet",
    planTitle: "Votre événement",
    items: [
      { name: "Pass standard", meta: "5 000 F" },
      { name: "Pass VIP", meta: "20 000 F" },
      { name: "Table de 6", meta: "90 000 F" },
    ],
    tools: [
      {
        id: "ticket",
        title: "Billetterie",
        benefit: "Vendez vos places en ligne et suivez les ventes en direct.",
        adds: "Billets QR",
      },
      {
        id: "scan",
        title: "Contrôle des entrées",
        benefit: "Chaque billet est scanné à l’entrée, même sans connexion.",
        adds: "Scan hors ligne",
      },
      {
        id: "remind",
        title: "Rappels automatiques",
        benefit: "Les acheteurs reçoivent l’adresse et l’heure la veille, par e-mail et WhatsApp.",
        adds: "Rappels",
      },
    ],
  },
];

export const DEFAULT_SECTOR: SectorId = "restaurant";

export function sectorById(id: SectorId): Sector {
  return SECTORS.find((s) => s.id === id) ?? SECTORS[0]!;
}
