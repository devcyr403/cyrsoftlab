"""Formats de rendez-vous et règles de réservation de départ (validés par Dev le 15 décembre 2026)."""

from django.db import migrations

FORMATS = [
    ("visio", "Visioconférence", "Le lien de la réunion arrive avec la confirmation.", 30, False, False, 1),
    ("whatsapp", "Appel WhatsApp", "Nous vous appelons sur WhatsApp à l’heure choisie.", 30, False, True, 2),
    ("telephone", "Appel téléphonique", "Un appel classique, sur le numéro que vous avez donné.", 30, False, True, 3),
    (
        "rencontre",
        "Rencontre",
        "Selon nos disponibilités et le lieu : l’équipe vous confirme sous réserve.",
        60,
        True,
        True,
        4,
    ),
]


def creer(apps, schema_editor):
    MeetingFormat = apps.get_model("booking", "MeetingFormat")
    BookingPolicy = apps.get_model("booking", "BookingPolicy")
    for code, name, description, minutes, confirmation, phone, order in FORMATS:
        MeetingFormat.objects.get_or_create(
            code=code,
            defaults={
                "name": name,
                "description": description,
                "duration_minutes": minutes,
                "requires_confirmation": confirmation,
                "needs_phone": phone,
                "order": order,
            },
        )
    BookingPolicy.objects.get_or_create(pk=1)


class Migration(migrations.Migration):
    dependencies = [("booking", "0001_initial")]

    operations = [migrations.RunPython(creer, migrations.RunPython.noop)]
