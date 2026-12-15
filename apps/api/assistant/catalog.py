"""
Solutions présentées par l'assistant : mêmes titres et textes que le site (apps/web/lib/content/solutions.ts).
À garder alignés si le site change.
"""

SOLUTIONS = {
    "restauration": {
        "sector": "Restauration",
        "title": "Commande et paiement",
        "benefit": "Vos clients commandent depuis leur téléphone et paient par mobile money, sans appeler.",
    },
    "evenementiel": {
        "sector": "Événementiel",
        "title": "Billets en un scan",
        "benefit": "Vendez vos places en ligne et contrôlez les entrées au QR code, même hors connexion.",
    },
    "commerce": {
        "sector": "Commerce",
        "title": "Boutique ouverte la nuit",
        "benefit": "Votre catalogue en ligne, vos commandes WhatsApp et vos paiements au même endroit.",
    },
    "services": {
        "sector": "Services",
        "title": "Rendez-vous sans appels",
        "benefit": (
            "Vos clients choisissent un créneau en ligne et reçoivent un rappel automatique la veille."
        ),
    },
}

# Métier choisi dans l'assistant -> solution et identifiant de l'établi (Plan.sector).
SECTEURS = {
    "restaurant": ("Restaurant", "restauration"),
    "boutique": ("Boutique", "commerce"),
    "events": ("Événements", "evenementiel"),
    "autre": ("Autre", "services"),
}


def solution_card(slug: str, extra: str = "") -> dict:
    s = SOLUTIONS[slug]
    title = f"{s['title']} + {extra}" if extra else s["title"]
    return {"type": "solution", "title": title, "text": s["benefit"], "href": f"/solutions/{slug}"}
