from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from organizations.models import Organization
from organizations.serializers import OrganizationSerializer
from accounts.models import Membership


class MyOrganizationsView(generics.ListAPIView):
    serializer_class = OrganizationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user_id = self.request.user.id

        return Organization.objects.filter(
            memberships__user_id=user_id,
            memberships__status=Membership.Status.ACTIVE,
            is_active=True,
        ).distinct()
