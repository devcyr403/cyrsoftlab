from allauth.account.forms import LoginForm as AllauthLoginForm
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


class LoginForm(AllauthLoginForm):
    """
    Connexion allauth. L'inscription des visiteurs se fait sans mot de passe (connexion par code),
    mais l'équipe se connecte avec mot de passe puis 2FA : le champ est donc conservé ici.
    """

    def _setup_password_field(self) -> None:
        return None
