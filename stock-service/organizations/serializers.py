from rest_framework import serializers

from organizations.models import Organization


class OrganizationSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True)

    class Meta:
        model = Organization
        fields = (
            "id", "name", "slug", "email", "phone", "address",
            "is_active", "created_at",
        )
        read_only_fields = ("id", "is_active", "created_at")

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Le nom de l'organisation est obligatoire.")
        return value
