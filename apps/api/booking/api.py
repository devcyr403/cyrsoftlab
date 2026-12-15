"""API de réservation, montée sur /api/reservation/ (session du visiteur ou lien signé)."""

from datetime import date, datetime, timedelta
from uuid import UUID

from django.http import HttpRequest, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Field, Router, Schema
from ninja.security import django_auth

from . import links, services, slots
from .models import Appointment, MeetingFormat

router = Router(tags=["Réservation"])

MAX_DAYS = 14


class FormatOut(Schema):
    code: str
    name: str
    description: str
    duration_minutes: int
    requires_confirmation: bool
    needs_phone: bool


class SlotOut(Schema):
    start: datetime
    end: datetime


class HoldIn(Schema):
    format: str
    start: datetime


class HoldOut(Schema):
    start: datetime
    end: datetime
    expires_at: datetime


class PlanIn(Schema):
    sector: str = Field(max_length=40)
    tools: list[str] = Field(default_factory=list, max_length=10)


class BookIn(Schema):
    format: str
    start: datetime
    project: str = Field("", max_length=4000)
    phone: str = Field("", max_length=32)
    first_name: str = Field("", max_length=150)
    company: str = Field("", max_length=200)
    plan: PlanIn | None = None


class RescheduleIn(Schema):
    start: datetime


class CancelIn(Schema):
    reason: str = Field("", max_length=300)


class AppointmentOut(Schema):
    id: UUID
    format: FormatOut
    start: datetime
    end: datetime
    status: str
    status_label: str
    project: str
    phone: str
    meet_url: str
    can_change: bool
    change_limit_hours: int


class Error(Schema):
    detail: str


def _out(a: Appointment) -> AppointmentOut:
    from .models import BookingPolicy

    return AppointmentOut(
        id=a.public_id,
        format=FormatOut.from_orm(a.format),
        start=a.start,
        end=a.end,
        status=a.status,
        status_label=a.get_status_display(),
        project=a.project,
        phone=a.phone,
        meet_url=a.meet_url,
        can_change=services.can_change(a),
        change_limit_hours=BookingPolicy.current().change_limit_hours,
    )


def _format(code: str) -> MeetingFormat:
    return get_object_or_404(MeetingFormat, code=code, active=True)


TAKEN = "Ce créneau vient d’être pris. Choisissez-en un autre."
TOO_LATE = "Ce rendez-vous ne peut plus être modifié en ligne. Écrivez-nous."


@router.get("/formats", response=list[FormatOut], summary="Formats proposés")
def formats(request: HttpRequest):
    return MeetingFormat.objects.filter(active=True)


@router.get("/creneaux", response=list[SlotOut], summary="Créneaux libres")
def free_slots(request: HttpRequest, format: str, du: date | None = None, jours: int = 7):
    fmt = _format(format)
    first = du or timezone.localdate()
    days = max(1, min(jours, MAX_DAYS))
    visitor_id = request.user.pk if request.user.is_authenticated else None
    return [
        SlotOut(start=s.start, end=s.end) for s in slots.free_slots(fmt, first, days, visitor_id=visitor_id)
    ]


@router.post("/blocages", auth=django_auth, response={201: HoldOut, 409: Error}, summary="Bloque un créneau")
def hold(request: HttpRequest, data: HoldIn):
    try:
        h = services.hold_slot(request.user, _format(data.format), data.start)
    except services.SlotUnavailable:
        return 409, {"detail": TAKEN}
    return 201, HoldOut(start=h.start, end=h.end, expires_at=h.expires_at)


@router.post("/rendez-vous", auth=django_auth, response={201: AppointmentOut, 400: Error, 409: Error})
def book(request: HttpRequest, data: BookIn):
    fmt = _format(data.format)
    if fmt.needs_phone and not data.phone.strip():
        return 400, {"detail": "Un numéro de téléphone est nécessaire pour ce format."}
    user = request.user
    changed = []
    if data.first_name and not user.first_name:
        user.first_name, changed = data.first_name.strip(), [*changed, "first_name"]
    if data.company and not user.company:
        user.company, changed = data.company.strip(), [*changed, "company"]
    if changed:
        user.save(update_fields=changed)
    try:
        a = services.book(
            user,
            fmt,
            data.start,
            project=data.project.strip(),
            phone=data.phone.strip(),
            plan=data.plan.dict() if data.plan else None,
        )
    except services.SlotUnavailable:
        return 409, {"detail": TAKEN}
    return 201, _out(a)


