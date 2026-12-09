from rest_framework import serializers

from products.models import Category, Product, Unit


class OrganizationScopedSerializer(serializers.ModelSerializer):
    def get_organization(self):
        request = self.context["request"]
        return request.organization


class CategorySerializer(OrganizationScopedSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "description", "created_at")
        read_only_fields = ("id", "created_at")


class UnitSerializer(OrganizationScopedSerializer):
    class Meta:
        model = Unit
        fields = ("id", "name", "symbol")
        read_only_fields = ("id",)


class ProductSerializer(OrganizationScopedSerializer):
    category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.none(), allow_null=True, required=False
    )
    unit = serializers.PrimaryKeyRelatedField(queryset=Unit.objects.none())

    class Meta:
        model = Product
        fields = (
            "id", "category", "unit", "name", "sku", "barcode",
            "description", "purchase_price", "sale_price",
            "minimum_stock", "is_active", "created_at", "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        organization = getattr(request, "organization", None)
        if organization:
            self.fields["category"].queryset = Category.objects.filter(
                organization=organization
            )
            self.fields["unit"].queryset = Unit.objects.filter(
                organization=organization
            )
