from django.db import transaction
from django.utils.text import slugify
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import Membership, MembershipRole, Permission, Role, RolePermission
from core.permissions import HasApprovedAccountToken
from organizations.models import Organization
from organizations.serializers import OrganizationSerializer


DEFAULT_PERMISSIONS = [
    ("products.view", "Consulter les produits", "Produits"),
    ("products.create", "Créer les produits", "Produits"),
    ("products.manage", "Modifier les produits", "Produits"),
    ("warehouses.view", "Consulter les entrepôts", "Entrepôts"),
    ("warehouses.create", "Créer les entrepôts", "Entrepôts"),
    ("warehouses.manage", "Modifier les entrepôts", "Entrepôts"),
    ("inventory.view", "Consulter les stocks", "Stocks"),
    ("movements.view", "Consulter les mouvements", "Mouvements"),
    ("movements.create", "Créer les mouvements", "Mouvements"),
    ("movements.manage", "Modifier les mouvements", "Mouvements"),
    ("movements.validate", "Valider les mouvements", "Mouvements"),
    ("movements.cancel", "Annuler les mouvements", "Mouvements"),
]


class MyOrganizationsView(generics.ListCreateAPIView):
    serializer_class = OrganizationSerializer
    permission_classes = [IsAuthenticated, HasApprovedAccountToken]

    def get_queryset(self):
        return Organization.objects.filter(
            memberships__user_id=self.request.user.id,
            memberships__status=Membership.Status.ACTIVE,
            is_active=True,
        ).distinct()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        base_slug = slugify(data.get("slug") or data["name"])
        if not base_slug:
            raise ValidationError({"slug": "Un identifiant valide est obligatoire."})

        with transaction.atomic():
            if Organization.objects.filter(slug=base_slug).exists():
                raise ValidationError({"slug": "Cet identifiant d'organisation existe déjà."})

            organization = Organization.objects.create(**{**data, "slug": base_slug})
            membership = Membership.objects.create(
                organization=organization,
                user_id=request.user.id,
                status=Membership.Status.ACTIVE,
            )
            permissions = [
                Permission.objects.create(
                    organization=organization,
                    code=code,
                    name=name,
                    module=module,
                )
                for code, name, module in DEFAULT_PERMISSIONS
            ]
            permission_by_code = {item.code: item for item in permissions}
            role_specs = {
                "Administrateur": [item.code for item in permissions],
                "Gestionnaire": [item.code for item in permissions],
                "Opérateur": [
                    "products.view", "warehouses.view", "inventory.view",
                    "movements.view", "movements.create", "movements.validate",
                ],
            }
            admin_role = None
            for role_name, codes in role_specs.items():
                role = Role.objects.create(
                    organization=organization,
                    name=role_name,
                    description=f"Rôle prédéfini : {role_name}.",
                    is_system=True,
                )
                RolePermission.objects.bulk_create([
                    RolePermission(role=role, permission=permission_by_code[code])
                    for code in codes
                ])
                if role_name == "Administrateur":
                    admin_role = role

            MembershipRole.objects.create(membership=membership, role=admin_role)

        return Response(
            self.get_serializer(organization).data,
            status=status.HTTP_201_CREATED,
        )
