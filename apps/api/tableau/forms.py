"""Formulaires de l'équipe : nouveau rendez-vous et report, sur les créneaux libres."""

from datetime import timedelta
from zoneinfo import ZoneInfo

from django import forms
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from booking import slots
from booking.models import BookingPolicy, MeetingFormat

from .dashboard import JOURS_COURTS, MOIS_COURTS


def slot_choices(fmt: MeetingFormat, *, exclude_appointment_id: int | None = None, visitor_id=None):
    policy = BookingPolicy.current()
    tz = ZoneInfo(policy.timezone)
    today = timezone.localdate(timezone=tz)
    found = slots.free_slots(
        fmt,
        today,
        policy.horizon_days + 1,
        exclude_appointment_id=exclude_appointment_id,
        visitor_id=visitor_id,
    )
    choices = []
    for s in found:
        local = s.start.astimezone(tz)
        label = f"{JOURS_COURTS[local.weekday()]} {local.day} {MOIS_COURTS[local.month - 1]} · {local:%H:%M}"
        choices.append((s.start.isoformat(), label))
    return choices


class SlotField(forms.ChoiceField):
    def clean(self, value):
        value = super().clean(value)
        start = parse_datetime(value)
        if start is None:
            raise forms.ValidationError("Créneau invalide.")
        return start


class NewAppointmentForm(forms.Form):
    email = forms.EmailField(
        label="Adresse e-mail du prospect", help_text="Le compte est créé s'il n'existe pas."
    )
    first_name = forms.CharField(label="Prénom", max_length=150, required=False)
    last_name = forms.CharField(label="Nom", max_length=150, required=False)
    company = forms.CharField(label="Entreprise", max_length=200, required=False)
    phone = forms.CharField(label="Téléphone ou WhatsApp", max_length=32, required=False)
    project = forms.CharField(label="Projet", widget=forms.Textarea(attrs={"rows": 4}), required=False)
    start = SlotField(
        label="Créneau", help_text="Heures de l'équipe. Seuls les créneaux libres sont proposés."
    )

    def __init__(self, *args, fmt: MeetingFormat, **kwargs):
        super().__init__(*args, **kwargs)
        self.fmt = fmt
        self.fields["start"].choices = slot_choices(fmt)
        if fmt.needs_phone:
            self.fields["phone"].required = True
            self.fields["phone"].help_text = "Numéro sur lequel l'équipe appelle."


class RescheduleForm(forms.Form):
    start = SlotField(
        label="Nouveau créneau", help_text="Heures de l'équipe. Seuls les créneaux libres sont proposés."
    )

    def __init__(self, *args, appointment, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["start"].choices = slot_choices(
            appointment.format, exclude_appointment_id=appointment.pk, visitor_id=appointment.visitor_id
        )


def week_param(value: str | None, default):
    """Lundi demandé dans l'adresse (?semaine=AAAA-MM-JJ), sinon la semaine en cours."""
    from datetime import date

    try:
        d = date.fromisoformat(value or "")
    except ValueError:
        return default
    return d - timedelta(days=d.weekday())
