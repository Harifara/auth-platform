from rest_framework import serializers

from inventory.models import Inventory, StockBatch


class InventorySerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    available_quantity = serializers.DecimalField(max_digits=14, decimal_places=3, read_only=True)

    class Meta:
        model = Inventory
        fields = ("id", "product", "product_name", "product_sku", "warehouse", "warehouse_name", "quantity", "reserved_quantity", "available_quantity", "updated_at")
        read_only_fields = fields


class StockBatchSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    is_expired = serializers.BooleanField(read_only=True)

    class Meta:
        model = StockBatch
        fields = ("id", "product", "product_name", "warehouse", "warehouse_name", "batch_number", "expiry_date", "quantity_received", "quantity_remaining", "received_at", "is_expired")
        read_only_fields = fields
