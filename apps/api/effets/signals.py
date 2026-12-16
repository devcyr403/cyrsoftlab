from django.core.cache import cache
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .models import SeasonalEffect

CACHE_KEY = "effets:publics"


@receiver([post_save, post_delete], sender=SeasonalEffect)
def invalider_le_cache(sender, **kwargs):
    """Une modification dans l'admin est visible tout de suite sur le site."""
    cache.delete(CACHE_KEY)
