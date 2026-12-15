from allauth.account.adapter import DefaultAccountAdapter


class AccountAdapter(DefaultAccountAdapter):
    """Ajoute les couleurs du site aux e-mails d'allauth (gabarits dans templates/account/email/)."""

    def send_mail(self, template_prefix, email, context):
        from notifications.emails import colors

        context = {**context, "c": colors()}
        return super().send_mail(template_prefix, email, context)
