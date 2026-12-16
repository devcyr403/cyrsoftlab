import type { EffetConfig, EffetEnv, EffetFabrique, EffetInstance } from "./types";

/**
 * Neige : flocons sur trois plans (fond, milieu, premier plan).
 * - Plus un flocon est proche, plus il est grand, rapide, opaque et sensible au vent (parallaxe).
 * - Chaque flocon oscille doucement ; un vent lent, avec des rafales, pousse l'ensemble.
 * - Un flocon = un drawImage d'une pastille pré-rendue (3 pastilles, plus floues au premier plan) :
 *   pas de dégradé ni d'ombre par image, donc un coût très faible.
 */

/** Flocons par million de pixels, selon l'intensité (1440 × 900 ≈ 1,3 million). */
const PAR_MPX = { legere: 40, moyenne: 80, forte: 150 } as const;
/** Chute de base (px/s) à 100 %, pour un flocon de profondeur moyenne. */
const VITESSE = 46;
/** Vent maximal (px/s) à 100 %. */
const VENT_MAX = 60;
const MINIMUM = 18;

/** Part des flocons et plage de profondeur de chaque plan : fond, milieu, premier plan. */
const PLANS = [
  { part: 0.5, de: 0, a: 0.33, dur: 0.85 },
  { part: 0.32, de: 0.33, a: 0.7, dur: 0.55 },
  { part: 0.18, de: 0.7, a: 1, dur: 0.15 },
] as const;

const PASTILLE = 64;

/** Pastille ronde et douce ; `dur` : part du rayon qui reste nette (0 = très floue). */
function pastille(couleur: string, dur: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = PASTILLE;
  const g = c.getContext("2d");
  if (!g) return c;
  const rayon = PASTILLE / 2;
  const degrade = g.createRadialGradient(rayon, rayon, 0, rayon, rayon, rayon);
  degrade.addColorStop(0, couleur);
  degrade.addColorStop(Math.max(0.01, dur), couleur);
  degrade.addColorStop(1, "transparent");
  g.fillStyle = degrade;
  g.fillRect(0, 0, PASTILLE, PASTILLE);
  return c;
}

const aleatoire = (a: number, b: number) => a + Math.random() * (b - a);

const fabrique: EffetFabrique = (config: EffetConfig, env: EffetEnv, largeur: number, hauteur: number): EffetInstance => {
  let w = largeur;
  let h = hauteur;
  let qualite = 1;
  let temps = 0;
  let pastilles: HTMLCanvasElement[] = [];
  /** Facteur appliqué à l'opacité : en mode Jour sans couleur choisie, des flocons plus discrets. */
  let facteurOpacite = 1;

  // Tableaux typés : aucun objet par flocon, donc pas de pression sur le ramasse-miettes.
  const max = Math.round(config.maxParticles);
  const x = new Float32Array(max);
  const y = new Float32Array(max);
  const taille = new Float32Array(max);
  const chute = new Float32Array(max);
  const oscillation = new Float32Array(max);
  const frequence = new Float32Array(max);
  const phase = new Float32Array(max);
  const alpha = new Float32Array(max);
  const prise = new Float32Array(max);
  const plan = new Uint8Array(max);

  const cible = () => {
    const mpx = (w * h) / 1_000_000;
    const voulu = PAR_MPX[config.intensity] * mpx * (config.densityPct / 100);
    return Math.min(max, Math.max(MINIMUM, Math.round(voulu)));
  };
  let actifs = 0;

  const placer = (i: number, partout: boolean) => {
    x[i] = aleatoire(-w * 0.1, w * 1.1);
    y[i] = partout ? Math.random() * h : -taille[i] - Math.random() * h * 0.1;
  };

  const creer = (i: number, partout: boolean) => {
    // Le plan se déduit de l'indice : les premiers indices sont au fond, les derniers au premier plan.
    // Un mélange fixe garde la répartition stable quand la quantité change.
    const r = (i * 0.6180339887) % 1;
    const p = r < PLANS[0].part ? 0 : r < PLANS[0].part + PLANS[1].part ? 1 : 2;
    plan[i] = p;
    const { de, a } = PLANS[p];
    const profondeur = aleatoire(de, a);
    taille[i] = config.sizeMin + (config.sizeMax - config.sizeMin) * profondeur;
    chute[i] = VITESSE * (0.45 + 0.9 * profondeur) * (config.speedPct / 100) * aleatoire(0.85, 1.15);
    oscillation[i] = aleatoire(6, 22) * (0.5 + 0.5 * profondeur);
    frequence[i] = aleatoire(0.25, 0.8);
    phase[i] = aleatoire(0, Math.PI * 2);
    alpha[i] = (config.opacityPct / 100) * (0.25 + 0.75 * profondeur) * aleatoire(0.8, 1);
    prise[i] = 0.5 + profondeur;
    placer(i, partout);
  };

  const couleurs = () => {
    const nuit = env.theme() === "nuit";
    const choisie = nuit ? config.colorNight : config.colorDay;
    const couleur = choisie || env.token(nuit ? "--ink" : "--ink-muted") || (nuit ? "#ffffff" : "#6b4a3a");
    facteurOpacite = !nuit && !choisie ? 0.75 : 1;
    pastilles = PLANS.map((p) => pastille(couleur, p.dur));
  };

  const reconstruire = () => {
    actifs = Math.min(max, Math.round(cible() * qualite));
    for (let i = 0; i < max; i++) creer(i, true);
  };

  couleurs();
  reconstruire();

  return {
    get quantite() {
      return actifs;
    },
    resize(largeur2, hauteur2) {
      const ancienW = w;
      const ancienH = h;
      w = largeur2;
      h = hauteur2;
      // Les flocons gardent leur place relative : pas de saut quand le téléphone pivote.
      for (let i = 0; i < max; i++) {
        x[i] = (x[i] / ancienW) * w;
        y[i] = (y[i] / ancienH) * h;
      }
      const voulu = Math.min(max, Math.round(cible() * qualite));
      for (let i = actifs; i < voulu; i++) creer(i, true);
      actifs = voulu;
    },
    setQualite(q) {
      qualite = q;
      const voulu = Math.min(max, Math.round(cible() * q));
      // Les flocons qui réapparaissent repartent du haut : pas d'apparition au milieu de l'écran.
      for (let i = actifs; i < voulu; i++) creer(i, false);
      actifs = voulu;
    },
    rafraichirCouleurs: couleurs,
    update(dt) {
      temps += dt;
      // Vent : une base lente, des rafales qui vont et viennent, jamais tout à fait nul.
      const rafale = 0.65 + 0.35 * Math.sin(temps * 0.13) + 0.15 * Math.sin(temps * 0.41 + 1.3);
      const vent = (config.windPct / 100) * VENT_MAX * Math.max(0.1, rafale);
      for (let i = 0; i < actifs; i++) {
        const dx = Math.sin(temps * frequence[i] + phase[i]) * oscillation[i] + vent * prise[i];
        x[i] += dx * dt;
        y[i] += chute[i] * dt;
        const t = taille[i];
        if (y[i] > h + t) placer(i, false);
        else if (x[i] > w + t) x[i] = -t;
        else if (x[i] < -t) x[i] = w + t;
      }
    },
    draw(ctx) {
      for (let i = 0; i < actifs; i++) {
        // La pastille s'efface vers ses bords : on la dessine un peu plus large que la taille demandée.
        const d = taille[i] * 1.3;
        ctx.globalAlpha = alpha[i] * facteurOpacite;
        ctx.drawImage(pastilles[plan[i]], x[i] - d / 2, y[i] - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
    },
  };
};

export default fabrique;
