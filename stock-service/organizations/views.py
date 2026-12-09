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
        token = self.request.auth
        if token and token.get("is_superuser", False):
            return Organization.objects.filter(is_active=True)
        if not token or token.get("service_code") not in ("stock", "publication") or not token.get("organization_id"):
            return Organization.objects.none()
        if token.get("service_code") == "publication":
            return Organization.objects.filter(pk=token.get("organization_id"), is_active=True)
        return Organization.objects.filter(
            pk=token.get("organization_id"),
            memberships__user_id=self.request.user.id,
            memberships__status=Membership.Status.ACTIVE,
            is_active=True,
        ).distinct()

    def create(self, request, *args, **kwargs):
        if not request.auth or not request.auth.get("is_superuser", False):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Seul le superadministrateur peut créer une organisation.")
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


class SuperAdminOrganizationListView(generics.ListAPIView):
    serializer_class = OrganizationSerializer
    permission_classes = [IsAuthenticated, HasApprovedAccountToken]

    def get_queryset(self):
        if not self.request.auth or not self.request.auth.get("is_superuser", False):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Action réservée au superadministrateur.")
        return Organization.objects.filter(is_active=True)


class SuperAdminAssignOrganizationView(generics.GenericAPIView):
    permission_classes = [IsAuthenticated, HasApprovedAccountToken]

    def post(self, request):
        from rest_framework.exceptions import PermissionDenied
        from accounts.models import MembershipRole
        from django.shortcuts import get_object_or_404

        if not request.auth or not request.auth.get("is_superuser", False):
            raise PermissionDenied("Action réservée au superadministrateur.")

        organization_id = request.data.get("organization_id")
        user_id = request.data.get("user_id")
        role_name = request.data.get("role_name", "Opérateur")
        if role_name not in ("Administrateur", "Gestionnaire", "Opérateur"):
            raise ValidationError({"role_name": "Rôle d'organisation invalide."})
        if not organization_id or not user_id:
            raise ValidationError({"detail": "organization_id et user_id sont obligatoires."})

        organization = get_object_or_404(Organization, pk=organization_id, is_active=True)
        with transaction.atomic():
            Membership.objects.filter(user_id=user_id).exclude(organization=organization).delete()
            membership, _created = Membership.objects.get_or_create(
                organization=organization,
                user_id=user_id,
                defaults={"status": Membership.Status.ACTIVE},
            )
            membership.status = Membership.Status.ACTIVE
            membership.save(update_fields=("status",))
            membership.assigned_roles.all().delete()
            assigned_role = Role.objects.filter(
                organization=organization, name=role_name, is_active=True
            ).first()
            if assigned_role:
                MembershipRole.objects.create(membership=membership, role=assigned_role)

        return Response({
            "user_id": str(user_id),
            "organization_id": str(organization.id),
            "organization_name": organization.name,
            "status": membership.status,
        }, status=status.HTTP_200_OK)
