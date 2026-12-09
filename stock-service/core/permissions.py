from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

from accounts.models import Membership, MembershipRole, RolePermission
from core.tenant import get_user_organization


class HasApprovedAccountToken(BasePermission):
    message = "Votre compte doit être actif et approuvé pour accéder au service de stock."

    def has_permission(self, request, view):
        token = request.auth
        if not token or token.get("account_status") != "approved" or not token.get("is_active", True):
            raise PermissionDenied(self.message)
        return True


class HasActiveOrganization(BasePermission):
    message = "Vous ne disposez pas d'un accès actif à cette organisation."

    def has_permission(self, request, view):
        request.organization = get_user_organization(request)
        return True


class IsOrganizationAdmin(BasePermission):
    message = "Seul un administrateur de l'organisation peut gérer ses membres."

    def has_permission(self, request, view):
        organization = getattr(request, "organization", None)
        if organization is None or not request.user.is_authenticated:
            return False
        if getattr(request.user, "is_superuser", False):
            return True
        return MembershipRole.objects.filter(
            membership__organization=organization,
            membership__user_id=request.user.id,
            membership__status=Membership.Status.ACTIVE,
            role__organization=organization,
            role__name="Administrateur",
            role__is_active=True,
        ).exists()


class HasModulePermission(BasePermission):
    message = "Votre rôle ne permet pas cette opération dans cette organisation."

    def has_permission(self, request, view):
        organization = getattr(request, "organization", None)
        if organization is None or not request.user.is_authenticated:
            return False
        if getattr(request.user, "is_superuser", False):
            return True

        membership = Membership.objects.filter(
            organization=organization,
            user_id=request.user.id,
            status=Membership.Status.ACTIVE,
        ).first()
        if membership is None:
            return False

        roles = membership.assigned_roles.filter(
            role__organization=organization,
            role__is_active=True,
        )
        if roles.filter(role__name="Administrateur").exists():
            return True

        module = getattr(view, "permission_module", None)
        if not module:
            return False

        action = getattr(view, "action", None)
        if action == "validate":
            code = f"{module}.validate"
        elif action == "cancel":
            code = f"{module}.cancel"
        elif request.method in ("GET", "HEAD", "OPTIONS"):
            code = f"{module}.view"
        elif request.method == "POST":
            code = f"{module}.create"
        else:
            code = f"{module}.manage"

        return RolePermission.objects.filter(
            role__in=roles.values("role_id"),
            permission__organization=organization,
            permission__code=code,
        ).exists()
