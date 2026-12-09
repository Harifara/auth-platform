from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import generics, serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Membership, MembershipRole, Role
from core.permissions import HasActiveOrganization, HasApprovedAccountToken, IsOrganizationAdmin
from organizations.models import Organization


class MembershipSerializer(serializers.ModelSerializer):
    roles = serializers.SerializerMethodField()

    class Meta:
        model = Membership
        fields = ("id", "user_id", "status", "joined_at", "roles")
        read_only_fields = ("id", "joined_at", "roles")

    def get_roles(self, obj):
        return [
            {"id": str(link.role_id), "name": link.role.name}
            for link in obj.assigned_roles.select_related("role").all()
        ]


class InviteMemberSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()
    role_id = serializers.UUIDField(required=False)


class InvitationSerializer(serializers.ModelSerializer):
    organization_id = serializers.UUIDField(source="organization.id", read_only=True)
    organization_name = serializers.CharField(source="organization.name", read_only=True)
    roles = serializers.SerializerMethodField()

    class Meta:
        model = Membership
        fields = ("id", "organization_id", "organization_name", "status", "joined_at", "roles")

    def get_roles(self, obj):
        return [
            {"id": str(link.role_id), "name": link.role.name}
            for link in obj.assigned_roles.select_related("role").all()
        ]


class MyInvitationsView(generics.ListAPIView):
    serializer_class = InvitationSerializer
    permission_classes = [IsAuthenticated, HasApprovedAccountToken]

    def get_queryset(self):
        token = self.request.auth
        queryset = Membership.objects.filter(
            user_id=self.request.user.id,
            status=Membership.Status.INVITED,
            organization__is_active=True,
        )
        if token and token.get("is_superuser", False):
            return queryset.select_related("organization").prefetch_related("assigned_roles__role")
        assigned_org = token.get("organization_id") if token else None
        if not assigned_org or token.get("service_code") != "stock":
            return queryset.none()
        return queryset.filter(organization_id=assigned_org).select_related("organization").prefetch_related("assigned_roles__role")


class AcceptInvitationView(APIView):
    permission_classes = [IsAuthenticated, HasApprovedAccountToken]

    def post(self, request, pk):
        membership = get_object_or_404(
            Membership.objects.select_related("organization"),
            pk=pk,
            user_id=request.user.id,
            status=Membership.Status.INVITED,
            organization__is_active=True,
        )
        token = request.auth
        assigned_org = str(token.get("organization_id") or "") if token else ""
        if not token or (not token.get("is_superuser", False) and (
            not assigned_org
            or assigned_org != str(membership.organization_id)
            or token.get("service_code") != "stock"
        )):
            raise ValidationError("Vous ne pouvez accepter qu'une invitation dans votre organisation attribuée.")

        membership.status = Membership.Status.ACTIVE
        membership.save(update_fields=("status",))
        return Response(InvitationSerializer(membership).data, status=status.HTTP_200_OK)


class OrganizationMemberListCreateView(generics.ListCreateAPIView):
    serializer_class = MembershipSerializer
    permission_classes = [IsAuthenticated, HasActiveOrganization, IsOrganizationAdmin]

    def get_queryset(self):
        return Membership.objects.filter(
            organization=self.request.organization
        ).prefetch_related("assigned_roles__role")

    def create(self, request, *args, **kwargs):
        invite = InviteMemberSerializer(data=request.data)
        invite.is_valid(raise_exception=True)
        data = invite.validated_data
        organization = request.organization

        if Membership.objects.filter(
            organization=organization, user_id=data["user_id"]
        ).exists():
            raise ValidationError({"user_id": "Cet utilisateur possède déjà une adhésion."})

        with transaction.atomic():
            membership = Membership.objects.create(
                organization=organization,
                user_id=data["user_id"],
                status=Membership.Status.INVITED,
            )
            role_id = data.get("role_id")
            if role_id:
                try:
                    role = Role.objects.get(
                        pk=role_id, organization=organization, is_active=True
                    )
                except Role.DoesNotExist as exc:
                    raise ValidationError({"role_id": "Rôle introuvable."}) from exc
            else:
                role = Role.objects.filter(
                    organization=organization, name="Opérateur", is_active=True
                ).first()
            if role:
                MembershipRole.objects.create(membership=membership, role=role)

        return Response(
            self.get_serializer(membership).data,
            status=status.HTTP_201_CREATED,
        )


class OrganizationMemberDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = MembershipSerializer
    permission_classes = [IsAuthenticated, HasActiveOrganization]

    def get_queryset(self):
        return Membership.objects.filter(
            organization=self.request.organization
        ).prefetch_related("assigned_roles__role")

    def update(self, request, *args, **kwargs):
        membership = self.get_object()
        is_self = str(membership.user_id) == str(request.user.id)
        status_value = request.data.get("status")
        role_id = request.data.get("role_id")

        if is_self:
            if membership.status != Membership.Status.INVITED or status_value != Membership.Status.ACTIVE or role_id:
                raise ValidationError("Vous ne pouvez accepter que votre propre invitation.")
        elif not IsOrganizationAdmin().has_permission(request, self):
            raise ValidationError("Seul un administrateur peut modifier les adhésions.")

        if status_value is not None:
            allowed = {choice for choice, _label in Membership.Status.choices}
            if status_value not in allowed:
                raise ValidationError({"status": "Statut d'adhésion invalide."})
            membership.status = status_value
            membership.save(update_fields=("status",))

        if role_id:
            try:
                role = Role.objects.get(
                    pk=role_id,
                    organization=request.organization,
                    is_active=True,
                )
            except Role.DoesNotExist as exc:
                raise ValidationError({"role_id": "Rôle introuvable."}) from exc
            with transaction.atomic():
                membership.assigned_roles.all().delete()
                MembershipRole.objects.create(membership=membership, role=role)

        return Response(self.get_serializer(membership).data)
