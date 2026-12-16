import { NOMS } from "./evenements";
import type { Categorie, ConfigSuivi, Etape, IdFournisseur } from "./types";

/**
 * Domaines contactés par chaque balise. Liste de départ établie d'après la documentation des fournisseurs ;
 * à compléter en navigateur réel avec les violations de CSP. `scripts/verifier-csp.ts` contrôle que chaque
 * domaine figure dans la CSP de `infra/Caddyfile`.
 */
export const DOMAINES: Record<IdFournisseur, { script: string[]; connect: string[]; img: string[] }> = {
  meta: {
    script: ["https://connect.facebook.net"],
    connect: ["https://www.facebook.com", "https://connect.facebook.net"],
    img: ["https://www.facebook.com"],
  },
  ga4: {
    script: ["https://www.googletagmanager.com"],
    connect: ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"],
    img: ["https://*.google-analytics.com", "https://*.googletagmanager.com"],
  },
  ads: {
    script: ["https://www.googletagmanager.com", "https://www.googleadservices.com"],
    connect: ["https://*.g.doubleclick.net", "https://www.google.com", "https://www.googleadservices.com"],
    img: ["https://*.g.doubleclick.net", "https://www.google.com", "https://www.googleadservices.com"],
  },
  tiktok: {
    script: ["https://analytics.tiktok.com"],
    connect: ["https://analytics.tiktok.com"],
    img: ["https://analytics.tiktok.com"],
  },
};

export interface Fournisseur {
  categorie: Categorie;
  /** L'intégration est-elle présente dans la configuration ? */
  configure(c: ConfigSuivi): boolean;
  charger(c: ConfigSuivi): void;
  envoyer(c: ConfigSuivi, etape: Etape, detail: string): void;
}

type Appel = (...args: unknown[]) => void;

interface Fbq extends Appel {
  queue: unknown[];
  push: Fbq;
  loaded: boolean;
  version: string;
  callMethod?: Appel;
  disablePushState?: boolean;
}
interface Ttq extends Array<unknown> {
  _i: Record<string, unknown[] & { _u?: string }>;
  _t: Record<string, number>;
  _o: Record<string, object>;
  [methode: string]: unknown;
}
interface Fenetre {
  fbq?: Fbq;
  _fbq?: Fbq;
  dataLayer?: unknown[];
  gtag?: Appel;
  ttq?: Ttq;
  TiktokAnalyticsObject?: string;
}
const fenetre = (): Fenetre => window as unknown as Fenetre;

