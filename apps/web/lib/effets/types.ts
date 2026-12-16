/**
 * Effets saisonniers (lot 7) : types partagés entre la configuration reçue de l'API Django
 * (GET /api/effets/saisonniers), le chargeur côté serveur, le moteur et l'aperçu de l'admin.
 */

export type Appareil = "mobile" | "tablet" | "desktop";
export type Intensite = "legere" | "moyenne" | "forte";
export type Theme = "jour" | "nuit";

/** Réglages d'un effet, tels que l'administrateur les a enregistrés. */
export interface EffetConfig {
  /** Type d'effet : clé de `MOTEURS` (registre.ts) et de `KINDS` (apps/api/effets/registry.py). */
  kind: string;
  intensity: Intensite;
  densityPct: number;
  maxParticles: number;
  sizeMin: number;
  sizeMax: number;
  speedPct: number;
  opacityPct: number;
  /** Couleur #RRGGBB en mode Nuit ; vide : couleur du thème. */
  colorNight: string;
  colorDay: string;
  windPct: number;
  devices: Appareil[];
  /** Adresses concernées ; `null` : tout le site. */
  pages: string[] | null;
  /** Dates ISO 8601 (UTC) ; `null` : sans limite. */
  start: string | null;
  end: string | null;
}

/** Ce que le moteur apprend de la page : taille, thème, puissance de l'appareil. */
export interface EffetEnv {
  theme: () => Theme;
  /** Valeur d'une variable CSS des tokens (par exemple « --ink »), vide si absente. */
  token: (name: string) => string;
  /** Appareil modeste : moins de cœurs ou de mémoire. */
  modeste: boolean;
}

/** Un effet en marche : le moteur (moteur.ts) l'appelle à chaque image. */
export interface EffetInstance {
  resize: (largeur: number, hauteur: number) => void;
  /** 0 à 1 : part de la quantité visée à garder (adaptation aux performances). */
  setQualite: (q: number) => void;
  update: (dt: number) => void;
  draw: (ctx: CanvasRenderingContext2D) => void;
  /** Le thème (ou ses variables) a changé. */
  rafraichirCouleurs: () => void;
  readonly quantite: number;
}

export type EffetFabrique = (config: EffetConfig, env: EffetEnv, largeur: number, hauteur: number) => EffetInstance;
