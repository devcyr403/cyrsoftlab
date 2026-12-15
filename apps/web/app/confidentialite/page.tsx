import type { Metadata } from "next";
import { Tag } from "@/components/ds";
import { LegalDoc } from "@/components/LegalDoc";
import { PageIntro, PageShell } from "@/components/PageShell";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Les données que le site CyrSoftLab enregistre, pourquoi, et comment exercer vos droits.",
  alternates: { canonical: "/confidentialite" },
};

export default function ConfidentialitePage() {
  return (
    <PageShell>
      <div className="cs-stage">
        <PageIntro kicker="Vos données" title="Politique de confidentialité">
          <Tag className="self-start">Projet à faire valider par un juriste</Tag>
        </PageIntro>
      </div>
      <LegalDoc>
        <h2>Ce que le site enregistre aujourd’hui</h2>
        <ul>
          <li>
            Votre choix de mode Jour ou Nuit et le plan préparé dans l’atelier. Ils restent dans votre navigateur
            (stockage local) et ne nous sont pas envoyés.
          </li>
          <li>
            Des statistiques de visite anonymes (pages vues, type d’appareil), mesurées par un outil hébergé sur nos
            propres serveurs, sans cookie publicitaire.
          </li>
        </ul>
        <h2>Ce qui viendra avec la réservation en ligne</h2>
        <p>
          Lorsque vous réserverez un échange, nous enregistrerons votre nom, votre adresse e-mail, votre numéro de
          téléphone si vous le donnez, et la description de votre projet. Ces informations servent uniquement à
          préparer et à suivre votre rendez-vous. Cette section sera complétée avant l’ouverture du service.
        </p>
        <h2>Vos droits</h2>
        <p>
          Vous pouvez demander l’accès à vos données, leur correction ou leur suppression
          {CONTACT.email ? (
            <>
              {" "}
              en écrivant à <a href={`mailto:${CONTACT.email}`} className="cs-focusable text-ember-text">{CONTACT.email}</a>
            </>
          ) : null}
          . Pour effacer les données gardées par votre navigateur, videz le stockage du site dans ses réglages.
        </p>
      </LegalDoc>
    </PageShell>
  );
}
