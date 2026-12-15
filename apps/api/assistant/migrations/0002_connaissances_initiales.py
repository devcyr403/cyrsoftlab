"""Fiches de départ, reprises des textes du site (lot 2) et des formats de rendez-vous (lot 3)."""

from django.db import migrations

FICHES = [
    (
        "CyrSoftLab",
        "CyrSoftLab construit l'outil numérique des entreprises, de l'idée au lancement : applications, "
        "boutiques en ligne, paiements, WhatsApp et IA. Solutions numériques sur mesure.",
    ),
    (
        "Solutions par métier",
        "Restauration, « Commande et paiement » : vos clients commandent depuis leur téléphone et paient par "
        "mobile money, sans appeler. Outils possibles : commande et paiement, réponses WhatsApp, réservation "
        "de tables.\n"
        "Événementiel, « Billets en un scan » : vendez vos places en ligne et contrôlez les entrées au QR code, "
        "même hors connexion.\n"
        "Commerce, « Boutique ouverte la nuit » : votre catalogue en ligne, vos commandes WhatsApp et vos "
        "paiements au même endroit.\n"
        "Services, « Rendez-vous sans appels » : vos clients choisissent un créneau en ligne et reçoivent un "
        "rappel automatique la veille (prise de rendez-vous en ligne, rappels automatiques, agenda de l'équipe).",
    ),
    (
        "Besoins fréquents",
        "Personne ne vous trouve en ligne : un site vitrine rapide, clair et bien référencé.\n"
        "Une idée d'application qui tourne en rond : une application web ou mobile sur mesure, étape par étape.\n"
        "Des clients qui écrivent surtout sur WhatsApp : commandes, réponses et suivi arrivent dans WhatsApp et "
        "dans votre tableau de bord.\n"
        "Des paiements qui font perdre du temps : paiement mobile et carte intégrés, chaque transaction visible "
        "au même endroit.\n"
        "Des visiteurs qui repartent sans acheter : un parcours de vente qui guide jusqu'à l'achat ou au "
        "rendez-vous.\n"
        "Il manque des visuels et des contenus : visuels, vidéos courtes et textes pour les réseaux et le site.\n"
        "Les mêmes tâches reviennent chaque jour : relances, tri des demandes, réponses ; l'IA s'en charge, "
        "vous gardez la main.\n"
        "Montrer un produit autrement : une expérience 3D ou interactive que les clients manipulent.",
    ),
    (
        "Méthode",
        "1. Idée : un échange pour comprendre l'activité, les clients et ce qui fait perdre du temps ; vous "
        "recevez un résumé du besoin et nos premières pistes.\n"
        "2. Plan : le besoin devient fonctionnalités, priorités et calendrier ; vous recevez un plan clair et un "
        "devis détaillé.\n"
        "3. Maquette : vous voyez et testez l'outil avant qu'une ligne de code soit écrite.\n"
        "4. Construction : développement par étapes, chaque avancée vous est montrée.\n"
        "5. Mise en service : mise en ligne, paiements activés, votre équipe prend la main.\n"
        "6. Suivi : surveillance, corrections et évolutions.",
    ),
    (
        "Premier échange",
        "Le premier échange se réserve sur la page /reserver. Formats : visioconférence (30 min, lien envoyé "
        "avec la confirmation), appel WhatsApp (30 min), appel téléphonique (30 min), rencontre (60 min, "
        "confirmée par l'équipe selon ses disponibilités et le lieu). Le visiteur reçoit une confirmation par "
        "e-mail et peut modifier ou annuler son rendez-vous.",
    ),
    (
        "Prix et délais",
        "Les prix et les délais dépendent du projet. Ils sont donnés dans le devis, après le premier échange. "
        "L'assistant n'annonce aucun montant ni aucune durée de réalisation.",
    ),
]


def creer(apps, schema_editor):
    Knowledge = apps.get_model("assistant", "Knowledge")
    if Knowledge.objects.exists():
        return
    for i, (title, body) in enumerate(FICHES):
        Knowledge.objects.create(title=title, body=body, order=(i + 1) * 10)


class Migration(migrations.Migration):
    dependencies = [("assistant", "0001_initial")]
    operations = [migrations.RunPython(creer, migrations.RunPython.noop)]
