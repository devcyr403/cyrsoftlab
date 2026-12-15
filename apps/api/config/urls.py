from django.contrib import admin
from django.urls import include, path

from core.api import api

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
    # Écrans allauth (connexion par code, 2FA) ; habillés dans un lot suivant.
    path("comptes/", include("allauth.urls")),
]
