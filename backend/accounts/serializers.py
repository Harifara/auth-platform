
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password

from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


User = get_user_model()


class UserSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "full_name",
            "phone",
            "avatar_url",
            "role",
            "account_status",
            "is_email_verified",
            "is_superuser",
            "organization_id",
            "service_code",
            "date_joined",
        )

        read_only_fields = (
            "id", "email", "avatar_url", "role", "account_status",
            "is_email_verified", "is_superuser", "organization_id",
            "service_code", "date_joined",
        )


class RegisterSerializer(serializers.ModelSerializer):

    password = serializers.CharField(
        write_only=True,
        validators=[validate_password],
    )

    class Meta:
        model = User
        fields = (
            "email",
            "password",
            "full_name",
            "phone",
        )

    def validate_email(self, value):
        value = value.strip().lower()

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "Un compte existe dÃ©jÃ  avec cet email."
            )

        return value

    def create(self, validated_data):
        return User.objects.create_user(
            account_status=User.AccountStatus.PENDING,
            **validated_data,
        )


class LoginSerializer(TokenObtainPairSerializer):
    """Retourne access + refresh + profil utilisateur."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["account_status"] = user.account_status
        token["is_active"] = user.is_active
        token["is_superuser"] = user.is_superuser
        token["organization_id"] = str(user.organization_id) if user.organization_id else ""
        token["service_code"] = user.service_code or ""
        return token

    def validate(self, attrs):
        attrs[self.username_field] = (
            attrs[self.username_field].strip().lower()
        )

        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data

        return data


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField()
    new_password = serializers.CharField(
        validators=[validate_password]
    )

    def validate_old_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError(
                "Mot de passe actuel incorrect."
            )

        return value


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(
        validators=[validate_password]
    )


class VerifyEmailSerializer(serializers.Serializer):
    token = serializers.CharField()


class StockMemberCandidateSerializer(serializers.ModelSerializer):
    """Informations minimales pour choisir un membre de l'organisation."""

    class Meta:
        model = User
        fields = ("id", "email", "full_name", "avatar_url", "role")
        read_only_fields = fields


class AdminUserListSerializer(serializers.ModelSerializer):
    """Informations affichÃ©es dans la liste administrative."""

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "full_name",
            "phone",
            "avatar_url",
            "role",
            "account_status",
            "is_active",
            "is_staff",
            "is_superuser",
            "is_email_verified",
            "date_joined",
            "last_login",
            "organization_id",
            "service_code",
        )
        read_only_fields = fields


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    """
    Modification administrative d'un compte.

    L'administrateur ordinaire ne peut pas modifier les privilÃ¨ges.
    Seul le superadministrateur peut modifier role, is_staff et is_superuser.
    """

    class Meta:
        model = User
        fields = (
            "full_name",
            "phone",
            "account_status",
            "is_active",
            "role",
            "is_staff",
            "is_superuser",
            "organization_id",
            "service_code",
        )

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get("request")

        is_superadmin = bool(
            request
            and request.user.is_authenticated
            and request.user.is_superuser
        )

        if not is_superadmin:
            for field_name in ("role", "is_staff", "is_superuser", "organization_id", "service_code"):
                fields.pop(field_name, None)

        return fields

    def to_internal_value(self, data):
        request = self.context.get("request")

        is_superadmin = bool(
            request
            and request.user.is_authenticated
            and request.user.is_superuser
        )

        privileged_fields = {"role", "is_staff", "is_superuser", "organization_id", "service_code"}

        if not is_superadmin:
            forbidden = privileged_fields.intersection(data.keys())

            if forbidden:
                raise serializers.ValidationError({
                    field: (
                        "Cette modification est rÃ©servÃ©e "
                        "au superadministrateur."
                    )
                    for field in forbidden
                })

        return super().to_internal_value(data)

    def validate(self, attrs):
        is_superadmin = bool(
            self.context.get("request")
            and self.context["request"].user.is_superuser
        )

        if is_superadmin:
            is_staff = attrs.get(
                "is_staff",
                self.instance.is_staff if self.instance else False,
            )
            is_superuser = attrs.get(
                "is_superuser",
                self.instance.is_superuser if self.instance else False,
            )

            if is_superuser and not is_staff:
                raise serializers.ValidationError({
                    "is_staff": (
                        "Un superadministrateur doit Ã©galement "
                        "Ãªtre membre du personnel."
                    )
                })

            removing_superadmin = self.instance.is_superuser and not is_superuser
            if removing_superadmin and not User.objects.filter(
                is_superuser=True,
                is_active=True,
                account_status=User.AccountStatus.APPROVED,
            ).exclude(pk=self.instance.pk).exists():
                raise serializers.ValidationError({
                    "is_superuser": (
                        "Impossible de retirer le dernier superadministrateur actif."
                    )
                })

        organization_id = attrs.get("organization_id", self.instance.organization_id if self.instance else None)
        service_code = attrs.get("service_code", self.instance.service_code if self.instance else "")
        if bool(organization_id) != bool(service_code):
            raise serializers.ValidationError({
                "service_code": "Une organisation et un service doivent être attribués ensemble."
            })

        return attrs

# ============================================================
# GROUPES ET PERMISSIONS DJANGO
# ============================================================

from django.contrib.auth.models import Group, Permission



def assignable_permissions():
    """
    Retourne uniquement les permissions explicitement autorisées.
    Aucune permission métier n'est encore disponible.
    """
    return Permission.objects.none()

class PermissionSerializer(serializers.ModelSerializer):
    app_label = serializers.CharField(
        source="content_type.app_label",
        read_only=True,
    )
    model = serializers.CharField(
        source="content_type.model",
        read_only=True,
    )

    class Meta:
        model = Permission
        fields = (
            "id",
            "name",
            "codename",
            "app_label",
            "model",
        )
        read_only_fields = fields


class GroupSerializer(serializers.ModelSerializer):
    permissions = PermissionSerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = Group
        fields = (
            "id",
            "name",
            "permissions",
        )
        read_only_fields = ("id",)


class GroupWriteSerializer(serializers.ModelSerializer):
    permission_ids = serializers.PrimaryKeyRelatedField(
        queryset=assignable_permissions(),
        many=True,
        required=False,
        write_only=True,
    )

    class Meta:
        model = Group
        fields = (
            "id",
            "name",
            "permission_ids",
        )
        read_only_fields = ("id",)

    def create(self, validated_data):
        permissions = validated_data.pop("permission_ids", [])
        group = Group.objects.create(**validated_data)
        group.permissions.set(permissions)
        return group

    def update(self, instance, validated_data):
        permissions = validated_data.pop("permission_ids", None)

        instance = super().update(instance, validated_data)

        if permissions is not None:
            instance.permissions.set(permissions)

        return instance


class UserAccessControlSerializer(serializers.ModelSerializer):
    groups = serializers.PrimaryKeyRelatedField(
        queryset=Group.objects.all(),
        many=True,
        required=False,
    )
    user_permissions = serializers.PrimaryKeyRelatedField(
        queryset=assignable_permissions(),
        many=True,
        required=False,
    )

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "groups",
            "user_permissions",
        )
        read_only_fields = ("id", "email")

    def update(self, instance, validated_data):
        groups = validated_data.pop("groups", None)
        permissions = validated_data.pop("user_permissions", None)

        instance = super().update(instance, validated_data)

        if groups is not None:
            instance.groups.set(groups)

        if permissions is not None:
            instance.user_permissions.set(permissions)

        return instance
