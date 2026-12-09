from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.pagination import PageNumberPagination
from rest_framework.viewsets import ReadOnlyModelViewSet

from core.permissions import HasActiveOrganization, HasModulePermission
from core.querysets import for_current_organization
from inventory.models import Inventory, StockBatch
from inventory.serializers import InventorySerializer, StockBatchSerializer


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


class StockBatchPagination(PageNumberPagination):
    page_size = 100
    page_size_query_param = "page_size"
    max_page_size = 500


class StockBatchViewSet(ReadOnlyModelViewSet):
    pagination_class = StockBatchPagination
    queryset = StockBatch.objects.select_related("product", "warehouse").all()
    serializer_class = StockBatchSerializer
    permission_classes = [IsAuthenticated, HasActiveOrganization, HasModulePermission]
    permission_module = "inventory"
    filterset_fields = ("product", "warehouse", "expiry_date")
    search_fields = ("product__name", "product__sku", "batch_number")
    ordering_fields = ("expiry_date", "received_at", "quantity_remaining")

    def get_queryset(self):
        queryset = for_current_organization(self.queryset, self.request)
        state = self.request.query_params.get("expiry")
        today = timezone.localdate()
        if state == "expired":
            queryset = queryset.filter(expiry_date__lt=today, quantity_remaining__gt=0)
        elif state == "expiring":
            from datetime import timedelta
            queryset = queryset.filter(expiry_date__gte=today, expiry_date__lte=today + timedelta(days=30), quantity_remaining__gt=0)
        elif state == "valid":
            queryset = queryset.filter(quantity_remaining__gt=0).exclude(expiry_date__lt=today)
        return queryset
