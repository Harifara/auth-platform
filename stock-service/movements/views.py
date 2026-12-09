from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from core.permissions import HasActiveOrganization, HasModulePermission
from core.querysets import for_current_organization
from movements.models import StockMovement
from movements.serializers import StockMovementSerializer
from movements.services import validate_movement


class StockMovementViewSet(ModelViewSet):
    queryset = StockMovement.objects.select_related(
        "product", "source_warehouse", "destination_warehouse"
    ).all()
    serializer_class = StockMovementSerializer
    permission_classes = [IsAuthenticated, HasActiveOrganization, HasModulePermission]
    permission_module = "movements"
    filterset_fields = (
        "movement_type", "status", "product",
        "source_warehouse", "destination_warehouse",
    )
    search_fields = ("reference", "notes", "product__name", "product__sku")
    ordering_fields = ("created_at", "quantity", "movement_type", "status")

    def get_queryset(self):
        return for_current_organization(self.queryset, self.request)

    def perform_create(self, serializer):
        serializer.save(
            organization=self.request.organization,
            created_by_user_id=self.request.user.id,
        )

    @action(detail=True, methods=["post"])
    def validate(self, request, pk=None):
        movement = self.get_object()
        try:
            movement = validate_movement(
                movement.pk, validated_by_user_id=request.user.id
            )
        except DjangoValidationError as exc:
            detail = getattr(exc, "message_dict", None) or exc.messages
            raise ValidationError(detail) from exc
        return Response(self.get_serializer(movement).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        movement = self.get_object()
        if movement.status != StockMovement.Status.DRAFT:
            raise ValidationError(
                {"status": "Seul un mouvement en brouillon peut être annulé."}
            )
        movement.status = StockMovement.Status.CANCELLED
        movement.save(update_fields=("status",))
        return Response(self.get_serializer(movement).data, status=status.HTTP_200_OK)
