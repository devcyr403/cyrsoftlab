import "@/components/home/home.css";
import { Conclusion } from "@/components/home/Conclusion";
import { Etabli } from "@/components/home/Etabli";
import { Hero } from "@/components/home/Hero";
import { IaChapter } from "@/components/home/IaChapter";
import { Methode } from "@/components/home/Methode";
import { MobileBar } from "@/components/home/MobileBar";
import { Motion } from "@/components/home/Motion";
import { Prototypes } from "@/components/home/Prototypes";
import { Solutions } from "@/components/home/Solutions";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { PlanProvider } from "@/lib/plan";
import { organizationLd } from "@/lib/structured";

/** Accueil : sept chapitres, de l'ouverture à la conclusion (docs/lot-2-site-vitrine.md). */
export default function HomePage() {
  return (
    <PlanProvider>
      <JsonLd data={organizationLd()} />
      <div className="relative">
        <div className="absolute inset-x-0 top-0 z-20">
          <SiteHeader />
        </div>
        <main id="contenu">
          <Hero />
          <Etabli />
          <Solutions />
          <Methode />
          <IaChapter />
          <Prototypes />
          <Conclusion />
        </main>
        <SiteFooter />
        <MobileBar />
        <Motion />
      </div>
    </PlanProvider>
  );
}
