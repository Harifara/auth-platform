from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ModelViewSet

from core.permissions import HasActiveOrganization, HasModulePermission
from core.querysets import for_current_organization
from warehouses.models import Warehouse
from warehouses.serializers import WarehouseSerializer


class WarehouseViewSet(ModelViewSet):
    queryset = Warehouse.objects.all()
    serializer_class = WarehouseSerializer
    permission_classes = [IsAuthenticated, HasActiveOrganization, HasModulePermission]
    permission_module = "warehouses"
    filterset_fields = ("warehouse_type", "is_active")
    search_fields = ("name", "code", "address")
    ordering_fields = ("name", "code", "created_at")

    def get_queryset(self):
        return for_current_organization(self.queryset, self.request)

    def perform_create(self, serializer):
        serializer.save(organization=self.request.organization)
