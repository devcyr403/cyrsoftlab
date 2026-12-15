import Link from "next/link";
import { CONTACT, SITE, whatsappLink } from "@/lib/site";
import { SOLUTIONS } from "@/lib/content/solutions";

/** Pied de page : coordonnées (affichées seulement si elles sont renseignées), solutions, informations légales. */
export function SiteFooter() {
  const link = "cs-focusable body-s text-ink-muted hover:text-ember-text";
  return (
    <footer className="border-t border-line-strong bg-bg-sunken">
      <div className="mx-auto grid max-w-[1280px] gap-12 px-8 py-16 md:grid-cols-[1.4fr_1fr_1fr] lg:px-16">
        <div className="flex flex-col gap-3">
          <p className="m-0 font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink">{SITE.name}</p>
          <p className="body-s m-0 max-w-[40ch] text-ink-muted">{SITE.tagline}</p>
          {CONTACT.city ? <p className="body-s m-0 text-ink-muted">{CONTACT.city}</p> : null}
        </div>
        <nav aria-label="Solutions">
          <p className="label m-0 mb-4 text-ink">Solutions</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {SOLUTIONS.map((s) => (
              <li key={s.slug}>
                <Link href={`/solutions/${s.slug}`} className={link}>
                  {s.sector}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="label m-0 mb-4 text-ink">Contact</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            <li>
              <Link href="/reserver" className={link}>
                Réserver un échange
              </Link>
            </li>
            {CONTACT.email ? (
              <li>
                <a href={`mailto:${CONTACT.email}`} className={link}>
                  {CONTACT.email}
                </a>
              </li>
            ) : null}
            {CONTACT.whatsapp ? (
              <li>
                <a href={whatsappLink(CONTACT.whatsapp)} className={link}>
                  WhatsApp
                </a>
              </li>
            ) : null}
            {CONTACT.phone ? (
              <li>
                <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`} className={link}>
                  {CONTACT.phone}
                </a>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1280px] flex-wrap gap-x-8 gap-y-2 border-t border-line-strong px-8 py-6 lg:px-16">
        <Link href="/mentions-legales" className={link}>
          Mentions légales
        </Link>
        <Link href="/confidentialite" className={link}>
          Confidentialité
        </Link>
        <span className="body-s text-ink-muted">© CyrSoftLab</span>
        <span className="body-s text-ink-muted">Les exemples marqués [Démo] sont des démonstrations.</span>
      </div>
    </footer>
  );
}
