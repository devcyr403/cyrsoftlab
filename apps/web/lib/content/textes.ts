/**
 * Textes des pages publiques, modifiables dans l'admin (rubrique Site > Textes du site).
 * Les valeurs ci-dessous sont les textes d'origine : affichés tant que l'équipe ne les a pas changés,
 * et quand l'API ne répond pas. Après une modification ici, lancer `pnpm contenus:export`.
 *
 * Les clés sont en français : elles donnent leur libellé dans l'admin (« bouton_principal » → « Bouton principal »).
 * Les textes longs (pages légales) sont en Markdown ; {email}, {nom} et {raison_sociale} sont remplacés par
 * les réglages du site.
 */

export const TEXTES = {
  seo: {
    titre_accueil: "CyrSoftLab · Vous avez l'idée. Nous la forgeons.",
    description:
      "Applications, boutiques en ligne, paiements, WhatsApp et IA : CyrSoftLab construit l'outil numérique de votre entreprise, de l'idée au lancement.",
    titre_reserver: "Réserver un échange",
    description_reserver:
      "Choisissez un créneau pour parler de votre projet : visioconférence, appel WhatsApp, appel téléphonique ou rencontre.",
    titre_mentions: "Mentions légales",
    description_mentions: "Éditeur, hébergeur et contact du site CyrSoftLab.",
    titre_confidentialite: "Politique de confidentialité",
    description_confidentialite: "Les données que le site CyrSoftLab enregistre, pourquoi, et comment exercer vos droits.",
    titre_conditions: "Conditions générales",
    description_conditions: "Conditions générales des prestations de CyrSoftLab.",
  },
  entete: {
    menu_atelier: "L'atelier",
    menu_solutions: "Solutions",
    menu_methode: "Méthode",
    menu_ia: "IA et automatisation",
    bouton: "Réserver un échange",
  },
  ouverture: {
    titre: "Vous avez l’idée. Nous la forgeons.",
    introduction:
      "Applications, boutiques, paiements, WhatsApp, IA : dites-nous ce que fait votre entreprise et regardez votre outil prendre forme, ici, en quelques secondes.",
    bouton_principal: "Construire mon prototype",
    bouton_secondaire: "Voir comment on travaille",
  },
  etabli: {
    surtitre: "L’établi — étape 01",
    titre: "Que fait votre entreprise ?",
    introduction:
      "Choisissez votre métier, puis ajoutez les outils qui vous manquent. Le téléphone se construit avec vous.",
    message_vide: "Ajoutez un premier outil : je vous montre ce qu’il change pour vos clients.",
    bouton_plan: "Emporter mon plan",
    plan_vide: "Ajoutez des outils depuis l’établi : ils apparaissent ici.",
    prochaine_etape: "Un échange avec l’équipe, à votre rythme",
  },
  solutions: {
    surtitre: "Solutions — étape 02",
    titre: "Vous vous reconnaissez ?",
    introduction:
      "Chaque métier a ses pertes de temps et ses ventes manquées. Voici celles que nous réglons le plus souvent.",
    bouton_carte: "Voir la solution",
    besoins_titre: "Et si votre besoin est ailleurs",
    besoins_introduction:
      "Vous n’avez pas besoin de tout savoir sur le numérique : nous vous accompagnons de la première idée jusqu’à l’usage au quotidien.",
    besoins_bouton: "Décrire mon besoin",
  },
  methode: {
    surtitre: "Méthode — étape 03",
    titre: "De l’idée au lancement, sans zone d’ombre.",
    introduction: "Six étapes. À chacune, vous savez ce que nous faisons et ce que vous recevez.",
    conclusion: "Vous validez chaque étape avant que nous passions à la suivante.",
  },
  ia: {
    surtitre: "IA et automatisation — étape 04",
    titre: "Vos tâches répétitives, prises en charge.",
    introduction: "Un message arrive, l’IA le comprend, l’action se fait. Choisissez un exemple et regardez.",
    garantie:
      "Vous gardez la main : chaque action automatique peut être relue et validée par votre équipe avant de partir.",
  },
  prototypes: {
    surtitre: "Prototypes de l’atelier — étape 05",
    titre: "Ce que nous pouvons construire, à essayer.",
    introduction:
      "Nos réalisations clients prendront place ici. En attendant, voici des prototypes de démonstration, clairement identifiés comme tels.",
    encart_titre: "Votre projet ici ?",
    encart_texte: "Racontez-nous votre idée : nous en faisons le prochain prototype de l’atelier.",
    encart_bouton: "Réserver un échange",
  },
  conclusion: {
    titre: "Votre idée mérite d’exister.",
    introduction: "Un premier échange pour comprendre votre projet et vous dire franchement ce que nous ferions.",
    bouton_reserver: "Réserver un échange",
    bouton_assistant: "Parler à l’assistant",
    bouton_whatsapp: "Écrire sur WhatsApp",
  },
  barre_mobile: {
    bouton: "Réserver un échange",
  },
  page_solution: {
    outils_titre: "Ce que nous pouvons construire",
    etapes_titre: "Comment se passe le projet",
    appel_titre: "Parlons de votre projet.",
    appel_bouton: "Réserver un échange",
  },
  pied: {
    solutions: "Solutions",
    contact: "Contact",
    reserver: "Réserver un échange",
    mention_demo: "Les exemples marqués [Démo] sont des démonstrations.",
  },
  mentions: {
    surtitre: "Informations légales",
    titre: "Mentions légales",
    en_attente: "Les informations sur l’éditeur et l’hébergeur du site sont en cours de publication.",
    corps: `## Propriété intellectuelle

Les textes, visuels et éléments graphiques de {nom} sont protégés. Toute reproduction demande un accord écrit préalable.

## Exemples de démonstration

Les contenus marqués [Démo] sont des exemples construits par l’atelier pour illustrer nos services. Ils ne décrivent pas des projets réalisés pour des clients.`,
  },
  confidentialite: {
    surtitre: "Vos données",
    titre: "Politique de confidentialité",
    avertissement: "Projet à faire valider par un juriste",
    corps: `## Dans votre navigateur

- Votre choix de mode Jour ou Nuit et le plan préparé dans l’atelier restent dans votre navigateur (stockage local). Ils ne nous sont pas envoyés tant que vous ne réservez pas.
- Une conversation avec l’assistant est rattachée à un identifiant gardé dans l’onglet : il disparaît à sa fermeture.
- Quand vous êtes connecté, un cookie de session et un cookie de protection des formulaires sont posés.
- Avec votre accord seulement, le site charge des balises de mesure d’audience (Google Analytics) et de publicité (Meta, Google Ads, TikTok). Quand l’équipe en active une, un bandeau vous propose le choix à votre première visite, puis de nouveau si une catégorie de balises s’ajoute ; le lien « Gérer mes cookies », en bas de page, permet de le modifier à tout moment. Sans votre accord, elles ne sont pas chargées. Une fois acceptées, elles posent leurs propres cookies. Nous leur envoyons, selon la balise, les étapes de votre parcours : page vue (adresse et titre de la page), solution consultée, réservation commencée ou confirmée. Elles recueillent aussi d’elles-mêmes des informations de navigation : votre adresse IP, les identifiants de leurs cookies, la page d’où vous venez, votre navigateur et votre appareil. Dans votre espace et sur la page ouverte par le lien de votre rendez-vous, aucune balise n’est active : si vous y arrivez depuis une autre page du site, la page se recharge sans elles. Votre choix est gardé dans votre navigateur.

## Ce que nous enregistrons

- **Votre compte** : adresse e-mail, et si vous les donnez, prénom, nom, entreprise et téléphone.
- **Vos rendez-vous et vos demandes** : format, date, description du projet, plan de l’atelier, et le suivi de l’équipe (statut, notes internes).
- **Vos conversations avec l’assistant** : les messages échangés et le résumé transmis à l’équipe. N’y écrivez pas d’informations sensibles (santé, coordonnées bancaires, mots de passe).
- **Nos propres statistiques de visite** : pages vues et étapes du parcours (atelier utilisé, réservation commencée), sans cookie, sans identifiant et sans adresse IP enregistrée.

Ces données servent à préparer et suivre vos rendez-vous, à vous répondre et à améliorer le site. Elles ne sont pas vendues. Nous ne transmettons aux régies publicitaires ni votre adresse e-mail, ni votre nom, ni le contenu de vos échanges avec l’équipe ou l’assistant. Les balises que vous avez acceptées recueillent en revanche d’elles-mêmes les informations de navigation décrites plus haut.

## Prestataires

- Hostinger : hébergement du site, de la base de données et de la messagerie qui envoie nos e-mails.
- Google : l’agenda de l’équipe et les liens de visioconférence Meet. L’invitation contient votre nom, votre adresse e-mail et le format du rendez-vous.
- Anthropic : le modèle de langage qui rédige les réponses de l’assistant et le résumé de la conversation. Les messages lui sont transmis pour produire la réponse ; nous ne lui confions pas vos données pour entraîner un modèle.
- Un service de stockage chiffré, situé hors de notre serveur, pour les sauvegardes.
- Meta, Google (Analytics et Ads) et TikTok : mesure d’audience et publicité, seulement si vous les avez acceptées et si l’équipe les a activées.

Google et Anthropic traitent ces données hors du Togo.

## Durées de conservation

- Compte créé sans que le code de connexion soit saisi : supprimé au bout de 24 heures.
- Conversations avec l’assistant : 12 mois.
- Demandes restées sans suite : 24 mois après la dernière modification, puis suppression de la demande et du compte s’il ne sert plus.
- Sauvegardes : 30 jours. Une donnée supprimée disparaît des sauvegardes dans ce délai.

## Vos droits

Depuis [votre espace](/mon-espace), vous pouvez télécharger vos données et demander la suppression de votre compte. L’équipe traite la demande et vous la confirme par e-mail. Pour corriger une information ou poser une question, écrivez à {email}. Pour effacer ce que garde votre navigateur, videz les données du site dans ses réglages.`,
  },
  conditions: {
    surtitre: "Informations légales",
    titre: "Conditions générales",
    corps: "",
  },
};
