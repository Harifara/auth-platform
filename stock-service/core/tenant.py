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

    organization_id = request.headers.get("X-Organization-ID")
    if not organization_id:
        raise ValidationError({"organization": "L'en-tête X-Organization-ID est obligatoire."})

    try:
        organization = Organization.objects.get(id=organization_id, is_active=True)
    except (Organization.DoesNotExist, ValueError):
        raise PermissionDenied("Organisation introuvable ou inactive.")

    membership_exists = Membership.objects.filter(
        organization=organization,
        user_id=user_id,
        status=Membership.Status.ACTIVE,
    ).exists()
    if not membership_exists:
        raise PermissionDenied("Vous n'avez pas d'adhésion active dans cette organisation.")

    return organization
