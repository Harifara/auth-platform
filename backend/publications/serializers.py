from rest_framework import serializers

from .models import Publication


class PublicationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Publication
        fields = (
            "id", "organization_id", "organization_name", "title", "excerpt",
            "content", "image_url", "category", "status", "published_at",
            "created_at", "updated_at",
        )
        read_only_fields = ("id", "organization_id", "published_at", "created_at", "updated_at")


class PublicPublicationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Publication
        fields = (
            "id", "organization_name", "title", "excerpt", "content",
            "image_url", "category", "published_at",
        )
