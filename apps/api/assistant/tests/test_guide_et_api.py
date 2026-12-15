from datetime import timedelta

import pytest
from django.utils import timezone

from analytics.models import Event
from assistant import tasks
from assistant.models import Conversation, Message

pytestmark = pytest.mark.django_db
BASE = "/api/assistant"


def _ouvrir(client, **extra):
    r = client.post(
        f"{BASE}/conversations", {"path": "/?utm=x#haut"}, content_type="application/json", **extra
    )
    assert r.status_code == 201
    return r.json()


def _choisir(client, token, choice):
    r = client.post(
        f"{BASE}/conversations/{token}/messages", {"choice": choice}, content_type="application/json"
    )
    assert r.status_code == 200, r.content
    return r.json()


def test_statut_hors_ligne_sans_cle(client):
    assert client.get(f"{BASE}/statut").json() == {"online": False}


def test_parcours_guide_complet(client, django_capture_on_commit_callbacks, mailoutbox, django_user_model):
    django_user_model.objects.create_user(email="equipe@exemple.tg", is_staff=True)
    data = _ouvrir(client)
    assert data["mode"] == "guide" and data["online"] is False
    assert data["messages"][0]["text"].startswith("Je suis un assistant automatique")
    valeurs = [i["value"] for i in data["messages"][1]["cards"][0]["items"]]
    assert "secteur:restaurant" in valeurs
    token = data["token"]
    assert Event.objects.get(name=Event.Name.ASSISTANT).path == "/"

    r = _choisir(client, token, "secteur:restaurant")
    assert "WhatsApp" in r["messages"][0]["text"]
    r = _choisir(client, token, "whatsapp:beaucoup")
    assert r["messages"][0]["cards"][0]["type"] == "solution"
    assert r["messages"][1]["cards"][0]["items"][0]["href"] == "/reserver"

    with django_capture_on_commit_callbacks(execute=True):
        r = _choisir(client, token, "equipe")
    assert r["messages"][0]["cards"][0]["type"] == "equipe"

    conversation = Conversation.objects.get(token=token)
    assert conversation.handoff and conversation.sector == "restaurant"
    assert "Métier : restaurant" in conversation.summary
    # Le fil garde le libellé lisible du choix, pas sa valeur technique.
    assert conversation.messages.filter(role=Message.Role.VISITEUR, text="Oui, beaucoup").exists()
    assert len(mailoutbox) == 1 and mailoutbox[0].to == ["equipe@exemple.tg"]
    assert "Métier : restaurant" in mailoutbox[0].body

    # Reprise après rechargement de la page.
    repris = client.get(f"{BASE}/conversations/{token}").json()
    assert len(repris["messages"]) == len(conversation.messages.all())


def test_jeton_inconnu(client):
    assert client.get(f"{BASE}/conversations/inconnu").status_code == 404


def test_message_trop_long_ou_vide(client):
    token = _ouvrir(client)["token"]
    url = f"{BASE}/conversations/{token}/messages"
    assert client.post(url, {"text": "x" * 501}, content_type="application/json").status_code == 422
    assert client.post(url, {}, content_type="application/json").status_code == 422


def test_limite_de_messages_par_conversation(client):
    token = _ouvrir(client)["token"]
    Conversation.objects.filter(token=token).update(visitor_messages=30)
    r = client.post(
        f"{BASE}/conversations/{token}/messages", {"choice": "equipe"}, content_type="application/json"
    )
    assert r.status_code == 422


def test_limite_d_ouvertures_par_adresse(client):
    for _ in range(10):
        _ouvrir(client, REMOTE_ADDR="10.0.0.1")
    r = client.post(f"{BASE}/conversations", {}, content_type="application/json", REMOTE_ADDR="10.0.0.1")
    assert r.status_code == 429
    assert _ouvrir(client, REMOTE_ADDR="10.0.0.2")["token"]


def test_resumes_des_conversations_inactives(django_user_model):
    vieille = timezone.now() - timedelta(hours=1)
    a_resumer = Conversation.objects.create(
        mode="guide", visitor_messages=2, guide_state={"secteur": "boutique"}
    )
    courte = Conversation.objects.create(mode="guide", visitor_messages=1)
    Conversation.objects.filter(pk__in=[a_resumer.pk, courte.pk]).update(updated_at=vieille)
    recente = Conversation.objects.create(mode="guide", visitor_messages=3)

    assert tasks.summarize_idle() == 1
    a_resumer.refresh_from_db()
    assert a_resumer.summary.startswith("Métier : boutique")
    # Une seule fois par conversation.
    assert tasks.summarize_idle() == 0
    assert not Conversation.objects.get(pk=recente.pk).summary


def test_purge_apres_douze_mois():
    ancienne = Conversation.objects.create(mode="guide")
    Conversation.objects.filter(pk=ancienne.pk).update(created_at=timezone.now() - timedelta(days=366))
    Conversation.objects.create(mode="guide")
    assert tasks.purge_conversations() == 1
    assert Conversation.objects.count() == 1


def test_etape_assistant_dans_le_tunnel(client):
    from tableau.dashboard import funnel

    _ouvrir(client)
    etapes = {e["label"]: e["n"] for e in funnel(timezone.now() - timedelta(days=1))}
    assert etapes["Assistant ouvert"] == "1"
