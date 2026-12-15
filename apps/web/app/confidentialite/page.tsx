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
        <h2>Dans votre navigateur</h2>
        <ul>
          <li>
            Votre choix de mode Jour ou Nuit et le plan préparé dans l’atelier restent dans votre navigateur (stockage
            local). Ils ne nous sont pas envoyés tant que vous ne réservez pas.
          </li>
          <li>
            Une conversation avec l’assistant est rattachée à un identifiant gardé dans l’onglet : il disparaît à sa
            fermeture.
          </li>
          <li>
            Quand vous êtes connecté, un cookie de session et un cookie de protection des formulaires sont posés. Le
            site n’utilise aucun cookie publicitaire ni de mesure d’audience.
          </li>
        </ul>

        <h2>Ce que nous enregistrons</h2>
        <ul>
          <li>
            <strong>Votre compte</strong> : adresse e-mail, et si vous les donnez, prénom, nom, entreprise et
            téléphone.
          </li>
          <li>
            <strong>Vos rendez-vous et vos demandes</strong> : format, date, description du projet, plan de l’atelier,
            et le suivi de l’équipe (statut, notes internes).
          </li>
          <li>
            <strong>Vos conversations avec l’assistant</strong> : les messages échangés et le résumé transmis à
            l’équipe. N’y écrivez pas d’informations sensibles (santé, coordonnées bancaires, mots de passe).
          </li>
          <li>
            <strong>Des statistiques de visite</strong> : pages vues et étapes du parcours (atelier utilisé,
            réservation commencée), sans cookie, sans identifiant et sans adresse IP enregistrée.
          </li>
        </ul>
        <p>
          Ces données servent à préparer et suivre vos rendez-vous, à vous répondre et à améliorer le site. Elles ne
          sont ni vendues ni utilisées pour de la publicité.
        </p>

        <h2>Prestataires</h2>
        <ul>
          <li>Hostinger : hébergement du site, de la base de données et de la messagerie qui envoie nos e-mails.</li>
          <li>
            Google : l’agenda de l’équipe et les liens de visioconférence Meet. L’invitation contient votre nom, votre
            adresse e-mail et le format du rendez-vous.
          </li>
          <li>
            Anthropic : le modèle de langage qui rédige les réponses de l’assistant et le résumé de la conversation.
            Les messages lui sont transmis pour produire la réponse ; nous ne lui confions pas vos données pour
            entraîner un modèle.
          </li>
          <li>Un service de stockage chiffré, situé hors de notre serveur, pour les sauvegardes.</li>
        </ul>
        <p>Google et Anthropic traitent ces données hors du Togo.</p>

        <h2>Durées de conservation</h2>
        <ul>
          <li>Compte créé sans que le code de connexion soit saisi : supprimé au bout de 24 heures.</li>
          <li>Conversations avec l’assistant : 12 mois.</li>
          <li>
            Demandes restées sans suite : 24 mois après la dernière modification, puis suppression de la demande et
            du compte s’il ne sert plus.
          </li>
          <li>Sauvegardes : 30 jours. Une donnée supprimée disparaît des sauvegardes dans ce délai.</li>
        </ul>

        <h2>Vos droits</h2>
        <p>
          Depuis <a href="/mon-espace" className="cs-focusable text-ember-text underline">votre espace</a>, vous pouvez
          télécharger vos données et demander la suppression de votre compte. L’équipe traite la demande et vous la
          confirme par e-mail.
          {CONTACT.email ? (
            <>
              {" "}
              Pour corriger une information ou poser une question, écrivez à{" "}
              <a href={`mailto:${CONTACT.email}`} className="cs-focusable text-ember-text underline">
                {CONTACT.email}
              </a>
              .
            </>
          ) : null}{" "}
          Pour effacer ce que garde votre navigateur, videz les données du site dans ses réglages.
        </p>
      </LegalDoc>
    </PageShell>
  );
}
