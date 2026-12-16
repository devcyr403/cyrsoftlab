/** Page d'aperçu de l'admin (cadre de l'admin) : sans assistant ni mesure d'audience. */
export const CHEMIN_APERCU = "/apercu-effets";

/** Lu dans `window.location`, sans hook : `usePathname()` dans le gabarit racine bloquerait le prérendu. */
export const surPageApercu = (): boolean => window.location.pathname.startsWith(CHEMIN_APERCU);
