import Link from "next/link";
import { Button, ThemeToggle } from "@/components/ds";
import { getSite } from "@/lib/site-data";

/** En-tête du site : nom ou logo (réglages de l'admin), menu, interrupteur Jour/Nuit, action principale. */
export async function SiteHeader() {
  const { contenus, parametres } = await getSite();
  const t = contenus.entete;
  const { nom, logo } = parametres.identite;
  const nav = [
    { href: "/#etabli", label: t.menu_atelier },
    { href: "/#solutions", label: t.menu_solutions },
    { href: "/#methode", label: t.menu_methode },
    { href: "/#ia", label: t.menu_ia },
  ];
  return (
    <header className="relative z-10 flex items-center justify-between gap-3 px-5 py-6 sm:px-8 lg:px-16">
      <Link
        href="/"
        className="cs-focusable font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink no-underline"
      >
        {logo ? (
          // Logo téléversé dans l'admin : hauteur fixe, largeur selon le fichier.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={nom} className="block h-9 w-auto max-w-[200px]" />
        ) : (
          nom
        )}
      </Link>
      <nav aria-label="Navigation principale" className="hidden lg:block">
        <ul className="flex gap-8">
          {nav.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="cs-focusable label text-ink hover:text-ember-text">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center gap-3">
        <ThemeToggle />
        {/* Sur mobile, l'action principale reste dans la page : l'en-tête garde le nom et le mode. */}
        <Button href="/reserver" size="sm" arrow className="max-sm:hidden">
          {t.bouton}
        </Button>
      </div>
    </header>
  );
}
