import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { BookingFlow } from "@/components/reservation/BookingFlow";
import { getSite } from "@/lib/site-data";

export async function generateMetadata(): Promise<Metadata> {
  const { contenus } = await getSite();
  return {
    title: contenus.seo.titre_reserver,
    description: contenus.seo.description_reserver,
    alternates: { canonical: "/reserver" },
  };
}

export default async function ReserverPage() {
  const { contenus } = await getSite();
  return (
    <PageShell>
      <BookingFlow sectors={contenus.metiers_etabli} />
    </PageShell>
  );
}
