/** IA et automatisation : scénarios de démonstration (maquettes/project/IA.dc.html). */
export interface Scenario {
  id: string;
  label: string;
  time: string;
  message: string;
  fields: { k: string; v: string }[];
  actions: string[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: "commande",
    label: "Une commande",
    time: "19:12",
    message: "Bonsoir, je veux 2 attiéké poisson livrés à Bè vers 20 h. Je paie par mobile money.",
    fields: [
      { k: "Demande", v: "Commande" },
      { k: "Produits", v: "2 × attiéké poisson" },
      { k: "Livraison", v: "Bè, vers 20 h" },
      { k: "Paiement", v: "Mobile money" },
    ],
    actions: ["Commande créée", "Lien de paiement envoyé", "Cuisine prévenue", "Confirmation envoyée au client"],
  },
  {
    id: "question",
    label: "Une question",
    time: "07:45",
    message: "Vous êtes ouverts le dimanche ?",
    fields: [
      { k: "Demande", v: "Question fréquente" },
      { k: "Sujet", v: "Horaires" },
      { k: "Urgence", v: "Faible" },
    ],
    actions: ["Réponse envoyée avec vos horaires", "Conversation classée", "Aucune intervention de l’équipe"],
  },
  {
    id: "rendez-vous",
    label: "Un rendez-vous",
    time: "14:30",
    message: "Bonjour, j’aimerais un devis pour le site de ma boutique. On peut en parler cette semaine ?",
    fields: [
      { k: "Demande", v: "Rendez-vous" },
      { k: "Besoin", v: "Site pour une boutique" },
      { k: "Délai souhaité", v: "Cette semaine" },
    ],
    actions: ["Trois créneaux proposés", "Fiche prospect créée", "Résumé transmis à l’équipe"],
  },
];

export const CAPABILITIES: { t: string; d: string }[] = [
  { t: "Chatbots et agents IA", d: "Un assistant à vos couleurs qui accueille, répond et qualifie vos clients sur votre site et WhatsApp." },
  { t: "Automatisation marketing", d: "Relances, campagnes et messages de suivi qui partent au bon moment, sans copier-coller." },
  { t: "Tri et suivi des demandes", d: "Chaque demande est classée, résumée et confiée à la bonne personne de votre équipe." },
];
