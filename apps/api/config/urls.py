from allauth.account.decorators import secure_admin_login
from django.contrib import admin
from django.urls import include, path

from core.api import api

# La connexion à l'admin passe par allauth : mêmes limites de tentatives et étape 2FA
# pour les membres de l'équipe qui l'ont activée.
admin.autodiscover()
admin.site.login = secure_admin_login(admin.site.login)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
    # Écrans allauth (connexion par code, 2FA) ; habillés dans un lot suivant.
    path("comptes/", include("allauth.urls")),
]
