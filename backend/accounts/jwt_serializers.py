
from django.contrib.auth import get_user_model

from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


class AccountTokenRefreshSerializer(TokenRefreshSerializer):
    """
    Vérifie le statut réel du compte avant le renouvellement JWT.
    Conserve ensuite la rotation et la blacklist natives de SimpleJWT.
    """

    def validate(self, attrs):
        try:
            refresh = RefreshToken(attrs["refresh"])

            user_id = refresh.payload.get(
                api_settings.USER_ID_CLAIM
            )

            if not user_id:
                raise InvalidToken("Identifiant utilisateur absent du token.")

            user = User.objects.get(
                **{api_settings.USER_ID_FIELD: user_id}
            )

        except User.DoesNotExist:
            raise AuthenticationFailed(
                "Compte utilisateur introuvable."
            )

        if not user.is_active:
            raise AuthenticationFailed(
                "Ce compte est désactivé."
            )

        if user.account_status not in (
            User.AccountStatus.PENDING,
            User.AccountStatus.APPROVED,
        ):
            raise AuthenticationFailed(
                "Ce compte n'est pas autorisé à renouveler ses tokens."
            )

        return super().validate(attrs)
