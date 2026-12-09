from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from inventory.models import Inventory, StockBatch
from movements.models import StockMovement


def _get_locked_inventory(organization, product, warehouse):
    inventory, _ = Inventory.objects.get_or_create(
        organization=organization, product=product, warehouse=warehouse,
        defaults={"quantity": Decimal("0"), "reserved_quantity": Decimal("0")},
    )
    return Inventory.objects.select_for_update().get(pk=inventory.pk)


def _take_batches(organization, product, warehouse, quantity):
    """Déstocke en FEFO : le lot qui expire le plus tôt sort en premier."""
    today = timezone.localdate()
    batches = list(StockBatch.objects.select_for_update().filter(
        organization=organization, product=product, warehouse=warehouse,
        quantity_remaining__gt=0,
    ).filter(Q(expiry_date__isnull=True) | Q(expiry_date__gte=today)).order_by(
        F("expiry_date").asc(nulls_last=True), "received_at"
    ))
    if not batches and not product.track_expiry:
        # Compatibilité des stocks historiques non suivis par lots.
        return []
    remaining = quantity
    allocations = []
    for batch in batches:
        take = min(batch.quantity_remaining, remaining)
        if take <= 0:
            continue
        batch.quantity_remaining -= take
        batch.save(update_fields=["quantity_remaining"])
        allocations.append((batch.batch_number, batch.expiry_date, take))
        remaining -= take
        if remaining <= 0:
            break
    if remaining > 0 and product.track_expiry:
        raise ValidationError("Lots disponibles insuffisants. Les lots périmés ne peuvent pas sortir.")
    return allocations


def _add_batch(organization, product, warehouse, quantity, batch_number="", expiry_date=None):
    if quantity <= 0:
        return
    batch = StockBatch.objects.filter(
        organization=organization, product=product, warehouse=warehouse,
        batch_number=batch_number, expiry_date=expiry_date,
    ).first()
    if batch:
        batch.quantity_received += quantity
        batch.quantity_remaining += quantity
        batch.save(update_fields=["quantity_received", "quantity_remaining"])
    else:
        StockBatch.objects.create(
            organization=organization, product=product, warehouse=warehouse,
            batch_number=batch_number, expiry_date=expiry_date,
            quantity_received=quantity, quantity_remaining=quantity,
        )


@transaction.atomic
def validate_movement(movement_id, validated_by_user_id=None):
    try:
        movement = StockMovement.objects.select_for_update().select_related(
            "organization", "product", "source_warehouse", "destination_warehouse"
        ).get(pk=movement_id)
    except StockMovement.DoesNotExist:
        raise ValidationError("Mouvement introuvable.")
    if movement.status != StockMovement.Status.DRAFT:
        raise ValidationError("Seuls les mouvements en brouillon peuvent être validés.")
    movement.full_clean()

    warehouses = [w for w in (movement.source_warehouse, movement.destination_warehouse) if w]
    inventories = {}
    for warehouse in sorted(warehouses, key=lambda item: str(item.pk)):
        inventories[warehouse.pk] = _get_locked_inventory(movement.organization, movement.product, warehouse)
    source = inventories.get(movement.source_warehouse_id)
    destination = inventories.get(movement.destination_warehouse_id)
    kind, quantity = movement.movement_type, movement.quantity

    if kind == StockMovement.MovementType.IN:
        destination.quantity += quantity
        destination.save()
        _add_batch(movement.organization, movement.product, movement.destination_warehouse, quantity, movement.batch_number, movement.expiry_date)

    elif kind == StockMovement.MovementType.OUT:
        if source.available_quantity < quantity:
            raise ValidationError("Stock disponible insuffisant pour effectuer cette sortie.")
        _take_batches(movement.organization, movement.product, movement.source_warehouse, quantity)
        source.quantity -= quantity
        source.save()

    elif kind == StockMovement.MovementType.TRANSFER:
        if source.available_quantity < quantity:
            raise ValidationError("Stock disponible insuffisant pour effectuer ce transfert.")
        allocations = _take_batches(movement.organization, movement.product, movement.source_warehouse, quantity)
        source.quantity -= quantity
        source.save()
        destination.quantity += quantity
        destination.save()
        for lot_number, expiry_date, allocated in allocations:
            _add_batch(movement.organization, movement.product, movement.destination_warehouse, allocated, lot_number, expiry_date)

    elif kind == StockMovement.MovementType.ADJUSTMENT:
        if destination.reserved_quantity > quantity:
            raise ValidationError("Le stock compté est inférieur à la quantité réservée.")
        difference = quantity - destination.quantity
        if difference > 0:
            _add_batch(movement.organization, movement.product, movement.destination_warehouse, difference, movement.batch_number, movement.expiry_date)
        elif difference < 0:
            _take_batches(movement.organization, movement.product, movement.destination_warehouse, abs(difference))
        destination.quantity = quantity
        destination.save()
    else:
        raise ValidationError("Type de mouvement non reconnu.")

    movement.status = StockMovement.Status.VALIDATED
    movement.validated_by_user_id = validated_by_user_id
    movement.validated_at = timezone.now()
    movement.save(update_fields=["status", "validated_by_user_id", "validated_at"])
    return movement
