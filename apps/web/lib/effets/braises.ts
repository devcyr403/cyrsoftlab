import type { EffetConfig, EffetEnv, EffetFabrique, EffetInstance } from "./types";

/**
 * Braises : petites étincelles ambre qui montent lentement dans les sections immersives (`.cs-stage`).
 * Elles remplacent la neige sur mobile (voir EffetsSaisonniersClient) : même réglages d'admin pour la
 * quantité, la vitesse et l'opacité, mais la couleur vient des tokens de la marque (braise, ambre) et l'opacité
 * ne dépasse jamais 35 %. Le dessin est découpé aux sections immersives visibles : rien ne flotte sur le texte
 * des sections de lecture.
 */

const PASTILLE = 48;
/** Braises visibles en même temps à 100 % de densité, quel que soit l'écran : l'effet reste discret. */
const BASE = 16;
/** Montée (px/s) à 100 % de vitesse. */
const MONTEE = 26;
const OPACITE_MAX = 0.35;
const MINIMUM = 6;

const aleatoire = (a: number, b: number) => a + Math.random() * (b - a);

/** Pastille ronde : cœur clair, halo qui s'éteint vers le bord. */
function pastille(coeur: string, halo: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = PASTILLE;
  const g = c.getContext("2d");
  if (!g) return c;
  const r = PASTILLE / 2;
  const degrade = g.createRadialGradient(r, r, 0, r, r, r);
  degrade.addColorStop(0, coeur);
  degrade.addColorStop(0.3, halo);
  degrade.addColorStop(1, "transparent");
  g.fillStyle = degrade;
  g.fillRect(0, 0, PASTILLE, PASTILLE);
  return c;
}

const fabrique: EffetFabrique = (config: EffetConfig, env: EffetEnv, largeur: number, hauteur: number): EffetInstance => {
  let w = largeur;
  let h = hauteur;
  let qualite = 1;
  let braise: HTMLCanvasElement | null = null;

  const max = Math.min(Math.round(config.maxParticles), 40);
  const x = new Float32Array(max);
  const y = new Float32Array(max);
  const taille = new Float32Array(max);
  const montee = new Float32Array(max);
  const oscillation = new Float32Array(max);
  const frequence = new Float32Array(max);
  const phase = new Float32Array(max);
  const age = new Float32Array(max);
  const duree = new Float32Array(max);
  const alpha = new Float32Array(max);
  let temps = 0;
  let actifs = 0;

  const cible = () => Math.min(max, Math.max(MINIMUM, Math.round(BASE * (config.densityPct / 100))));

  const creer = (i: number, partout: boolean) => {
    taille[i] = aleatoire(Math.max(config.sizeMin, 3), Math.max(config.sizeMax, 6) * 0.9);
    montee[i] = MONTEE * (config.speedPct / 100) * aleatoire(0.7, 1.3);
    oscillation[i] = aleatoire(4, 14);
    frequence[i] = aleatoire(0.3, 0.9);
    phase[i] = aleatoire(0, Math.PI * 2);
    duree[i] = aleatoire(7, 14);
    alpha[i] = Math.min(config.opacityPct / 100, OPACITE_MAX) * aleatoire(0.7, 1);
    x[i] = aleatoire(0, w);
    // Départ en bas de l'écran ; au premier tirage, réparties sur toute la hauteur.
    age[i] = partout ? Math.random() * duree[i] : 0;
    y[i] = h + 10 - age[i] * montee[i];
  };

  const couleurs = () => {
    const ember = env.token("--ember") || "#E2622A";
    const amber = env.token("--amber") || "#F5A623";
    braise = pastille(amber, ember);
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
      w = largeur2;
      h = hauteur2;
      for (let i = 0; i < max; i++) {
        x[i] = (x[i] / ancienW) * w;
        y[i] = h + 10 - age[i] * montee[i];
      }
      const voulu = Math.min(max, Math.round(cible() * qualite));
      for (let i = actifs; i < voulu; i++) creer(i, true);
      actifs = voulu;
    },
    setQualite(q) {
      qualite = q;
      const voulu = Math.min(max, Math.round(cible() * q));
      for (let i = actifs; i < voulu; i++) creer(i, false);
      actifs = voulu;
    },
    rafraichirCouleurs: couleurs,
    update(dt) {
      temps += dt;
      for (let i = 0; i < actifs; i++) {
        age[i] += dt;
        if (age[i] >= duree[i]) {
          creer(i, false);
          continue;
        }
        y[i] = h + 10 - age[i] * montee[i];
        x[i] += Math.sin(temps * frequence[i] + phase[i]) * oscillation[i] * dt;
      }
    },
    draw(ctx) {
      if (!braise) return;
      // Découpe aux sections immersives visibles : les braises n'existent que sur le foyer.
      const scenes = document.getElementsByClassName("cs-stage");
      ctx.save();
      ctx.beginPath();
      let visible = false;
      for (let s = 0; s < scenes.length; s++) {
        const r = scenes[s]!.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= h) continue;
        ctx.rect(r.left, r.top, r.width, r.height);
        visible = true;
      }
      if (!visible) {
        ctx.restore();
        return;
      }
      ctx.clip();
      for (let i = 0; i < actifs; i++) {
        // Apparition et extinction en douceur : l'opacité suit un arc sur la durée de vie.
        const vie = age[i] / duree[i];
        const d = taille[i] * 2.4;
        ctx.globalAlpha = alpha[i] * Math.sin(Math.PI * vie);
        ctx.drawImage(braise, x[i] - d / 2, y[i] - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    },
  };
};

export default fabrique;
