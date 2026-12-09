from datetime import timedelta
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone

from inventory.models import Inventory, StockBatch
from movements.models import StockMovement
from movements.services import validate_movement
from organizations.models import Organization
from products.models import Product, Unit
from warehouses.models import Warehouse


class ExpiryAndFefoTests(TestCase):
    def setUp(self):
        self.organization = Organization.objects.create(name="Test Org", slug="test-org")
        self.unit = Unit.objects.create(organization=self.organization, name="Pièce", symbol="pcs")
        self.product = Product.objects.create(
            organization=self.organization, unit=self.unit, name="Produit frais",
            sku="FRESH-01", product_type=Product.ProductType.CONSUMABLE, track_expiry=True,
        )
        self.warehouse = Warehouse.objects.create(organization=self.organization, name="Dépôt", code="DEP-01")
        self.inventory = Inventory.objects.create(
            organization=self.organization, product=self.product, warehouse=self.warehouse,
            quantity=Decimal("10"), reserved_quantity=Decimal("0"),
        )
        today = timezone.localdate()
        self.expiring_soon = StockBatch.objects.create(
            organization=self.organization, product=self.product, warehouse=self.warehouse,
            batch_number="LOT-A", expiry_date=today + timedelta(days=3),
            quantity_received=Decimal("4"), quantity_remaining=Decimal("4"),
        )
        self.expiring_later = StockBatch.objects.create(
            organization=self.organization, product=self.product, warehouse=self.warehouse,
            batch_number="LOT-B", expiry_date=today + timedelta(days=20),
            quantity_received=Decimal("6"), quantity_remaining=Decimal("6"),
        )

    def test_outgoing_movement_consumes_earliest_expiry_first(self):
        movement = StockMovement.objects.create(
            organization=self.organization, product=self.product,
            source_warehouse=self.warehouse, movement_type=StockMovement.MovementType.OUT,
            quantity=Decimal("5"),
        )
        validate_movement(movement.pk)
        self.expiring_soon.refresh_from_db()
        self.expiring_later.refresh_from_db()
        self.assertEqual(self.expiring_soon.quantity_remaining, Decimal("0.000"))
        self.assertEqual(self.expiring_later.quantity_remaining, Decimal("5.000"))

    def test_expired_batches_are_not_consumed(self):
        today = timezone.localdate()
        expired = StockBatch.objects.create(
            organization=self.organization, product=self.product, warehouse=self.warehouse,
            batch_number="LOT-OLD", expiry_date=today - timedelta(days=1),
            quantity_received=Decimal("2"), quantity_remaining=Decimal("2"),
        )
        movement = StockMovement.objects.create(
            organization=self.organization, product=self.product,
            source_warehouse=self.warehouse, movement_type=StockMovement.MovementType.OUT,
            quantity=Decimal("1"),
        )
        validate_movement(movement.pk)
        expired.refresh_from_db()
        self.assertEqual(expired.quantity_remaining, Decimal("2.000"))
