from django.http import HttpRequest, HttpResponse
from django.views.decorators.cache import cache_control
from django.views.decorators.http import require_GET

from .tokens_css import tokens_css


@require_GET
@cache_control(max_age=3600, public=True)
def forge_css(request: HttpRequest) -> HttpResponse:
    return HttpResponse(tokens_css(), content_type="text/css; charset=utf-8")
