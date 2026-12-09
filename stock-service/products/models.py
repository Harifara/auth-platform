
import uuid

from django.core.exceptions import ValidationError
from django.db import models


class Category(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="product_categories",
    )

    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "name"],
                name="unique_category_per_org",
            )
        ]

    def __str__(self):
        return self.name


class Unit(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="product_units",
    )

    name = models.CharField(max_length=80)
    symbol = models.CharField(max_length=20)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "name"],
                name="unique_unit_name_per_org",
            ),
            models.UniqueConstraint(
                fields=["organization", "symbol"],
                name="unique_unit_symbol_per_org",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.symbol})"


class Product(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="products",
    )

    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="products",
        null=True,
        blank=True,
    )

    unit = models.ForeignKey(
        Unit,
        on_delete=models.PROTECT,
        related_name="products",
    )

    name = models.CharField(max_length=180)
    sku = models.CharField(max_length=100)
    barcode = models.CharField(max_length=100, blank=True)
    description = models.TextField(blank=True)

    purchase_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )

    sale_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )

    minimum_stock = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
    )

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "sku"],
                name="unique_product_sku_per_org",
            )
        ]

    def clean(self):
        super().clean()

        if self.category_id and self.organization_id:
            if self.category.organization_id != self.organization_id:
                raise ValidationError({
                    "category": (
                        "La catégorie doit appartenir "
                        "à la même organisation que le produit."
                    )
                })

        if self.unit_id and self.organization_id:
            if self.unit.organization_id != self.organization_id:
                raise ValidationError({
                    "unit": (
                        "L'unité doit appartenir "
                        "à la même organisation que le produit."
                    )
                })

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} ({self.sku})"
