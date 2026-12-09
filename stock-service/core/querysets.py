
from rest_framework.exceptions import PermissionDenied


def for_current_organization(queryset, request):
    """
    Filtre automatiquement les données selon
    l'organisation vérifiée par HasActiveOrganization.
    """

    organization = getattr(request, "organization", None)

    if organization is None:
        raise PermissionDenied(
            "Aucune organisation autorisée pour cette requête."
        )

    # Vérifie que le modèle possède bien un champ organization.
    try:
        queryset.model._meta.get_field("organization")
    except Exception as exc:
        raise TypeError(
            f"{queryset.model.__name__} ne possède pas de champ organization."
        ) from exc

    return queryset.filter(organization_id=organization.id)
