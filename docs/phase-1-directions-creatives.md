# CyrSoftLab — Phase 1 : trois directions créatives

> Statut : proposition à valider. Aucun développement n'est commencé.
> Tout contenu marqué **[DÉMO]** est un exemple de démonstration, pas un client ni un projet réel.

---

## 0. Ce que j'ai retenu de CyrSoftLab

- **Promesse de fond** : transformer une idée floue en un produit numérique qui fonctionne et qui rapporte.
- **Cible réelle** : des entrepreneurs et des PME, beaucoup en Afrique francophone, souvent pressés, sur mobile, parfois avec une connexion limitée, et qui achètent d'abord de la **confiance**.
- **Avantage différenciant** : l'étendue (web, mobile, WhatsApp, paiement, billetterie, restauration, 3D, IA). Le risque est de paraître « on fait tout ». Le site doit donc montrer que tout cela forme **un système cohérent** autour du business du client.
- **Contrainte d'honnêteté** : pas encore de références clients à afficher. La preuve doit donc venir de **l'expérience elle-même** et de démonstrations interactives clairement étiquetées.

**Conséquence directe :** le « waouh » ne doit pas être décoratif. Il doit être **une démonstration de compétence que le visiteur manipule lui-même**.

---

## Concept A — « L'Atelier » *(recommandé)*

### L'idée
La plateforme est un atelier de fabrication. Le visiteur n'y lit pas ce que CyrSoftLab sait faire : il **y apporte son idée et la voit prendre forme**. Croquis → plan → interface → produit en ligne. Le fil rouge visuel est le passage du trait de crayon à l'interface finie.

### Narration
1. **Ouverture** : une page de carnet. Un trait se dessine sous le curseur, puis se « solidifie » en interface réelle. Accroche : *« Vous avez l'idée. Nous fabriquons ce qui la fait tourner. »*
2. **L'établi** : une question simple, « Que fait votre entreprise ? » (restaurant, boutique, événementiel, services, autre).
3. **Le prototype en direct [DÉMO]** : selon la réponse, le site assemble sous les yeux du visiteur une mini-maquette de *son* outil : menu de commande avec paiement mobile, billetterie avec QR code, boutique, flux de commande WhatsApp. Chaque brique s'emboîte avec un son et un mouvement mécaniques discrets.
4. **Les expertises** sont les « outils de l'établi » : survoler un outil montre ce qu'il ajoute au prototype en cours (paiement, automatisation IA, chatbot…). On présente des bénéfices, pas des technologies.
5. **Le processus** : une ligne de fabrication scrollée (Idée → Plan → Maquette → Construction → Mise en service → Suivi), avec la durée et ce que le client reçoit à chaque étape.
6. **IA et automatisation** : la « machine » de l'atelier. Une démo où un message client WhatsApp **[DÉMO]** entre, est compris, classé et reçoit une réponse, puis une commande est créée.
7. **Réalisations** : un espace « Prototypes de l'atelier », étiqueté comme démonstrations, prêt à accueillir de vraies études de cas plus tard.
8. **Conversion** : *« Emportez votre plan. »* Le prototype construit devient le brief de projet. Le visiteur réserve un rendez-vous pour en parler, avec son brief déjà rempli.

### Direction visuelle
| Rôle | Couleur | Hex |
|---|---|---|
| Papier (fond) | crème chaude | `#F3EEE5` |
| Encre (texte) | noir chaud | `#16140F` |
| Signal (actions, CTA) | orange atelier | `#FF5A1F` |
| Circuit (états actifs, IA) | vert profond | `#1E6B57` |
| Graphite (traits, bordures) | gris chaud | `#BDB5A6` |
| Mode nuit, fond | encre profonde | `#121110` |

