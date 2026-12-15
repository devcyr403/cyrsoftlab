import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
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

export const metadata: Metadata = {
  title: "CyrSoftLab — Vous avez l'idée. Nous la forgeons.",
  description: "CyrSoftLab conçoit des applications, boutiques en ligne, paiements et automatisations pour les entreprises.",
};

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
      <body>{children}</body>
    </html>
  );
}
