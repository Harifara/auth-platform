from django.contrib.auth import get_user_model

from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


class AccountTokenRefreshSerializer(TokenRefreshSerializer):
    """Vérifie le compte et actualise ses claims de sécurité avant le renouvellement."""

    def validate(self, attrs):
        try:
            refresh = RefreshToken(attrs["refresh"])
            user_id = refresh.payload.get(api_settings.USER_ID_CLAIM)
            if not user_id:
                raise InvalidToken("Identifiant utilisateur absent du token.")
            user = User.objects.get(**{api_settings.USER_ID_FIELD: user_id})
        except User.DoesNotExist as exc:
            raise AuthenticationFailed("Compte utilisateur introuvable.") from exc

        if not user.is_active:
            raise AuthenticationFailed("Ce compte est désactivé.")
        if user.account_status not in (
            User.AccountStatus.PENDING,
            User.AccountStatus.APPROVED,
        ):
            raise AuthenticationFailed("Ce compte n'est pas autorisé à renouveler ses tokens.")

        # Le statut courant est propagé aux nouveaux access/refresh tokens.
        refresh["account_status"] = user.account_status
        refresh["is_active"] = user.is_active
        refresh["is_superuser"] = user.is_superuser
        refresh["organization_id"] = str(user.organization_id) if user.organization_id else ""
        refresh["service_code"] = user.service_code or ""
        attrs["refresh"] = str(refresh)
        return super().validate(attrs)
