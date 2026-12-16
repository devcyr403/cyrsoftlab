import { MOTEURS } from "./registre";
import type { EffetConfig, EffetEnv, EffetInstance, Theme } from "./types";

/** Résolution maximale du canvas : des flocons doux n'ont pas besoin de plus. */
const DPR_MAX = 1.5;
/** Plus longue durée simulée en une image : évite un saut après un retour d'onglet ou un blocage. */
const DT_MAX = 0.05;
/** Fenêtre de mesure (images) avant d'ajuster la quantité. */
const FENETRE = 90;
const COUT_MAX_MS = 3.5;
const COUT_BAS_MS = 1.2;
const INTERVALLE_LENT_MS = 40;

function creerEnv(): EffetEnv {
  const root = document.documentElement;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    theme: (): Theme => (root.getAttribute("data-theme") === "jour" ? "jour" : "nuit"),
    token: (nom) => getComputedStyle(root).getPropertyValue(nom).trim(),
    modeste: (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4,
  };
}

/**
 * Démarre un effet sur un canvas plein écran et renvoie la fonction qui l'arrête.
 * Le moteur gère tout ce qui est commun aux effets : requestAnimationFrame, pause quand l'onglet est
 * caché, redimensionnement, changement de thème et adaptation de la quantité à la puissance de l'appareil.
 */
export async function demarrer(canvas: HTMLCanvasElement, config: EffetConfig): Promise<() => void> {
  const charger = MOTEURS[config.kind];
  if (!charger) return () => {};
  const { default: fabrique } = await charger();
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const env = creerEnv();
  let largeur = 0;
  let hauteur = 0;
  let instance: EffetInstance | null = null;

  const mesurer = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
    largeur = Math.max(1, window.innerWidth);
    hauteur = Math.max(1, window.innerHeight);
    canvas.width = Math.round(largeur * dpr);
    canvas.height = Math.round(hauteur * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    instance?.resize(largeur, hauteur);
  };
  mesurer();
  instance = fabrique(config, env, largeur, hauteur);
  const effet = instance;

  let qualite = env.modeste ? 0.7 : 1;
  effet.setQualite(qualite);

  let raf = 0;
  let dernier = 0;
  let arrete = false;
  // Mesure : coût moyen d'une image (mise à jour + dessin) et intervalle moyen entre images.
  let n = 0;
  let cout = 0;
  let intervalle = 0;
  let calmes = 0;

  const ajuster = () => {
    const coutMoyen = cout / n;
    const intervalleMoyen = intervalle / n;
    if ((coutMoyen > COUT_MAX_MS || intervalleMoyen > INTERVALLE_LENT_MS) && qualite > 0.3) {
      qualite = Math.max(0.3, qualite * 0.8);
      effet.setQualite(qualite);
      calmes = 0;
    } else if (coutMoyen < COUT_BAS_MS && intervalleMoyen < 22 && qualite < 1) {
      // On ne remonte qu'après plusieurs fenêtres tranquilles, pour ne pas osciller.
      if (++calmes >= 3) {
        qualite = Math.min(1, qualite * 1.15);
        effet.setQualite(qualite);
        calmes = 0;
      }
    } else {
      calmes = 0;
    }
    n = cout = intervalle = 0;
  };

  const image = (t: number) => {
    if (arrete) return;
    raf = requestAnimationFrame(image);
    const ecart = dernier ? t - dernier : 16.7;
    dernier = t;
    const debut = performance.now();
    effet.update(Math.min(ecart / 1000, DT_MAX));
    ctx.clearRect(0, 0, largeur, hauteur);
    effet.draw(ctx);
    cout += performance.now() - debut;
    intervalle += ecart;
    if (++n >= FENETRE) ajuster();
  };

  const lancer = () => {
    if (arrete || raf || document.hidden) return;
    dernier = 0;
    raf = requestAnimationFrame(image);
  };
  const suspendre = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const surVisibilite = () => (document.hidden ? suspendre() : lancer());

  let attente = 0;
  const surTaille = () => {
    cancelAnimationFrame(attente);
    attente = requestAnimationFrame(mesurer);
  };
  const theme = new MutationObserver(() => effet.rafraichirCouleurs());

  document.addEventListener("visibilitychange", surVisibilite);
  window.addEventListener("resize", surTaille);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  lancer();

  return () => {
    arrete = true;
    suspendre();
    cancelAnimationFrame(attente);
    document.removeEventListener("visibilitychange", surVisibilite);
    window.removeEventListener("resize", surTaille);
    theme.disconnect();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}
