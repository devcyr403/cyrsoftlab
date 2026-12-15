/** Solutions métier et besoins (maquettes/project/Solutions.dc.html). Cartes [DÉMO]. */
import type { SectorId } from "./etabli";

export interface Solution {
  slug: string;
  sector: string;
  title: string;
  benefit: string;
  /** Métier correspondant dans l'établi, quand il existe : ses outils sont repris sur la page. */
  etabli?: SectorId;
  /** Outils propres à la solution, quand elle n'a pas de métier dans l'établi. */
  tools?: { title: string; benefit: string }[];
}

export const SOLUTIONS: Solution[] = [
  {
    slug: "restauration",
    sector: "Restauration",
    title: "Commande et paiement",
    benefit: "Vos clients commandent depuis leur téléphone et paient par mobile money, sans appeler.",
    etabli: "restaurant",
  },
  {
    slug: "evenementiel",
    sector: "Événementiel",
    title: "Billets en un scan",
    benefit: "Vendez vos places en ligne et contrôlez les entrées au QR code, même hors connexion.",
    etabli: "events",
  },
  {
    slug: "commerce",
    sector: "Commerce",
    title: "Boutique ouverte la nuit",
    benefit: "Votre catalogue en ligne, vos commandes WhatsApp et vos paiements au même endroit.",
    etabli: "boutique",
  },
  {
    slug: "services",
    sector: "Services",
    title: "Rendez-vous sans appels",
    benefit: "Vos clients choisissent un créneau en ligne et reçoivent un rappel automatique la veille.",
    tools: [
      { title: "Prise de rendez-vous en ligne", benefit: "Vos clients voient vos créneaux libres et réservent eux-mêmes, à toute heure." },
      { title: "Rappels automatiques", benefit: "Un rappel part la veille par e-mail ou WhatsApp, pour limiter les rendez-vous oubliés." },
      { title: "Agenda de l’équipe", benefit: "Chaque rendez-vous arrive dans le bon agenda, avec les informations du client." },
    ],
  },
];

export function solutionBySlug(slug: string): Solution | undefined {
  return SOLUTIONS.find((s) => s.slug === slug);
}

export const NEEDS: { q: string; a: string; tag: string }[] = [
  { q: "Personne ne vous trouve en ligne ?", a: "Un site vitrine rapide, clair et bien référencé, qui donne envie de vous contacter.", tag: "Site vitrine" },
  { q: "Votre idée d’application tourne en rond ?", a: "Nous la transformons en application web ou mobile sur mesure, étape par étape.", tag: "Application sur mesure" },
  { q: "Vos clients écrivent surtout sur WhatsApp ?", a: "Commandes, réponses et suivi arrivent dans WhatsApp, et dans votre tableau de bord.", tag: "Solutions WhatsApp" },
  { q: "Les paiements vous font perdre du temps ?", a: "Paiement mobile et carte intégrés, avec chaque transaction visible au même endroit.", tag: "Paiement" },
  { q: "Vos visiteurs repartent sans acheter ?", a: "Un parcours de vente qui guide chaque visiteur jusqu’à l’achat ou au rendez-vous.", tag: "Tunnel de vente" },
  { q: "Il vous manque des visuels et des contenus ?", a: "Visuels, vidéos courtes et textes pour vos réseaux et votre site.", tag: "Contenus numériques" },
  { q: "Les mêmes tâches reviennent chaque jour ?", a: "Relances, tri des demandes, réponses : l’IA s’en charge, vous gardez la main.", tag: "Automatisation IA" },
  { q: "Vous voulez montrer votre produit autrement ?", a: "Une expérience 3D ou interactive que vos clients manipulent eux-mêmes.", tag: "Expérience 3D" },
];
