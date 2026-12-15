/** Modes d'affichage du design system Forge. */
export type ThemeMode = "jour" | "nuit";

/** Clé localStorage du choix du visiteur (partagée avec l'assistant et la réservation). */
export const THEME_STORAGE_KEY = "cs-theme";

/**
 * Script exécuté dans le <head>, avant le premier affichage : il pose data-theme sur <html>.
 * Ordre : choix retenu, sinon préférence de l'appareil, sinon Nuit.
 */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement,t;try{t=localStorage.getItem("${THEME_STORAGE_KEY}")}catch(e){}if(t!=="jour"&&t!=="nuit"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"jour":"nuit"}d.setAttribute("data-theme",t)})()`;
