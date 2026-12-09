from rest_framework import serializers
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated

from accounts.models import Role
from core.permissions import HasActiveOrganization, IsOrganizationAdmin


class RoleSerializer(serializers.ModelSerializer):
    permission_codes = serializers.SerializerMethodField()

    class Meta:
        model = Role
        fields = ("id", "name", "description", "is_active", "is_system", "permission_codes")
        read_only_fields = fields

    def get_permission_codes(self, obj):
        return list(obj.permissions.values_list("code", flat=True))


class OrganizationRoleListView(ListAPIView):
    serializer_class = RoleSerializer
    permission_classes = [IsAuthenticated, HasActiveOrganization, IsOrganizationAdmin]

    def get_queryset(self):
        return Role.objects.filter(
            organization=self.request.organization,
            is_active=True,
        ).prefetch_related("permissions")
