import Link from "next/link";
import { Button, ThemeToggle } from "@/components/ds";

const NAV = [
  { href: "/#etabli", label: "L'atelier" },
  { href: "/#solutions", label: "Solutions" },
  { href: "/#methode", label: "Méthode" },
  { href: "/#ia", label: "IA et automatisation" },
];

/** En-tête du site : nom CyrSoftLab, menu, interrupteur Jour/Nuit, action principale. */
export function SiteHeader() {
  return (
    <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-8 py-6 lg:px-16">
      <Link
        href="/"
        className="cs-focusable font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink no-underline"
      >
        CyrSoftLab
      </Link>
      <nav aria-label="Navigation principale" className="hidden lg:block">
        <ul className="flex gap-8">
          {NAV.map((item) => (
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
        <Button href="/#reserver" size="sm" arrow className="max-sm:hidden">
          Réserver un échange
        </Button>
      </div>
    </header>
  );
}
