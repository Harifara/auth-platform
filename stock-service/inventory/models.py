import uuid

from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q


class Inventory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey("organizations.Organization", on_delete=models.CASCADE, related_name="inventories")
    product = models.ForeignKey("products.Product", on_delete=models.PROTECT, related_name="inventories")
    warehouse = models.ForeignKey("warehouses.Warehouse", on_delete=models.PROTECT, related_name="inventories")
    quantity = models.DecimalField(max_digits=14, decimal_places=3, default=0)
    reserved_quantity = models.DecimalField(max_digits=14, decimal_places=3, default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product__name"]
        constraints = [
            models.UniqueConstraint(fields=["organization", "product", "warehouse"], name="unique_inventory_per_product_warehouse"),
            models.CheckConstraint(condition=Q(quantity__gte=0), name="inventory_quantity_non_negative"),
            models.CheckConstraint(condition=Q(reserved_quantity__gte=0), name="inventory_reserved_non_negative"),
            models.CheckConstraint(condition=Q(reserved_quantity__lte=models.F("quantity")), name="inventory_reserved_lte_quantity"),
        ]

    @property
    def available_quantity(self):
        return self.quantity - self.reserved_quantity

    def clean(self):
        errors = {}
        if self.product_id and self.organization_id and self.product.organization_id != self.organization_id:
            errors["product"] = "Le produit doit appartenir à la même organisation."
        if self.warehouse_id and self.organization_id and self.warehouse.organization_id != self.organization_id:
            errors["warehouse"] = "L'entrepôt doit appartenir à la même organisation."
        if errors:
            raise ValidationError(errors)

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product.name} - {self.warehouse.name}"


class StockBatch(models.Model):
    """Lot de stock : permet de suivre les dates de péremption et les sorties FEFO."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey("organizations.Organization", on_delete=models.CASCADE, related_name="stock_batches")
    product = models.ForeignKey("products.Product", on_delete=models.PROTECT, related_name="stock_batches")
    warehouse = models.ForeignKey("warehouses.Warehouse", on_delete=models.PROTECT, related_name="stock_batches")
    batch_number = models.CharField(max_length=100, blank=True)
    expiry_date = models.DateField(null=True, blank=True, db_index=True)
    quantity_received = models.DecimalField(max_digits=14, decimal_places=3)
    quantity_remaining = models.DecimalField(max_digits=14, decimal_places=3)
    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["expiry_date", "received_at"]
        constraints = [
            models.CheckConstraint(condition=Q(quantity_received__gt=0), name="batch_received_positive"),
            models.CheckConstraint(condition=Q(quantity_remaining__gte=0), name="batch_remaining_non_negative"),
        ]
        indexes = [models.Index(fields=["organization", "product", "warehouse", "expiry_date"], name="batch_fefo_lookup")]

    def clean(self):
        errors = {}
        if self.product_id and self.organization_id and self.product.organization_id != self.organization_id:
            errors["product"] = "Produit d'une autre organisation."
        if self.warehouse_id and self.organization_id and self.warehouse.organization_id != self.organization_id:
            errors["warehouse"] = "Dépôt d'une autre organisation."
        if self.product_id and self.product.track_expiry and not self.expiry_date:
            errors["expiry_date"] = "La date de péremption est obligatoire pour ce produit."
        if errors:
            raise ValidationError(errors)

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    @property
    def is_expired(self):
        from django.utils import timezone
        return bool(self.expiry_date and self.expiry_date < timezone.localdate())
