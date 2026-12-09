import uuid

from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q


class Inventory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="inventories",
    )

    product = models.ForeignKey(
        "products.Product",
        on_delete=models.PROTECT,
        related_name="inventories",
    )

    warehouse = models.ForeignKey(
        "warehouses.Warehouse",
        on_delete=models.PROTECT,
        related_name="inventories",
    )

    quantity = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
    )

    reserved_quantity = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
    )

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "product", "warehouse"],
                name="unique_inventory_per_product_warehouse",
            ),
            models.CheckConstraint(
                condition=Q(quantity__gte=0),
                name="inventory_quantity_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(reserved_quantity__gte=0),
                name="inventory_reserved_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(reserved_quantity__lte=F("quantity")),
                name="inventory_reserved_lte_quantity",
            ),
        ]

    @property
    def available_quantity(self):
        return self.quantity - self.reserved_quantity

    def clean(self):
        errors = {}

        if self.product_id and self.organization_id:
            if self.product.organization_id != self.organization_id:
                errors["product"] = (
                    "Le produit doit appartenir à la même organisation."
                )

        if self.warehouse_id and self.organization_id:
            if self.warehouse.organization_id != self.organization_id:
                errors["warehouse"] = (
                    "L'entrepôt doit appartenir à la même organisation."
                )

        if errors:
            raise ValidationError(errors)

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product.name} - {self.warehouse.name}"