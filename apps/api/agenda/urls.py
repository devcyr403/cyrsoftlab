from django.urls import path

from . import views

app_name = "agenda"

urlpatterns = [
    path("google/connecter", views.connect, name="connecter"),
    path("google/retour", views.callback, name="retour"),
]
