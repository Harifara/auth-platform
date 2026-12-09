
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from django.contrib.auth.models import Group, Permission
from django.db import transaction

from .permissions import IsSuperAdmin
from rest_framework import generics, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.parsers import FormParser, MultiPartParser

from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.settings import api_settings as jwt_settings
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from audit.models import AuditLog
from audit.services import record

from . import serializers as s
from .permissions import (
    CanAccessOwnAccount,
    IsApprovedAccount,
    IsApprovedAdmin,
    CanManageTargetUser,
)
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

        data = {
            "user": s.UserSerializer(user).data,
            **tokens_for_user(user),
        }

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

            record(
                request,
                A.LOGIN_FAILED,
                user=known,
                email=email,
                success=False,
                reason="bad_credentials",
            )
            raise

        except TokenError as e:
            raise InvalidToken(e.args[0])

        record(request, A.LOGIN_SUCCESS, user=serializer.user)

        return Response(
            serializer.validated_data,
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    """Le refresh token fait foi : pas besoin d'un access token valide."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = s.LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            refresh = RefreshToken(serializer.validated_data["refresh"])

            user = User.objects.filter(
                pk=refresh[jwt_settings.USER_ID_CLAIM]
            ).first()

            refresh.blacklist()

            record(request, A.LOGOUT, user=user)

        except TokenError:
            pass

        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = s.UserSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "PATCH", "HEAD", "OPTIONS"):
            return [CanAccessOwnAccount()]

        return [IsApprovedAccount()]

    def get_object(self):
        return self.request.user

    def partial_update(self, request, *args, **kwargs):
        if request.user.account_status == User.AccountStatus.PENDING:
            serializer = self.get_serializer(
                request.user,
                data=request.data,
                partial=True,
            )
            serializer.is_valid(raise_exception=True)

            protected_fields = {"role", "account_status"}

            if set(request.data.keys()).issubset(protected_fields):
                return Response(serializer.data)

            return Response(
                {
                    "detail": (
                        "Votre compte est en attente d'approbation. "
                        "Vous ne pouvez pas modifier votre profil."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        return super().partial_update(request, *args, **kwargs)

    def perform_update(self, serializer):
        serializer.save()

        record(
            self.request,
            A.PROFILE_UPDATE,
            fields=sorted(serializer.validated_data.keys()),
        )

from .avatar_storage import AvatarStorageError, upload_avatar, delete_avatar


class ProfileAvatarView(APIView):
    """Upload or remove the authenticated user's profile image."""

    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        image = request.FILES.get("avatar")
        if not image:
            return Response({"detail": "Sélectionnez une image."}, status=400)
        if image.size > 5 * 1024 * 1024:
            return Response({"detail": "La photo ne doit pas dépasser 5 Mo."}, status=400)

        allowed = {
            "image/jpeg": ("jpg", lambda data: data.startswith(b"\xff\xd8\xff")),
            "image/png": ("png", lambda data: data.startswith(b"\x89PNG\r\n\x1a\n")),
            "image/webp": ("webp", lambda data: data.startswith(b"RIFF") and data[8:12] == b"WEBP"),
        }
        spec = allowed.get(image.content_type)
        header = image.read(16)
        image.seek(0)
        if not spec or not spec[1](header):
            return Response({"detail": "Format non accepté. Utilisez JPG, PNG ou WEBP."}, status=400)

        import uuid
        filename = f"{uuid.uuid4().hex}.{spec[0]}"
        try:
            path, url = upload_avatar(
                request.user.pk, filename, image.content_type, image.read()
            )
            old_path = request.user.avatar_path
            request.user.avatar_path = path
            request.user.avatar_url = url
            request.user.save(update_fields=["avatar_path", "avatar_url", "updated_at"])
            if old_path and old_path != path:
                try:
                    delete_avatar(old_path)
                except AvatarStorageError:
                    pass
        except AvatarStorageError as exc:
            return Response({"detail": str(exc)}, status=503)

        return Response(s.UserSerializer(request.user).data)

    def delete(self, request):
        user = request.user
        if user.avatar_path:
            try:
                delete_avatar(user.avatar_path)
            except AvatarStorageError as exc:
                return Response({"detail": str(exc)}, status=503)
        user.avatar_path = ""
        user.avatar_url = ""
        user.save(update_fields=["avatar_path", "avatar_url", "updated_at"])
        return Response(s.UserSerializer(user).data)

class ChangePasswordView(APIView):
    permission_classes = [CanAccessOwnAccount]

    def post(self, request):
        serializer = s.ChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )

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

        user = User.objects.filter(
            email__iexact=email,
            is_active=True,
        ).first()

        record(
            request,
            A.PASSWORD_RESET_REQUEST,
            user=user,
            email=email.lower(),
            account_found=bool(user),
        )

        if user:
            send_password_reset_email(user)

        return Response({
            "detail": "Si ce compte existe, un email a Ã©tÃ© envoyÃ©."
        })


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = s.PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        d = serializer.validated_data

        try:
            user = User.objects.get(
                pk=force_str(urlsafe_base64_decode(d["uid"]))
            )

        except (
            User.DoesNotExist,
            ValueError,
            TypeError,
            OverflowError,
        ):
            user = None

        if user is None or not default_token_generator.check_token(
            user,
            d["token"],
        ):
            record(
                request,
                A.PASSWORD_RESET_CONFIRM,
                user=user,
                success=False,
                reason="invalid_link",
            )

            return Response(
                {"detail": "Lien invalide ou expirÃ©."},
                status=400,
            )

        user.set_password(d["new_password"])
        user.save(update_fields=["password"])

        revoke_all_tokens(user)

        record(request, A.PASSWORD_RESET_CONFIRM, user=user)

        return Response({"detail": "Mot de passe mis Ã  jour."})


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "email"

    def post(self, request):
        serializer = s.VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            uid = read_verification_token(
                serializer.validated_data["token"]
            )

        except signing.BadSignature:
            return Response(
                {"detail": "Lien invalide ou expirÃ©."},
                status=400,
            )

        user = User.objects.filter(pk=uid).first()

        if user:
            user.is_email_verified = True
            user.save(update_fields=["is_email_verified"])

            record(request, A.EMAIL_VERIFIED, user=user)

        return Response({"detail": "Email confirmÃ©."})


