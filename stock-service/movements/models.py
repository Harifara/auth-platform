import uuid

from django.core.exceptions import ValidationError
from django.db import models


class StockMovement(models.Model):

    class MovementType(models.TextChoices):
        IN = "in", "Entrée"
        OUT = "out", "Sortie"
        TRANSFER = "transfer", "Transfert"
        ADJUSTMENT = "adjustment", "Ajustement"

    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        VALIDATED = "validated", "Validé"
        CANCELLED = "cancelled", "Annulé"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="stock_movements",
    )

    product = models.ForeignKey(
        "products.Product",
        on_delete=models.PROTECT,
        related_name="stock_movements",
    )

    source_warehouse = models.ForeignKey(
        "warehouses.Warehouse",
        on_delete=models.PROTECT,
        related_name="outgoing_movements",
        null=True,
        blank=True,
    )

    destination_warehouse = models.ForeignKey(
        "warehouses.Warehouse",
        on_delete=models.PROTECT,
        related_name="incoming_movements",
        null=True,
        blank=True,
    )

    movement_type = models.CharField(
        max_length=20,
        choices=MovementType.choices,
    )

    quantity = models.DecimalField(
        max_digits=14,
        decimal_places=3,
    )

    reference = models.CharField(max_length=100, blank=True)
    notes = models.TextField(blank=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )

    created_by_user_id = models.UUIDField(null=True, blank=True)
    validated_by_user_id = models.UUIDField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    validated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


    def clean(self):
        errors = {}

        if self.quantity is not None and self.quantity <= 0:
            errors["quantity"] = (
                "La quantité doit être supérieure à zéro."
            )

        if self.product_id and self.organization_id:
            if self.product.organization_id != self.organization_id:
                errors["product"] = "Produit d'une autre organisation."

        for field in ["source_warehouse", "destination_warehouse"]:
            warehouse_id = getattr(self, f"{field}_id")

            if warehouse_id and self.organization_id:
                warehouse = getattr(self, field)

                if warehouse.organization_id != self.organization_id:
                    errors[field] = "Entrepôt d'une autre organisation."

        if self.movement_type == self.MovementType.IN:
            if not self.destination_warehouse_id:
                errors["destination_warehouse"] = (
                    "Un entrepôt de destination est obligatoire pour une entrée."
                )
            if self.source_warehouse_id:
                errors["source_warehouse"] = (
                    "Une entrée ne doit pas avoir d'entrepôt source."
                )

        elif self.movement_type == self.MovementType.OUT:
            if not self.source_warehouse_id:
                errors["source_warehouse"] = (
                    "Un entrepôt source est obligatoire pour une sortie."
                )
            if self.destination_warehouse_id:
                errors["destination_warehouse"] = (
                    "Une sortie ne doit pas avoir d'entrepôt destination."
                )

        elif self.movement_type == self.MovementType.TRANSFER:
            if not self.source_warehouse_id or not self.destination_warehouse_id:
                errors["source_warehouse"] = (
                    "Les entrepôts source et destination sont obligatoires."
                )
            elif self.source_warehouse_id == self.destination_warehouse_id:
                errors["destination_warehouse"] = (
                    "Les deux entrepôts doivent être différents."
                )

        elif self.movement_type == self.MovementType.ADJUSTMENT:
            if not self.destination_warehouse_id:
                errors["destination_warehouse"] = (
                    "L'entrepôt concerné est obligatoire pour un ajustement."
                )
            if self.source_warehouse_id:
                errors["source_warehouse"] = (
                    "Un ajustement ne doit pas avoir d'entrepôt source."
                )

        if errors:
            raise ValidationError(errors)

    def save(self, *args, **kwargs):
        if self.pk:
            previous = type(self).objects.filter(pk=self.pk).first()

            if previous and previous.status != self.Status.DRAFT:
                raise ValidationError(
                    "Un mouvement validé ou annulé ne peut plus être modifié."
                )

        self.full_clean()
        super().save(*args, **kwargs)


    def __str__(self):
        return f"{self.get_movement_type_display()} - {self.product.name}"
