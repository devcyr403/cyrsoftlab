import type { Metadata } from "next";
import { PageIntro, PageShell } from "@/components/PageShell";
import { Espace } from "@/components/reservation/Espace";

export const metadata: Metadata = {
  title: "Mon espace",
  description: "Vos rendez-vous avec CyrSoftLab : modifier, annuler, ajouter à votre agenda.",
  robots: { index: false, follow: false },
};

export default function MonEspacePage() {
  return (
    <PageShell>
      <div className="cs-stage min-h-[70dvh]">
        <PageIntro kicker="Vos rendez-vous" title="Mon espace" />
        <div className="cs-chapter !pt-0">
          <Espace />
        </div>
      </div>
    </PageShell>
  );
}
