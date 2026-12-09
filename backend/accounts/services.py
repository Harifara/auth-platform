from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

VERIFY_SALT = "email-verify"


def tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    refresh["account_status"] = user.account_status
    refresh["is_active"] = user.is_active
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


def revoke_all_tokens(user):
    """Déconnecte l'utilisateur de tous ses appareils."""
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


def read_verification_token(token):
    data = signing.loads(token, salt=VERIFY_SALT, max_age=settings.EMAIL_VERIFY_MAX_AGE)
    return data["uid"]


def send_verification_email(user):
    token = signing.dumps({"uid": str(user.pk)}, salt=VERIFY_SALT)
    link = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    send_mail(
        "Confirmez votre adresse email",
        f"Bonjour,\n\nConfirmez votre adresse email en ouvrant ce lien :\n{link}\n",
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )


def send_password_reset_email(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
    send_mail(
        "Réinitialisation de votre mot de passe",
        f"Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien :\n{link}\n\n"
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )
