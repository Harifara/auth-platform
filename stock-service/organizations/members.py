from django.db import transaction
from rest_framework import generics, serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import Membership, MembershipRole, Role
from core.permissions import HasActiveOrganization, IsOrganizationAdmin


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
                MembershipRole.objects.create(membership=membership, role=role)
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

        if is_self:
            if membership.status != Membership.Status.INVITED or status_value != Membership.Status.ACTIVE:
                raise ValidationError("Vous ne pouvez accepter que votre propre invitation.")
        elif not IsOrganizationAdmin().has_permission(request, self):
            raise ValidationError("Seul un administrateur peut modifier les adhésions.")

        allowed = {choice for choice, _label in Membership.Status.choices}
        if status_value not in allowed:
            raise ValidationError({"status": "Statut d'adhésion invalide."})
        membership.status = status_value
        membership.save(update_fields=("status",))
        return Response(self.get_serializer(membership).data)
