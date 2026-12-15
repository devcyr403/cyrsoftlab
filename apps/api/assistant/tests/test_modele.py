from decimal import Decimal

import anthropic
import httpx2
import pytest

from assistant import budget, service
from assistant.models import Conversation, Usage
from leads.models import Lead

from .conftest import outil, reponse, texte

pytestmark = pytest.mark.django_db


def _ouvrir():
    conversation, messages = service.open_conversation("/solutions/restauration")
    return conversation, messages


def test_ouverture_en_mode_ia(modele):
    conversation, messages = _ouvrir()
    assert conversation.mode == Conversation.Mode.IA
    assert messages[0].text.startswith("Je suis un assistant automatique")
    choix = messages[1].cards[0]["items"]
    # En mode IA, toucher un choix envoie son libellé comme un message.
    assert all(item["value"] == item["label"] for item in choix)


def test_un_tour_simple_et_le_cout(modele):
    conversation, _ = _ouvrir()
    modele.reponses = [reponse(texte("Bonjour, je peux vous aider."))]
    out = service.post(conversation, text="Bonjour")
    assert out[0].text == "Bonjour, je peux vous aider."

    appel = modele.appels[0]
    assert appel["model"] == "claude-opus-5-5"
    assert appel["fallbacks"] == "default" and appel["betas"] == ["server-side-fallback-2026-07-01"]
    assert appel["output_config"] == {"effort": "low"}
    assert appel["cache_control"] == {"type": "ephemeral"}
    assert "CyrSoftLab" in appel["system"][0]["text"]
    assert appel["tools"][0]["name"] == "presenter_solution"

    conversation.refresh_from_db()
    assert conversation.cost == Decimal("0.00800")  # 1000 × 4 $ + 200 × 20 $ par million
    assert Usage.objects.get().purpose == "reponse"
    assert [m["role"] for m in conversation.api_messages] == ["user", "assistant"]


def test_boucle_d_outils_et_cartes(modele):
    conversation, _ = _ouvrir()
    modele.reponses = [
        reponse(
            texte("Voici une piste."),
            outil("presenter_solution", {"solution": "restauration", "complement": ""}),
            stop="tool_use",
        ),
        reponse(texte("On en parle ?")),
    ]
    out = service.post(conversation, text="J'ai un restaurant")
    assert out[0].text == "Voici une piste.\n\nOn en parle ?"
    assert out[0].cards[0]["type"] == "solution"
    second = modele.appels[1]["messages"]
    assert second[-1]["content"][0]["type"] == "tool_result"
    assert second[-1]["content"][0]["tool_use_id"] == "toolu_1"
    conversation.refresh_from_db()
    assert len(conversation.api_messages) == 4  # user, assistant (outil), user (résultat), assistant


def test_l_historique_est_rejoue_tel_quel(modele):
    conversation, _ = _ouvrir()
    modele.reponses = [reponse(texte("Premier.")), reponse(texte("Second."))]
    service.post(conversation, text="Un")
    service.post(conversation, text="Deux")
    premier, second = modele.appels
    assert second["messages"][: len(premier["messages"]) + 1][:-1] == premier["messages"]
    assert second["messages"][1]["content"] == [{"type": "text", "text": "Premier."}]


def test_refus_le_tour_ne_reste_pas_dans_l_historique(modele):
    conversation, _ = _ouvrir()
    modele.reponses = [reponse(stop="refusal")]
    out = service.post(conversation, text="Demande refusée")
    assert out[0].cards[0]["type"] == "equipe"
    conversation.refresh_from_db()
    assert conversation.api_messages == []
    assert conversation.mode == Conversation.Mode.IA


def test_trop_d_allers_retours_d_outils(modele):
    conversation, _ = _ouvrir()
    modele.reponses = [
        reponse(outil("proposer_reservation", {}, f"toolu_{i}"), stop="tool_use") for i in range(5)
    ]
    out = service.post(conversation, text="Boucle")
    assert out[0].cards[0]["type"] == "equipe"
    conversation.refresh_from_db()
    assert conversation.api_messages == []


def test_panne_du_modele_bascule_en_mode_guide(modele):
    conversation, _ = _ouvrir()
    requete = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    modele.reponses = [anthropic.APIConnectionError(request=requete)]
    out = service.post(conversation, text="Bonjour")
    assert "mode simplifié" in out[0].text
    assert out[0].cards[0]["type"] == "choix"
    conversation.refresh_from_db()
    assert conversation.mode == Conversation.Mode.GUIDE


def test_plafond_atteint_mode_guide_et_alerte_unique(modele, settings, django_capture_on_commit_callbacks):
    from django.contrib.auth import get_user_model
    from django.core import mail

    from notifications.models import NotificationLog

    get_user_model().objects.create_user(email="equipe@exemple.tg", is_staff=True)
    settings.LLM_BUDGET_MENSUEL = "1"
    Usage.objects.create(model="claude-opus-5-5", purpose="reponse", cost=Decimal("1.5"))
    assert budget.over_budget()
    with django_capture_on_commit_callbacks(execute=True):
        premiere, _ = _ouvrir()
        _ouvrir()
    assert premiere.mode == Conversation.Mode.GUIDE
    assert modele.appels == []
    assert NotificationLog.objects.filter(event="plafond").count() == 1
    assert [m.to for m in mail.outbox] == [["equipe@exemple.tg"]]
    assert "plafond" in mail.outbox[0].subject


def test_un_prospect_exige_l_adresse_ecrite_par_le_visiteur(modele, django_capture_on_commit_callbacks):
    conversation, _ = _ouvrir()
    donnees = {"email": "ama@exemple.tg", "prenom": "Ama", "entreprise": "", "secteur": "restaurant",
               "besoin": "[DÉMO] Réservations"}  # fmt: skip
    modele.reponses = [
        reponse(outil("enregistrer_prospect", donnees), stop="tool_use"),
        reponse(texte("Pouvez-vous me donner votre e-mail ?")),
    ]
    service.post(conversation, text="Recontactez-moi")
    resultat = modele.appels[1]["messages"][-1]["content"][0]
    assert resultat["is_error"] is True
    assert not Lead.objects.exists()

    modele.reponses = [
        reponse(outil("enregistrer_prospect", donnees, "toolu_2"), stop="tool_use"),
        reponse(texte("C'est noté.")),
        reponse(texte("Résumé : restaurant, réservations.")),
    ]
    with django_capture_on_commit_callbacks(execute=True):
        service.post(conversation, text="ama@exemple.tg")
    lead = Lead.objects.get()
    assert lead.source == Lead.Source.ASSISTANT and lead.user.first_name == "Ama"
    conversation.refresh_from_db()
    assert conversation.lead == lead
    assert conversation.summary == "Résumé : restaurant, réservations."
    assert lead.notes.filter(text__startswith="Résumé de l'assistant").exists()


def test_cout_modele_inconnu_au_prix_d_opus():
    assert budget.cost("modele-inconnu", 1_000_000, 0) == Decimal("4")
