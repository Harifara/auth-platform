from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import generics, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.settings import api_settings as jwt_settings
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from audit.models import AuditLog
from audit.services import record

from . import serializers as s
from .services import (
    read_verification_token,
    revoke_all_tokens,
    send_password_reset_email,
    send_verification_email,
    tokens_for_user,
)

User = get_user_model()
A = AuditLog.Action


class RegisterView(generics.CreateAPIView):
    serializer_class = s.RegisterSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "register"

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        record(request, A.REGISTER, user=user)
        send_verification_email(user)
        data = {"user": s.UserSerializer(user).data, **tokens_for_user(user)}
        return Response(data, status=status.HTTP_201_CREATED)


class LoginView(TokenObtainPairView):
    serializer_class = s.LoginSerializer
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        email = str(request.data.get("email", "")).strip().lower()
        try:
            serializer.is_valid(raise_exception=True)
        except AuthenticationFailed:
            known = User.objects.filter(email__iexact=email).first()
            record(request, A.LOGIN_FAILED, user=known, email=email, success=False, reason="bad_credentials")
            raise
        except TokenError as e:
            raise InvalidToken(e.args[0])
        record(request, A.LOGIN_SUCCESS, user=serializer.user)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """Le refresh token fait foi : pas besoin d'un access token valide."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = s.LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            refresh = RefreshToken(serializer.validated_data["refresh"])
            user = User.objects.filter(pk=refresh[jwt_settings.USER_ID_CLAIM]).first()
            refresh.blacklist()
            record(request, A.LOGOUT, user=user)
        except TokenError:
            pass
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = s.UserSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user

    def perform_update(self, serializer):
        serializer.save()
        # On journalise les champs modifiés, jamais leurs valeurs.
        record(self.request, A.PROFILE_UPDATE, fields=sorted(serializer.validated_data.keys()))


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = s.ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        revoke_all_tokens(user)
        record(request, A.PASSWORD_CHANGE, user=user)
        return Response(tokens_for_user(user))


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = s.PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        record(request, A.PASSWORD_RESET_REQUEST, user=user, email=email.lower(), account_found=bool(user))
        if user:
            send_password_reset_email(user)
        # Réponse identique que le compte existe ou non (anti-énumération).
        return Response({"detail": "Si ce compte existe, un email a été envoyé."})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = s.PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(d["uid"])))
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            user = None
        if user is None or not default_token_generator.check_token(user, d["token"]):
            record(request, A.PASSWORD_RESET_CONFIRM, user=user, success=False, reason="invalid_link")
            return Response({"detail": "Lien invalide ou expiré."}, status=400)
        user.set_password(d["new_password"])
        user.save(update_fields=["password"])
        revoke_all_tokens(user)
        record(request, A.PASSWORD_RESET_CONFIRM, user=user)
        return Response({"detail": "Mot de passe mis à jour."})


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "email"

    def post(self, request):
        serializer = s.VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            uid = read_verification_token(serializer.validated_data["token"])
        except signing.BadSignature:
            return Response({"detail": "Lien invalide ou expiré."}, status=400)
        user = User.objects.filter(pk=uid).first()
        if user:
            user.is_email_verified = True
            user.save(update_fields=["is_email_verified"])
            record(request, A.EMAIL_VERIFIED, user=user)
        return Response({"detail": "Email confirmé."})


class ResendVerificationView(APIView):
    throttle_scope = "email"

    def post(self, request):
        if not request.user.is_email_verified:
            send_verification_email(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
