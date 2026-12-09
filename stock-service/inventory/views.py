from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ReadOnlyModelViewSet

from core.permissions import HasActiveOrganization, HasModulePermission
from core.querysets import for_current_organization
from inventory.models import Inventory
from inventory.serializers import InventorySerializer


class InventoryViewSet(ReadOnlyModelViewSet):
    queryset = Inventory.objects.select_related("product", "warehouse").all()
    serializer_class = InventorySerializer
    permission_classes = [IsAuthenticated, HasActiveOrganization, HasModulePermission]
    permission_module = "inventory"
    filterset_fields = ("product", "warehouse")
    search_fields = ("product__name", "product__sku", "warehouse__name")
    ordering_fields = ("updated_at", "quantity")

    def get_queryset(self):
        return for_current_organization(self.queryset, self.request)
