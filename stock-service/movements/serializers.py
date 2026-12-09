from rest_framework import serializers

from movements.models import StockMovement
from products.models import Product
from warehouses.models import Warehouse


class StockMovementSerializer(serializers.ModelSerializer):
    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.none())
    source_warehouse = serializers.PrimaryKeyRelatedField(
        queryset=Warehouse.objects.none(), allow_null=True, required=False
    )
    destination_warehouse = serializers.PrimaryKeyRelatedField(
        queryset=Warehouse.objects.none(), allow_null=True, required=False
    )

    class Meta:
        model = StockMovement
        fields = (
            "id", "product", "source_warehouse", "destination_warehouse",
            "movement_type", "quantity", "reference", "notes", "status",
            "created_by_user_id", "validated_by_user_id", "created_at",
            "validated_at",
        )
        read_only_fields = (
            "id", "status", "created_by_user_id", "validated_by_user_id",
            "created_at", "validated_at",
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        organization = getattr(request, "organization", None)
        if organization:
            self.fields["product"].queryset = Product.objects.filter(
                organization=organization, is_active=True
            )
            self.fields["source_warehouse"].queryset = Warehouse.objects.filter(
                organization=organization, is_active=True
            )
            self.fields["destination_warehouse"].queryset = Warehouse.objects.filter(
                organization=organization, is_active=True
            )
