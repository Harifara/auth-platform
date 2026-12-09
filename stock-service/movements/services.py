
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from inventory.models import Inventory
from movements.models import StockMovement


def _get_locked_inventory(organization, product, warehouse):
    """
    Récupère ou crée une ligne de stock, puis la verrouille.
    """

    inventory, created = Inventory.objects.get_or_create(
        organization=organization,
        product=product,
        warehouse=warehouse,
        defaults={
            "quantity": Decimal("0"),
            "reserved_quantity": Decimal("0"),
        },
    )

    return Inventory.objects.select_for_update().get(pk=inventory.pk)


@transaction.atomic
def validate_movement(movement_id, validated_by_user_id=None):
    """
    Valide un mouvement et applique ses effets sur les stocks.
    Une transaction garantit que toutes les opérations réussissent
    ou sont annulées ensemble.
    """

    try:
        movement = (
            StockMovement.objects
            .select_for_update()
            .select_related(
                "organization",
                "product",
                "source_warehouse",
                "destination_warehouse",
            )
            .get(pk=movement_id)
        )
    except StockMovement.DoesNotExist:
        raise ValidationError("Mouvement introuvable.")

    if movement.status != StockMovement.Status.DRAFT:
        raise ValidationError(
            "Seuls les mouvements en brouillon peuvent être validés."
        )

    movement.full_clean()

    movement_type = movement.movement_type
    quantity = movement.quantity

    source_inventory = None
    destination_inventory = None

    # Verrouiller les entrepôts dans un ordre stable.
    warehouses = []

    if movement.source_warehouse_id:
        warehouses.append(movement.source_warehouse)

    if movement.destination_warehouse_id:
        warehouses.append(movement.destination_warehouse)

    inventories = {}

    for warehouse in sorted(warehouses, key=lambda item: str(item.pk)):
        inventories[warehouse.pk] = _get_locked_inventory(
            organization=movement.organization,
            product=movement.product,
            warehouse=warehouse,
        )

    if movement.source_warehouse_id:
        source_inventory = inventories[movement.source_warehouse_id]

    if movement.destination_warehouse_id:
        destination_inventory = inventories[
            movement.destination_warehouse_id
        ]

    # ENTRÉE : augmenter le stock de destination.
    if movement_type == StockMovement.MovementType.IN:
        destination_inventory.quantity += quantity
        destination_inventory.save()

    # SORTIE : vérifier le disponible puis diminuer le stock.
    elif movement_type == StockMovement.MovementType.OUT:
        if source_inventory.available_quantity < quantity:
            raise ValidationError(
                "Stock disponible insuffisant pour effectuer cette sortie."
            )

        source_inventory.quantity -= quantity
        source_inventory.save()

    # TRANSFERT : diminuer la source et augmenter la destination.
    elif movement_type == StockMovement.MovementType.TRANSFER:
        if source_inventory.available_quantity < quantity:
            raise ValidationError(
                "Stock disponible insuffisant pour effectuer ce transfert."
            )

        source_inventory.quantity -= quantity
        source_inventory.save()

        destination_inventory.quantity += quantity
        destination_inventory.save()

    # AJUSTEMENT : remplacer la quantité par le stock réellement compté.
    elif movement_type == StockMovement.MovementType.ADJUSTMENT:
        if destination_inventory.reserved_quantity > quantity:
            raise ValidationError(
                "Le stock compté est inférieur à la quantité réservée."
            )

        destination_inventory.quantity = quantity
        destination_inventory.save()

    else:
        raise ValidationError("Type de mouvement non reconnu.")

    # Enregistrer la validation.
    movement.status = StockMovement.Status.VALIDATED
    movement.validated_by_user_id = validated_by_user_id
    movement.validated_at = timezone.now()

    movement.save(
        update_fields=[
            "status",
            "validated_by_user_id",
            "validated_at",
        ]
    )

    return movement
