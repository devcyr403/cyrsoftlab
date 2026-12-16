"""GET /api/site : réglages publics et textes modifiés, lus par le site (mis en cache côté Next.js)."""

from django.http import HttpRequest, JsonResponse
from ninja import Router

from . import reglages, textes

router = Router(tags=["site"])


@router.get("", auth=None)
def site(request: HttpRequest):
    data = {"parametres": reglages.public(), "textes": textes.surcharges()}
    response = JsonResponse(data, json_dumps_params={"ensure_ascii": False})
    response["Cache-Control"] = "no-store"
    return response