class ResendVerificationView(APIView):
    permission_classes = [CanAccessOwnAccount]
    throttle_scope = "email"

    def post(self, request):
        if not request.user.is_email_verified:
            send_verification_email(request.user)

        return Response(status=status.HTTP_204_NO_CONTENT)


class StockOrganizationCandidatesView(generics.ListAPIView):
    """Comptes Stock actifs et approuvés de l'organisation de l'utilisateur."""

    serializer_class = s.StockMemberCandidateSerializer
    permission_classes = [IsApprovedAccount]
    pagination_class = None

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            organization_id = self.request.query_params.get("organization_id")
        else:
            if user.service_code != "stock" or not user.organization_id:
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied("Accès réservé aux utilisateurs du service Stock.")
            organization_id = str(user.organization_id)

        if not organization_id:
            return User.objects.none()

        return User.objects.filter(
            organization_id=organization_id,
            service_code="stock",
            account_status=User.AccountStatus.APPROVED,
            is_active=True,
            is_superuser=False,
        ).order_by("full_name", "email")


class AdminUserListView(generics.ListAPIView):
    """
    Liste tous les comptes pour les administrateurs approuvÃ©s.
    """

    serializer_class = s.AdminUserListSerializer
    permission_classes = [IsApprovedAdmin]

    def get_queryset(self):
        return User.objects.all().order_by("-date_joined")


