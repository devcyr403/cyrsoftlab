"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ds";
import { surPageApercu } from "@/lib/effets/apercu";
import { abonner, analyser, brut, enregistrer, EVENEMENT_OUVRIR, incomplet } from "@/lib/suivi/consentement";
import type { ConfigSuivi } from "@/lib/suivi/types";
import "./suivi.css";

/**
 * Bandeau de consentement : visible tant qu'aucun choix n'est enregistré, si une catégorie proposée aujourd'hui
 * ne l'était pas au moment du choix (ex. Google Analytics activé après coup), ou si le visiteur le rouvre.
 * « Tout refuser » et « Tout accepter » ont le même poids. Fermer sans choisir n'est pas possible :
 * sans choix, aucune balise ne se charge.
 */
export function Bandeau({ config }: { config: ConfigSuivi }) {
  // null : rendu serveur ou hydratation, le stockage n'est pas encore lu (évite un écart d'hydratation).
  const stocke = useSyncExternalStore(abonner, brut, () => null);
  const [rouvert, setRouvert] = useState(false);
  const [detail, setDetail] = useState(false);
  const [mesure, setMesure] = useState(false);
  const [publicite, setPublicite] = useState(false);
  // Choix fait sur cette page : masque le bandeau même si le stockage est bloqué (le choix vaut pour la page).
  const [masque, setMasque] = useState(false);
  const zone = useRef<HTMLElement>(null);
  // Élément qui avait le focus avant la réouverture, pour le lui rendre après le choix.
  const precedent = useRef<HTMLElement | null>(null);

  // Configuration déjà validée par getSite() (lib/site-data.ts) : seules les intégrations valides y figurent.
  const aMesure = Boolean(config.ga4);
  const aPublicite = Boolean(config.meta ?? config.ads ?? config.tiktok);
  const choix = stocke === null ? null : analyser(stocke);

  useEffect(() => {
    const rouvrir = () => {
      const actif = document.activeElement;
      if (actif instanceof HTMLElement && !zone.current?.contains(actif)) precedent.current = actif;
      const actuel = analyser(brut());
      setMesure(Boolean(actuel?.mesure));
      setPublicite(Boolean(actuel?.publicite));
      setDetail(true);
      setRouvert(true);
      setMasque(false);
      // Déjà ouvert : l'effet ci-dessous ne se redéclenche pas, le focus est donné ici.
      zone.current?.focus();
    };
    window.addEventListener(EVENEMENT_OUVRIR, rouvrir);
    return () => window.removeEventListener(EVENEMENT_OUVRIR, rouvrir);
  }, []);

  // Rouvert par le visiteur : le focus va au bandeau (jamais à la première apparition).
  useEffect(() => {
    if (rouvert) zone.current?.focus();
  }, [rouvert]);

  const offre = { mesure: aMesure, publicite: aPublicite };
  const visible = stocke !== null && (choix === null || incomplet(choix, offre) || rouvert);
  if (!aMesure && !aPublicite) return null;
  if (!visible || masque || surPageApercu()) return null;

  function choisir(m: boolean, p: boolean) {
    enregistrer(aMesure && m, aPublicite && p, offre);
    setRouvert(false);
    setDetail(false);
    setMasque(true);
    // Bandeau rouvert : le focus revient là où le visiteur l'avait laissé.
    const retour = precedent.current;
    precedent.current = null;
    if (retour) requestAnimationFrame(() => retour.focus());
  }

  const objets = [
    aMesure ? "nous mesurons l’audience du site" : null,
    aPublicite ? "nous suivons l’efficacité de nos publicités" : null,
  ].filter(Boolean);

  return (
    <section
      ref={zone}
      tabIndex={-1}
      aria-labelledby="cs-consent-titre"
      className="cs-consent fixed inset-x-4 z-50 rounded-lg border border-line-strong bg-bg-raised p-5 shadow-float outline-none md:right-auto md:max-w-[30rem]"
    >
      <h2 id="cs-consent-titre" className="label m-0 mb-2 text-ink">
        {aMesure ? "Cookies et mesure d’audience" : "Cookies publicitaires"}
      </h2>
      <p className="body-s m-0 mb-4 text-ink-muted">
        Avec votre accord, {objets.join(" et ")}. Sans accord, aucune balise de ce type n’est chargée. Vous pouvez
        changer d’avis à tout moment depuis le pied de page.{" "}
        <Link href="/confidentialite" className="cs-focusable text-ember-text underline">
          Politique de confidentialité
        </Link>
      </p>
      {detail ? (
        <fieldset className="m-0 mb-4 flex flex-col gap-3 border-0 p-0">
          <legend className="sr-only">Catégories de cookies</legend>
          {aMesure ? (
            <label className="body-s flex items-start gap-3 text-ink">
              <input
                type="checkbox"
                className="cs-focusable mt-1"
                checked={mesure}
                onChange={(e) => setMesure(e.target.checked)}
              />
              <span>
                Mesure d’audience
                <span className="block text-ink-muted">Google Analytics : pages vues et parcours.</span>
              </span>
            </label>
          ) : null}
          {aPublicite ? (
            <label className="body-s flex items-start gap-3 text-ink">
              <input
                type="checkbox"
                className="cs-focusable mt-1"
                checked={publicite}
                onChange={(e) => setPublicite(e.target.checked)}
              />
              <span>
                Publicité
                <span className="block text-ink-muted">
                  Meta, Google Ads et TikTok : mesurer les résultats de nos annonces.
                </span>
              </span>
            </label>
          ) : null}
        </fieldset>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="glass" size="sm" onClick={() => choisir(false, false)}>
          Tout refuser
        </Button>
        <Button variant="glass" size="sm" onClick={() => choisir(true, true)}>
          Tout accepter
        </Button>
        {detail ? (
          <Button variant="ghost" size="sm" onClick={() => choisir(mesure, publicite)}>
            Enregistrer mon choix
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              // Choix redemandé pour une nouvelle catégorie : les réponses déjà données restent cochées.
              setMesure(Boolean(choix?.mesure));
              setPublicite(Boolean(choix?.publicite));
              setDetail(true);
            }}
          >
            Personnaliser
          </Button>
        )}
      </div>
    </section>
  );
}
