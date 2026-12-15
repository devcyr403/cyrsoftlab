from unfold.forms import UserChangeForm as UnfoldUserChangeForm
from unfold.forms import UserCreationForm as UnfoldUserCreationForm

from .models import User


class UserCreationForm(UnfoldUserCreationForm):
    """Création d'un compte de l'équipe depuis l'admin : e-mail et mot de passe."""

    class Meta(UnfoldUserCreationForm.Meta):
        model = User
        fields = ("email",)


class UserChangeForm(UnfoldUserChangeForm):
    class Meta(UnfoldUserChangeForm.Meta):
        model = User
        fields = "__all__"
