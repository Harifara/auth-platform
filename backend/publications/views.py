import uuid

from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsApprovedAccount
from .models import Publication
from .serializers import PublicationSerializer, PublicPublicationSerializer
from .storage import PublicationStorageError, upload_publication_image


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


class PublicationImageUploadView(APIView):
    permission_classes = [IsApprovedAccount]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        user = request.user
        if not user.is_superuser and (user.service_code != "publication" or not user.organization_id):
            raise PermissionDenied("Accès réservé au service Publication.")

        image = request.FILES.get("image")
        if not image:
            raise ValidationError({"image": "Sélectionnez une image."})
        if image.size > 10 * 1024 * 1024:
            raise ValidationError({"image": "Chaque image doit peser 10 Mo maximum."})

        allowed = {
            "image/jpeg": ("jpg", lambda data: data.startswith(b"\xff\xd8\xff")),
            "image/png": ("png", lambda data: data.startswith(b"\x89PNG\r\n\x1a\n")),
            "image/webp": ("webp", lambda data: data.startswith(b"RIFF") and data[8:12] == b"WEBP"),
        }
        spec = allowed.get(image.content_type)
        header = image.read(16)
        image.seek(0)
        if not spec or not spec[1](header):
            raise ValidationError({"image": "Format non accepté. Utilisez JPG, PNG ou WEBP."})

        organization_id = user.organization_id
        if user.is_superuser:
            organization_id = request.data.get("organization_id")
            if not organization_id:
                raise ValidationError({"organization_id": "Choisissez d'abord une organisation."})

        filename = f"{uuid.uuid4().hex}.{spec[0]}"
        try:
            path, url = upload_publication_image(
                str(organization_id), filename, image.content_type, image.read()
            )
        except PublicationStorageError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response({"path": path, "url": url}, status=status.HTTP_201_CREATED)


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
