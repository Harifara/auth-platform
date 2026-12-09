
import uuid

from django.core.exceptions import ValidationError
from django.db import models


class Warehouse(models.Model):

    class WarehouseType(models.TextChoices):
        CENTRAL = "central", "Central"
        REGIONAL = "regional", "Régional"
        LOCAL = "local", "Local"
        TRANSIT = "transit", "Transit"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="warehouses",
    )

    name = models.CharField(max_length=150)
    code = models.CharField(max_length=50)

    warehouse_type = models.CharField(
        max_length=20,
        choices=WarehouseType.choices,
        default=WarehouseType.LOCAL,
    )

    address = models.TextField(blank=True)
    manager_user_id = models.UUIDField(null=True, blank=True)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "code"],
                name="unique_warehouse_code_per_org",
            )
        ]

    def clean(self):
        super().clean()

        if self.manager_user_id and self.organization_id:
            from accounts.models import Membership

            manager_exists = Membership.objects.filter(
                organization_id=self.organization_id,
                user_id=self.manager_user_id,
                status=Membership.Status.ACTIVE,
            ).exists()

            if not manager_exists:
                raise ValidationError({
                    "manager_user_id": (
                        "Le responsable doit avoir une adhésion active "
                        "dans cette organisation."
                    )
                })

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} ({self.code})"
