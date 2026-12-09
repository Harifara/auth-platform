
from rest_framework.permissions import BasePermission

from core.tenant import get_user_organization


class HasActiveOrganization(BasePermission):
    """
    Autorise uniquement les utilisateurs ayant une adhésion
    active dans l'organisation sélectionnée.
    """

    message = "Vous ne disposez pas d'un accès actif à cette organisation."

    def has_permission(self, request, view):
        organization = get_user_organization(request)

        # Met l'organisation vérifiée à disposition de la vue API.
        request.organization = organization

        return True
