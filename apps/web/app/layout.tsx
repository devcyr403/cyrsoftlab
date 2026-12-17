import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { Launcher } from "@/components/assistant/Launcher";
import { EffetsSaisonniers } from "@/components/effets/EffetsSaisonniers";
import { Suivi } from "@/components/suivi/Suivi";
import { Track } from "@/components/stats/Track";
import { SITE } from "@/lib/site";
import { getSite } from "@/lib/site-data";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Polices auto-hébergées au build ; branchées sur les crochets --cs-font-* des tokens.
const display = Bricolage_Grotesque({
  variable: "--cs-font-display",
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
  display: "swap",
});
const sans = Geist({ variable: "--cs-font-sans", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--cs-font-mono", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { parametres: p, contenus } = await getSite();
  const { identite, referencement: r } = p;
  const verification: Metadata["verification"] = {
    ...(r.google_verification ? { google: r.google_verification } : {}),
    ...(r.bing_verification ? { other: { "msvalidate.01": r.bing_verification } } : {}),
  };
  return {
    metadataBase: new URL(SITE.url),
    title: { default: contenus.seo.titre_accueil, template: `%s · ${identite.nom}` },
    description: contenus.seo.description,
    applicationName: identite.nom,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: identite.nom,
      url: "/",
      ...(identite.image_partage ? { images: [{ url: identite.image_partage, width: 1200, height: 630 }] } : {}),
    },
    ...(identite.image_partage ? { twitter: { card: "summary_large_image", images: [identite.image_partage] } } : {}),
    ...(identite.favicon ? { icons: { icon: identite.favicon, apple: identite.favicon } } : {}),
    robots: r.indexation ? { index: true, follow: true } : { index: false, follow: false },
    verification,
  };
}

export const viewport: Viewport = {
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Nuit par défaut ; le script du <head> corrige data-theme avant le premier affichage.
    <html
      lang="fr"
      data-theme="nuit"
      suppressHydrationWarning
      className={`${display.variable} ${sans.variable} ${mono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <a href="#contenu" className="cs-skip">
          Aller au contenu
        </a>
        {/* Avant les pages : le module est initialisé avant les premiers événements (une file d'attente couvre le reste). */}
        <Suspense fallback={null}>
          <Suivi />
        </Suspense>
        {children}
        <Track name="visite" once />
        <Launcher />
        <Suspense fallback={null}>
          <EffetsSaisonniers />
        </Suspense>
      </body>
    </html>
  );
}
