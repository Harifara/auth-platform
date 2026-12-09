from rest_framework.viewsets import ModelViewSet

from core.querysets import for_current_organization
from products.models import Category, Product, Unit
from products.serializers import (
    CategorySerializer, ProductSerializer, UnitSerializer,
)


class OrganizationModelViewSet(ModelViewSet):
    def get_queryset(self):
        return for_current_organization(
            self.queryset.all(), self.request
        )

    def perform_create(self, serializer):
        serializer.save(organization=self.request.organization)


class CategoryViewSet(OrganizationModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    search_fields = ("name", "description")
    ordering_fields = ("name", "created_at")


class UnitViewSet(OrganizationModelViewSet):
    queryset = Unit.objects.all()
    serializer_class = UnitSerializer
    search_fields = ("name", "symbol")
    ordering_fields = ("name",)


class ProductViewSet(OrganizationModelViewSet):
    queryset = Product.objects.select_related("category", "unit").all()
    serializer_class = ProductSerializer
    filterset_fields = ("category", "unit", "is_active")
    search_fields = ("name", "sku", "barcode", "description")
    ordering_fields = ("name", "sku", "created_at", "sale_price")