function ajouterScript(src: string): void {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

// ---------- Meta Pixel ----------

const meta: Fournisseur = {
  categorie: "publicite",
  configure: (c) => Boolean(c.meta),
  charger(c) {
    const id = c.meta?.pixel_id;
    if (!id) return;
    const w = fenetre();
    if (!w.fbq) {
      // File d'attente reprise par fbevents.js à son chargement (même contrat que l'extrait de Meta).
      const fbq: Fbq = ((...args: unknown[]) => {
        if (fbq.callMethod) fbq.callMethod(...args);
        else fbq.queue.push(args);
      }) as Fbq;
      fbq.queue = [];
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = "2.0";
      // Pas de PageView automatique de fbevents.js à chaque navigation interne : le module les envoie
      // lui-même. Comportement documenté par Meta, à contrôler avec Meta Pixel Helper avant l'ouverture.
      fbq.disablePushState = true;
      w.fbq = fbq;
      w._fbq = fbq;
    }
    ajouterScript("https://connect.facebook.net/en_US/fbevents.js");
    w.fbq("init", id);
  },
  envoyer(c, etape, detail) {
    const nom = NOMS.meta[etape];
    const fbq = fenetre().fbq;
    if (!nom || !c.meta || !fbq) return;
    if (etape === "solution") fbq("track", nom, { content_name: detail });
    else fbq("track", nom);
  },
};

// ---------- Google (gtag.js, partagé par GA4 et Google Ads) ----------

function initialiserGtag(idPourLeScript: string): void {
  const w = fenetre();
  if (w.gtag) return;
  w.dataLayer = w.dataLayer ?? [];
  w.gtag = function gtag() {
    // gtag.js ne reconnaît que des objets « arguments » dans dataLayer, pas des tableaux.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer?.push(arguments);
  };
  w.gtag("js", new Date());
  ajouterScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(idPourLeScript)}`);
}

const ga4: Fournisseur = {
  categorie: "mesure",
  configure: (c) => Boolean(c.ga4),
  charger(c) {
    const id = c.ga4?.mesure_id;
    if (!id) return;
    initialiserGtag(id);
    // Les pages vues sont envoyées une par une (navigation interne comprise) : pas d'envoi automatique.
    fenetre().gtag?.("config", id, { send_page_view: false });
  },
  envoyer(c, etape, detail) {
    const nom = NOMS.ga4[etape];
    const gtag = fenetre().gtag;
    if (!nom || !c.ga4 || !gtag) return;
    // send_to : sans lui, gtag envoie aussi l'événement à Google Ads quand les deux sont chargés.
    const send_to = c.ga4.mesure_id;
    if (etape === "page") {
      // Adresse complète : garde les utm_* et le gclid nécessaires à l'attribution des campagnes.
      gtag("event", nom, { send_to, page_title: document.title, page_location: window.location.href });
    } else if (etape === "solution") {
      gtag("event", nom, { send_to, items: [{ item_id: detail, item_name: detail }] });
    } else {
      gtag("event", nom, { send_to });
    }
  },
};

const ads: Fournisseur = {
  categorie: "publicite",
  configure: (c) => Boolean(c.ads),
  charger(c) {
    const id = c.ads?.conversion_id;
    if (!id) return;
    initialiserGtag(id);
    // Google Ads ne reçoit que la conversion (spécification) : pas de page vue automatique.
    fenetre().gtag?.("config", id, { send_page_view: false });
  },
  envoyer(c, etape) {
    const nom = NOMS.ads[etape];
    const gtag = fenetre().gtag;
    if (!nom || !c.ads || !gtag) return;
    gtag("event", nom, { send_to: `${c.ads.conversion_id}/${c.ads.libelle}` });
  },
};

// ---------- TikTok Pixel ----------

const METHODES_TIKTOK = [
  "page",
  "track",
  "identify",
  "instances",
  "debug",
  "on",
  "off",
  "once",
  "ready",
  "alias",
  "group",
  "enableCookie",
  "disableCookie",
  "holdConsent",
  "revokeConsent",
  "grantConsent",
];

const tiktok: Fournisseur = {
  categorie: "publicite",
  configure: (c) => Boolean(c.tiktok),
  charger(c) {
    const id = c.tiktok?.pixel_id;
    if (!id) return;
    const w = fenetre();
    w.TiktokAnalyticsObject = "ttq";
    // File d'attente reprise par events.js : même contrat que l'extrait de TikTok (méthodes différées,
    // _i, _t et _o par identifiant, _u adresse du script). À comparer à l'extrait actuel du Gestionnaire
    // d'événements.
    const ttq = (w.ttq = w.ttq ?? (Object.assign([], { _i: {}, _t: {}, _o: {} }) as unknown as Ttq));
    for (const methode of METHODES_TIKTOK) {
      ttq[methode] = ttq[methode] ?? ((...args: unknown[]) => ttq.push([methode, ...args]));
    }
    ttq._i[id] = Object.assign([], { _u: "https://analytics.tiktok.com/i18n/pixel/events.js" });
    ttq._t[id] = Date.now();
    ttq._o[id] = {};
    ajouterScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(id)}&lib=ttq`);
  },
  envoyer(c, etape, detail) {
    const nom = NOMS.tiktok[etape];
    const ttq = fenetre().ttq;
    if (!nom || !c.tiktok || !ttq) return;
    if (etape === "page") (ttq.page as Appel)();
    else if (etape === "solution") (ttq.track as Appel)(nom, { content_name: detail });
    else (ttq.track as Appel)(nom);
  },
};

export const FOURNISSEURS: Record<IdFournisseur, Fournisseur> = { meta, ga4, ads, tiktok };
export const IDS = Object.keys(FOURNISSEURS) as IdFournisseur[];