class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Consultation : administrateur et superadministrateur.
    Modification : superadministrateur ou administrateur
    sur un compte ayant le rÃ´le USER uniquement.
    """

    serializer_class = s.AdminUserUpdateSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsApprovedAdmin()]

        return [CanManageTargetUser()]

    def get_queryset(self):
        return User.objects.all()

    def perform_update(self, serializer):
        target = self.get_object()
        changed_fields = sorted(serializer.validated_data.keys())

        serializer.save()

        record(
            self.request,
            "user.updated",
            target_user_id=str(target.pk),
            target_email=target.email,
            target_role=target.role,
            changed_fields=changed_fields,
        )

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            from rest_framework.exceptions import ValidationError
            raise ValidationError("Vous ne pouvez pas supprimer votre propre compte.")

        if instance.is_superuser and not User.objects.filter(
            is_superuser=True,
            is_active=True,
            account_status=User.AccountStatus.APPROVED,
        ).exclude(pk=instance.pk).exists():
            from rest_framework.exceptions import ValidationError
            raise ValidationError(
                "Impossible de supprimer le dernier superadministrateur actif."
            )

        target_id = str(instance.pk)
        target_email = instance.email
        with transaction.atomic():
            record(
                self.request,
                "user.deleted",
                target_user_id=target_id,
                target_email=target_email,
            )
            instance.delete()

# ============================================================
# GESTION DES GROUPES ET PERMISSIONS
# SUPERADMINISTRATEUR UNIQUEMENT
# ============================================================

from django.contrib.auth.models import Group, Permission
from django.db import transaction

from .permissions import IsSuperAdmin


class AdminPermissionListView(generics.ListAPIView):
    """
    Liste des permissions Django disponibles.
    RÃ©servÃ©e au superadministrateur.
    """

    serializer_class = s.PermissionSerializer
    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        return s.assignable_permissions().select_related(
            "content_type"
        ).order_by(
            "content_type__app_label",
            "content_type__model",
            "codename",
        )


class AdminGroupListCreateView(generics.ListCreateAPIView):
    """
    Consultation et crÃ©ation des groupes.
    RÃ©servÃ©es au superadministrateur.
    """

    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        return Group.objects.prefetch_related(
            "permissions__content_type"
        ).order_by("name")

    def get_serializer_class(self):
        if self.request.method == "POST":
            return s.GroupWriteSerializer

        return s.GroupSerializer

    def perform_create(self, serializer):
        with transaction.atomic():
            group = serializer.save()

            record(
                self.request,
                "group.created",
                target_group_id=group.pk,
                target_group_name=group.name,
                permission_ids=list(
                    group.permissions.values_list("id", flat=True)
                ),
            )


class AdminGroupDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Consultation, modification et suppression d'un groupe.
    RÃ©servÃ©es au superadministrateur.
    """

    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        return Group.objects.prefetch_related(
            "permissions__content_type"
        )

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return s.GroupWriteSerializer

        return s.GroupSerializer

    def perform_update(self, serializer):
        with transaction.atomic():
            group = serializer.save()

            record(
                self.request,
                "group.updated",
                target_group_id=group.pk,
                target_group_name=group.name,
                permission_ids=list(
                    group.permissions.values_list("id", flat=True)
                ),
            )

    def perform_destroy(self, instance):
        group_id = instance.pk
        group_name = instance.name

        with transaction.atomic():
            record(
                self.request,
                "group.deleted",
                target_group_id=group_id,
                target_group_name=group_name,
            )

            instance.delete()


class AdminUserAccessControlView(generics.RetrieveUpdateAPIView):
    """
    Consultation et attribution des groupes et permissions
    individuelles d'un utilisateur.

    RÃ©servÃ©es au superadministrateur.
    """

    serializer_class = s.UserAccessControlSerializer
    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        return User.objects.prefetch_related(
            "groups",
            "user_permissions",
        )

    def perform_update(self, serializer):
        target = self.get_object()

        with transaction.atomic():
            user = serializer.save()

            record(
                self.request,
                "user.permissions_updated",
                target_user_id=str(user.pk),
                target_email=user.email,
                group_ids=list(
                    user.groups.values_list("id", flat=True)
                ),
                permission_ids=list(
                    user.user_permissions.values_list("id", flat=True)
                ),
            )