- **Typographie** : *Fraunces* (titres, serif variable avec beaucoup de caractère, qu'on peut faire « respirer » en animant son axe de graisse) + *Geist* (texte) + *Geist Mono* (annotations techniques, cotes, étiquettes [DÉMO]).
- **Motifs** : traits de construction, cotes, repères de coupe. Les interfaces apparaissent « dessinées » puis passent en couleur.
- **3D** : légère et utile. Les briques du prototype sont des cartes 3D (React Three Fiber) qui s'emboîtent. Sur mobile ou appareil faible, on passe en 2D animée, avec le même récit.

### Interactions signature
- Le curseur est un **crayon** : il laisse un trait éphémère qui s'accroche aux éléments interactifs.
- Le **prototype vivant** reste ancré en bas d'écran pendant le scroll et s'enrichit à chaque section visitée.
- Avec *prefers-reduced-motion*, les traits apparaissent directement et le prototype se met à jour par fondu.

### Ce que ressent le visiteur
Curiosité (« qu'est-ce qui se dessine ? ») → émerveillement (son idée devient une interface) → découverte (chaque outil ajoute quelque chose) → confiance (processus clair, durées, livrables) → projection (« c'est *mon* outil ») → passage à l'action (le brief est déjà prêt) → retour (il peut revenir modifier son prototype).

### Forces / risques
- ✅ Conversion la plus forte : le visiteur repart avec quelque chose qui lui appartient.
- ✅ Prouve la compétence sans inventer de références.
- ✅ Léger : fonctionne bien sur mobile et en bas débit.
- ⚠️ Les modèles de prototypes sont à concevoir avec soin (4 ou 5 secteurs au départ, pas 20).

---

## Concept B — « Constellation »

### L'idée
Toute entreprise est un réseau : clients, commandes, paiements, messages, équipes. CyrSoftLab **connecte** ces points. Le site est un ciel nocturne vivant où chaque étoile est un processus métier. Le visiteur relie ses propres points et voit son entreprise s'allumer.

### Narration
1. **Ouverture** : une nuit dense de particules. Elles convergent vers le curseur et forment le monogramme CyrSoftLab. Accroche : *« Tout ce qui fait tourner votre entreprise, enfin connecté. »*
2. **L'univers** : vision et philosophie racontées en constellations qui se forment au scroll.
3. **Votre réseau** : le visiteur choisit ses points (clients sur WhatsApp, paiement mobile, stock, réservations…). Des lignes lumineuses se tracent, et chaque connexion révèle le service CyrSoftLab correspondant.
4. **IA** : un « cœur » au centre du réseau. Les messages entrants **[DÉMO]** y passent et ressortent sous forme d'actions automatiques.
5. **Conversion** : *« Allumer ce réseau. »* La carte construite est jointe à la demande de rendez-vous.

### Direction visuelle
| Rôle | Couleur | Hex |
|---|---|---|
| Nuit (fond) | noir bleuté | `#0A0E12` |
| Ivoire (texte) | ivoire | `#ECE7DA` |
| Or (connexions, CTA) | or chaud | `#F2B01E` |
| Lagune (IA, états actifs) | vert d'eau | `#00B39A` |
| Braise (alertes, accents) | terracotta | `#D4572E` |

- **Typographie** : *Clash Display* (titres) + *Satoshi* (texte), via Fontshare.
- **3D** : champ de particules GPU (Three.js / shaders), profondeur de champ, parallaxe au gyroscope sur mobile.

### Forces / risques
- ✅ Effet « waouh » immédiat, très mémorable.
- ✅ Raconte parfaitement l'intégration (WhatsApp + paiement + IA).
- ⚠️ Plus abstrait : un restaurateur peut ne pas se reconnaître tout de suite.
- ⚠️ Lourd en GPU. Il faut une version dégradée sérieuse pour les mobiles d'entrée de gamme.
- ⚠️ Le fond sombre avec particules est un registre déjà vu chez beaucoup d'acteurs tech et IA. Il faut une exécution très singulière.

---

## Concept C — « La Ville »

### L'idée
Une ville numérique isométrique, inspirée de l'énergie des marchés et des rues d'Afrique de l'Ouest. Chaque bâtiment est une solution qui fonctionne : le maquis prend des commandes, le guichet vend des billets, la boutique encaisse, le kiosque répond sur WhatsApp. Le visiteur se promène, entre dans les bâtiments et teste.

### Narration
1. **Ouverture** : la ville s'éveille à l'aube, les lumières s'allument rue par rue. Accroche : *« Bienvenue dans la ville où chaque entreprise a son outil. »*
2. **La promenade** : le scroll fait avancer une caméra le long de la rue principale. Chaque bâtiment ouvre une démo interactive **[DÉMO]**.
3. **Le chantier** : le processus de création est raconté comme la construction d'un bâtiment.
4. **La tour de contrôle** : l'IA et l'automatisation supervisent la ville.
5. **Conversion** : *« Construisez votre adresse. »* Le visiteur place sa propre parcelle dans la ville et réserve pour la bâtir.

### Direction visuelle
| Rôle | Couleur | Hex |
|---|---|---|
| Sable (fond) | sable clair | `#FFF3DF` |
| Encre (texte) | quasi noir | `#1A1A1A` |
| Piment (CTA) | rouge piment | `#E3452F` |
| Feuille (succès, nature) | vert | `#2D7A4E` |
| Soleil (lumière, accents) | jaune | `#F5BF2A` |
| Wax (liens, info) | indigo | `#2B5BA6` |

- **Typographie** : *Bricolage Grotesque* (titres, chaleureuse et expressive) + *DM Sans* (texte).
- **3D** : scène isométrique low-poly (React Three Fiber), éclairage qui évolue de l'aube à la nuit selon la progression.

### Forces / risques
- ✅ Identité très forte, ancrée, immédiatement reconnaissable.
- ✅ Chaque secteur se reconnaît dans un bâtiment.
- ⚠️ Le plus coûteux à produire et à maintenir (modélisation 3D, nombreuses démos).
- ⚠️ Peut paraître ludique, voire « jeu », auprès des grands comptes.
- ⚠️ Le plus lourd en bas débit.

---

## Recommandation

**Concept A, « L'Atelier », comme colonne vertébrale, en empruntant à B le motif des connexions lumineuses pour la section IA et automatisation.**

Pourquoi :
1. C'est le seul concept où le « waouh » **est** l'argument de vente : le visiteur voit CyrSoftLab construire *son* outil.
2. Il produit un **brief qualifié** avant même le rendez-vous, ce qui est précieux pour l'équipe commerciale et pour le chatbot.
3. Il tient la promesse de performance (bas débit, appareils modestes) sans sacrifier l'identité.
4. Le registre crème, encre et orange se distingue nettement des sites d'agences sombres à dégradés.

---

## Ce que je challenge dans le brief

1. **Le compte obligatoire avant de réserver.** Garder la vérification par code e-mail, mais l'intégrer à la dernière étape de la réservation, sans écran « Créer un compte » séparé. Le compte est créé implicitement. Prévoir aussi la vérification par **WhatsApp** en option : pour beaucoup de visiteurs, c'est plus naturel que l'e-mail.
2. **Le chatbot ne doit pas être une bulle de plus en bas à droite.** Dans l'Atelier, il devient le *chef d'atelier* : il commente le prototype en cours, pose les questions de qualification au bon moment et pré-remplit le brief. Une seule personnalité, intégrée au récit.
3. **Neuf sections, c'est long sur mobile.** Je propose de fusionner « Expertises » et « Solutions métiers » dans le prototype interactif, et « Conclusion » et « Rendez-vous » dans une seule fin. On garde environ six temps forts.
4. **Les réalisations.** Sans projets publiables, une section « Réalisations » vide affaiblit la confiance. Mieux vaut des « Prototypes de l'atelier » clairement étiquetés [DÉMO], puis ajouter de vraies études de cas dès qu'elles existent.
5. **Le « prototype en 60 secondes » ne doit pas dépendre d'une génération IA en direct** au départ : coût, lenteur et abus possibles. Des modèles préconçus et paramétrés suffisent et sont instantanés. L'IA sert au chatbot et à la démo d'automatisation.

---

## Prochaine étape (phase 2, après ta validation)

- Choix ou ajustement de la direction.
- Création du design system (couleurs, typographies, espacements, composants) dans le design system Claude Design lié à ce dépôt.
- Maquettes haute fidélité desktop et mobile, puis prototype interactif de l'ouverture et du prototype vivant.
