import Link from "next/link";
import { whatsappLink } from "@/lib/site";
import { getSite, RESEAUX } from "@/lib/site-data";
import { GererCookies } from "./suivi/GererCookies";

/** Pied de page : coordonnées et réseaux (affichés seulement s'ils sont renseignés), solutions, liens légaux. */
export async function SiteFooter() {
  const { contenus, parametres } = await getSite();
  const t = contenus.pied;
  const { identite, coordonnees: c } = parametres;
  const reseaux = RESEAUX.filter((r) => c.reseaux[r.id]);
  const conditions = contenus.conditions.corps.trim() !== "";
  const link = "cs-focusable body-s text-ink-muted hover:text-ember-text";
  return (
    <footer className="border-t border-line-strong bg-bg-sunken">
      <div className="mx-auto grid max-w-[1280px] gap-12 px-8 py-16 md:grid-cols-[1.4fr_1fr_1fr] lg:px-16">
        <div className="flex flex-col gap-3">
          <p className="m-0 font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink">{identite.nom}</p>
          <p className="body-s m-0 max-w-[40ch] text-ink-muted">{identite.slogan}</p>
          {c.adresse ? <p className="body-s m-0 text-ink-muted">{c.adresse}</p> : null}
          {c.ville ? <p className="body-s m-0 text-ink-muted">{c.ville}</p> : null}
          {c.horaires ? <p className="body-s m-0 text-ink-muted">{c.horaires}</p> : null}
          {reseaux.length ? (
            <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0" aria-label="Réseaux sociaux">
              {reseaux.map((r) => (
                <li key={r.id}>
                  <a href={c.reseaux[r.id]} className={link} rel="noopener noreferrer" target="_blank">
                    {r.nom}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <nav aria-label={t.solutions}>
          <p className="label m-0 mb-4 text-ink">{t.solutions}</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {contenus.cartes_solutions.map((s) => (
              <li key={s.slug}>
                <Link href={`/solutions/${s.slug}`} className={link}>
                  {s.sector}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="label m-0 mb-4 text-ink">{t.contact}</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            <li>
              <Link href="/reserver" className={link}>
                {t.reserver}
              </Link>
            </li>
            {c.email ? (
              <li>
                <a href={`mailto:${c.email}`} className={link}>
                  {c.email}
                </a>
              </li>
            ) : null}
            {c.whatsapp ? (
              <li>
                <a href={whatsappLink(c.whatsapp)} className={link}>
                  WhatsApp
                </a>
              </li>
            ) : null}
            {c.telephone ? (
              <li>
                <a href={`tel:${c.telephone.replace(/[^\d+]/g, "")}`} className={link}>
                  {c.telephone}
                </a>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1280px] flex-wrap gap-x-8 gap-y-2 border-t border-line-strong px-8 py-6 lg:px-16">
        <Link href="/mentions-legales" className={link}>
          {contenus.mentions.titre}
        </Link>
        <Link href="/confidentialite" className={link}>
          {contenus.confidentialite.titre}
        </Link>
        {conditions ? (
          <Link href="/conditions-generales" className={link}>
            {contenus.conditions.titre}
          </Link>
        ) : null}
        {Object.keys(parametres.suivi).length ? <GererCookies className={link} /> : null}
        <span className="body-s text-ink-muted">© {identite.nom}</span>
        <span className="body-s text-ink-muted">{t.mention_demo}</span>
      </div>
    </footer>
  );
}
