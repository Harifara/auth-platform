
from rest_framework.permissions import BasePermission

from .models import User


class CanAccessOwnAccount(BasePermission):
    """
    Autorise les comptes actifs en attente ou approuvés
    à utiliser les fonctionnalités personnelles autorisées.
    """

    message = "Votre compte n'est pas autorisé à accéder à cette fonctionnalité."

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.account_status in (
                User.AccountStatus.PENDING,
                User.AccountStatus.APPROVED,
            )
        )


class IsApprovedAccount(BasePermission):
    """
    Autorise uniquement les comptes actifs et approuvés.
    """

    message = "Votre compte doit être approuvé pour accéder à cette fonctionnalité."

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.account_status == User.AccountStatus.APPROVED
        )


class IsApprovedAuditor(IsApprovedAccount):
    """
    Réservé aux administrateurs et superadministrateurs approuvés.
    """

    message = "Accès réservé aux administrateurs autorisés."

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False

        user = request.user

        return bool(
            user.is_superuser
            or user.role == User.Role.ADMIN
        )


class IsApprovedAdmin(IsApprovedAccount):
    """
    Autorise les administrateurs et superadministrateurs approuvés.
    """

    message = "Accès réservé aux administrateurs autorisés."

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False

        user = request.user

        return bool(
            user.is_superuser
            or user.role == User.Role.ADMIN
        )


class IsSuperAdmin(IsApprovedAccount):
    """
    Autorise uniquement le superadministrateur actif et approuvé.
    """

    message = "Cette action est réservée au superadministrateur."

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False

        return bool(request.user.is_superuser)


class CanManageTargetUser(IsApprovedAdmin):
    """
    Un administrateur ordinaire peut gérer uniquement les comptes
    ayant le rôle USER. Le superadministrateur peut gérer tous les comptes.

    À utiliser sur les opérations de modification, pas sur la consultation.
    """

    message = (
        "Un administrateur ordinaire peut gérer uniquement "
        "les comptes utilisateurs."
    )

    def has_object_permission(self, request, view, obj):
        if not super().has_permission(request, view):
            return False

        if request.user.is_superuser:
            return True

        return bool(
            isinstance(obj, User)
            and obj.role == User.Role.USER
        )