@router.get("/rendez-vous", auth=django_auth, response=list[AppointmentOut], summary="Mes rendez-vous")
def my_appointments(request: HttpRequest):
    since = timezone.now() - timedelta(days=90)
    qs = Appointment.objects.filter(visitor=request.user, start__gte=since).select_related("format")
    return [_out(a) for a in qs.order_by("start")]


def _mine(request: HttpRequest, id: UUID) -> Appointment:
    return get_object_or_404(Appointment.objects.select_related("format"), public_id=id, visitor=request.user)


@router.get("/rendez-vous/{id}/ics", auth=django_auth, summary="Invitation à ajouter à son agenda")
def my_ics(request: HttpRequest, id: UUID):
    return _ics_response(_mine(request, id))


@router.post(
    "/rendez-vous/{id}/reporter", auth=django_auth, response={200: AppointmentOut, 403: Error, 409: Error}
)
def reschedule(request: HttpRequest, id: UUID, data: RescheduleIn):
    return _reschedule(_mine(request, id), data.start)


@router.post("/rendez-vous/{id}/annuler", auth=django_auth, response={200: AppointmentOut, 403: Error})
def cancel(request: HttpRequest, id: UUID, data: CancelIn):
    return _cancel(_mine(request, id), data.reason)


# Liens signés des e-mails : pas de session nécessaire, le jeton suffit.
def _by_token(token: str) -> Appointment:
    a = links.read_token(token)
    if a is None:
        from ninja.errors import HttpError

        raise HttpError(404, "Lien invalide.")
    return a


@router.get("/lien/{token}", response=AppointmentOut, summary="Rendez-vous d'un lien d'e-mail")
def by_token(request: HttpRequest, token: str):
    return _out(_by_token(token))


@router.get("/lien/{token}/creneaux", response=list[SlotOut], summary="Créneaux pour reporter")
def token_slots(request: HttpRequest, token: str, du: date | None = None, jours: int = 7):
    a = _by_token(token)
    first = du or timezone.localdate()
    days = max(1, min(jours, MAX_DAYS))
    found = slots.free_slots(a.format, first, days, visitor_id=a.visitor_id, exclude_appointment_id=a.pk)
    return [SlotOut(start=s.start, end=s.end) for s in found]


@router.get("/lien/{token}/ics", summary="Invitation à ajouter à son agenda")
def token_ics(request: HttpRequest, token: str):
    return _ics_response(_by_token(token))


@router.post("/lien/{token}/reporter", response={200: AppointmentOut, 403: Error, 409: Error})
def token_reschedule(request: HttpRequest, token: str, data: RescheduleIn):
    return _reschedule(_by_token(token), data.start)


@router.post("/lien/{token}/annuler", response={200: AppointmentOut, 403: Error})
def token_cancel(request: HttpRequest, token: str, data: CancelIn):
    return _cancel(_by_token(token), data.reason)


def _reschedule(a: Appointment, start: datetime):
    try:
        return 200, _out(services.reschedule(a, start))
    except services.ChangeNotAllowed:
        return 403, {"detail": TOO_LATE}
    except services.SlotUnavailable:
        return 409, {"detail": TAKEN}


def _cancel(a: Appointment, reason: str):
    try:
        return 200, _out(services.cancel(a, reason=reason))
    except services.ChangeNotAllowed:
        return 403, {"detail": TOO_LATE}


def _ics_response(a: Appointment) -> HttpResponse:
    from notifications.emails import ics

    response = HttpResponse(ics(a, cancel=not a.is_active), content_type="text/calendar; charset=utf-8")
    response["Content-Disposition"] = 'attachment; filename="rendez-vous-cyrsoftlab.ics"'
    return response
