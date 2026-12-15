import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { BookingFlow } from "@/components/reservation/BookingFlow";

export const metadata: Metadata = {
  title: "Réserver un échange",
  description:
    "Choisissez un créneau pour parler de votre projet : visioconférence, appel WhatsApp, appel téléphonique ou rencontre.",
  alternates: { canonical: "/reserver" },
};

export default function ReserverPage() {
  return (
    <PageShell>
      <BookingFlow />
    </PageShell>
  );
}
