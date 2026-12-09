from django.utils import timezone
from rest_framework import generics
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny

from accounts.permissions import IsApprovedAccount
from .models import Publication
from .serializers import PublicationSerializer, PublicPublicationSerializer


class PublicPublicationListView(generics.ListAPIView):
    serializer_class = PublicPublicationSerializer
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_queryset(self):
        return Publication.objects.filter(
            status=Publication.Status.PUBLISHED,
            published_at__lte=timezone.now(),
        ).order_by("-published_at")


class PublicationManagementListCreateView(generics.ListCreateAPIView):
    serializer_class = PublicationSerializer
    permission_classes = [IsApprovedAccount]

    def _check_service(self):
        user = self.request.user
        if not user.is_superuser and (user.service_code != "publication" or not user.organization_id):
            raise PermissionDenied("Accès réservé au service Publication.")

    def get_queryset(self):
        self._check_service()
        queryset = Publication.objects.select_related("created_by")
        if not self.request.user.is_superuser:
            queryset = queryset.filter(organization_id=self.request.user.organization_id)
        return queryset

    def perform_create(self, serializer):
        self._check_service()
        user = self.request.user
        organization_id = user.organization_id
        if user.is_superuser:
            organization_id = self.request.data.get("organization_id")
            if not organization_id:
                raise ValidationError({"organization_id": "Choisissez une organisation."})
        serializer.save(organization_id=organization_id, created_by=user)


class PublicationManagementDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PublicationSerializer
    permission_classes = [IsApprovedAccount]
    lookup_field = "id"

    def get_queryset(self):
        user = self.request.user
        if not user.is_superuser and (user.service_code != "publication" or not user.organization_id):
            raise PermissionDenied("Accès réservé au service Publication.")
        queryset = Publication.objects.all()
        if not user.is_superuser:
            queryset = queryset.filter(organization_id=user.organization_id)
        return queryset


class PublicPublicationDetailView(generics.RetrieveAPIView):
    serializer_class = PublicPublicationSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    lookup_field = "id"

    def get_queryset(self):
        return Publication.objects.filter(
            status=Publication.Status.PUBLISHED,
            published_at__lte=timezone.now(),
        )
