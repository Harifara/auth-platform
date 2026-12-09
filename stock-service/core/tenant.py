from rest_framework.exceptions import PermissionDenied, ValidationError

from accounts.models import Membership
from organizations.models import Organization


def get_user_organization(request):
    """Vérifie le compte, l'organisation demandée et l'adhésion active."""

    user = request.user
    if not user or not user.is_authenticated:
        raise PermissionDenied("Authentification requise.")

    token = request.auth
    if not token or token.get("account_status") != "approved" or not token.get("is_active", True):
        raise PermissionDenied("Votre compte doit être actif et approuvé pour accéder au service de stock.")

    user_id = getattr(user, "id", None)
    if not user_id:
        raise PermissionDenied("Identifiant utilisateur absent du JWT.")

    if not getattr(user, "is_superuser", False):
        assigned_org = str(token.get("organization_id") or "")
        assigned_service = token.get("service_code") or ""
        if not assigned_org or assigned_service != "stock":
            raise PermissionDenied("Votre compte n'est pas affecté au service de stock.")

    organization_id = request.headers.get("X-Organization-ID")
    if not organization_id:
        raise ValidationError({"organization": "L'en-tête X-Organization-ID est obligatoire."})

    if not getattr(user, "is_superuser", False) and str(organization_id) != str(token.get("organization_id") or ""):
        raise PermissionDenied("Vous ne pouvez accéder qu'à votre organisation attribuée.")

    try:
        organization = Organization.objects.get(id=organization_id, is_active=True)
    except (Organization.DoesNotExist, ValueError):
        raise PermissionDenied("Organisation introuvable ou inactive.")

    membership_exists = getattr(user, "is_superuser", False) or Membership.objects.filter(
        organization=organization,
        user_id=user_id,
        status=Membership.Status.ACTIVE,
    ).exists()
    if not membership_exists:
        raise PermissionDenied("Vous n'avez pas d'adhésion active dans cette organisation.")

    return organization
