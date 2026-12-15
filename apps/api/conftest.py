import pytest


@pytest.fixture(autouse=True)
def _cache_vide():
    """Chaque test part d'un cache Redis vide (limites de tentatives comprises)."""
    from django.core.cache import cache

    cache.clear()
    yield
    cache.clear()
