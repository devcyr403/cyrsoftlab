from allauth.account.decorators import secure_admin_login
from django.contrib import admin
from django.urls import include, path

from core.api import api
from tableau.views import forge_css

# La connexion à l'admin passe par allauth : mêmes limites de tentatives et étape 2FA
# pour les membres de l'équipe qui l'ont activée.
admin.autodiscover()
admin.site.login = secure_admin_login(admin.site.login)

urlpatterns = [
    # Variables CSS des tokens (Jour et Nuit) pour l'admin ; avant l'admin pour ne pas être capturé.
    path("admin/forge.css", forge_css, name="forge_css"),
    path("admin/", admin.site.urls),
    # Mode API d'allauth pour le site : /api/comptes/browser/v1/auth/code/request, etc.
    path("api/comptes/", include("allauth.headless.urls")),
    path("api/", api.urls),
    path("agenda/", include("agenda.urls")),
    # Écrans allauth (connexion par code, 2FA) ; habillés dans un lot suivant.
    path("comptes/", include("allauth.urls")),
]
