"""Coût des appels au modèle et plafond mensuel (LLM_BUDGET_MENSUEL, en dollars)."""

from decimal import Decimal

from django.conf import settings
from django.db.models import Sum
from django.utils import timezone

# Prix publics en dollars par million de jetons (entrée, sortie, lecture du cache, écriture du cache 5 min).
# Relevés le 3 novembre 2026 ; à vérifier sur la page des tarifs d'Anthropic avant de fixer un plafond.
PRIX = {
    "claude-opus-5-5": (Decimal("4"), Decimal("20"), Decimal("0.20"), Decimal("5")),
    "claude-sonnet-5-5": (Decimal("2"), Decimal("10"), Decimal("0.10"), Decimal("2.50")),
    "claude-haiku-5-5": (Decimal("0.10"), Decimal("0.50"), Decimal("0.01"), Decimal("0.125")),
}
MILLION = Decimal(1_000_000)


def cost(
    model: str, input_tokens: int, output_tokens: int, cache_read: int = 0, cache_write: int = 0
) -> Decimal:
    # Modèle inconnu : prix d'Opus, le plus cher de la liste, pour ne jamais sous-estimer.
    p_in, p_out, p_read, p_write = PRIX.get(model, PRIX["claude-opus-5-5"])
    total = input_tokens * p_in + output_tokens * p_out + cache_read * p_read + cache_write * p_write
    return (total / MILLION).quantize(Decimal("0.00001"))


def month_spend(now=None) -> Decimal:
    from .models import Usage

    now = now or timezone.now()
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return Usage.objects.filter(created_at__gte=start).aggregate(s=Sum("cost"))["s"] or Decimal("0")


def limit() -> Decimal | None:
    raw = (settings.LLM_BUDGET_MENSUEL or "").strip().replace(",", ".")
    try:
        return Decimal(raw) if raw else None
    except ArithmeticError:
        return None


def over_budget(now=None) -> bool:
    cap = limit()
    return cap is not None and month_spend(now) >= cap
