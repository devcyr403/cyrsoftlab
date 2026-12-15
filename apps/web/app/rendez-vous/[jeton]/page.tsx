import type { Metadata } from "next";
import { Suspense } from "react";
import { PageIntro, PageShell } from "@/components/PageShell";
import { TokenAppointment } from "@/components/reservation/TokenAppointment";

export const metadata: Metadata = {
  title: "Votre rendez-vous",
  robots: { index: false, follow: false },
  // Le jeton du lien ne doit pas partir vers d'autres sites.
  referrer: "no-referrer",
};

async function Content({ params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  return <TokenAppointment token={decodeURIComponent(jeton)} />;
}

export default function RendezVousPage({ params }: { params: Promise<{ jeton: string }> }) {
  return (
    <PageShell>
      <div className="cs-stage min-h-[70dvh]">
        <PageIntro kicker="Lien reçu par e-mail" title="Votre rendez-vous" />
        <div className="cs-chapter !pt-0">
          <Suspense
            fallback={
              <p className="body m-0 text-ink-muted" role="status">
                Chargement…
              </p>
            }
          >
            <Content params={params} />
          </Suspense>
        </div>
      </div>
    </PageShell>
  );
}
