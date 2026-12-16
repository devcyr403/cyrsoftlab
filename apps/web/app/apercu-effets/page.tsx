import type { Metadata } from "next";
import { ApercuEffets } from "@/components/effets/ApercuEffets";

// Page technique de l'admin : ni indexée, ni listée dans le plan du site.
export const metadata: Metadata = {
  title: "Aperçu des effets saisonniers",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ApercuEffets />;
}
