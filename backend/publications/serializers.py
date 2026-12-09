from rest_framework import serializers

from .models import Publication


class PublicationSerializer(serializers.ModelSerializer):
    media_blocks = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        allow_empty=True,
    )

    def validate_media_blocks(self, value):
        if len(value) > 20:
            raise serializers.ValidationError("Une publication peut contenir au maximum 20 photos.")
        cleaned = []
        for block in value:
            image_url = str(block.get("image_url", "")).strip()
            caption = str(block.get("caption", "")).strip()
            if not image_url and not caption:
                continue
            if image_url and not image_url.startswith(("https://", "http://")):
                raise serializers.ValidationError("Chaque photo doit avoir une URL HTTP ou HTTPS valide.")
            image_size = str(block.get("image_size", "large"))
            image_position = str(block.get("image_position", "center"))
            caption_position = str(block.get("caption_position", "bottom"))
            if image_size not in ("small", "medium", "large", "full"):
                image_size = "large"
            if image_position not in ("left", "center", "right"):
                image_position = "center"
            if caption_position not in ("left", "right", "top", "bottom"):
                caption_position = "bottom"
            cleaned.append({
                "image_url": image_url,
                "caption": caption[:2000],
                "image_size": image_size,
                "image_position": image_position,
                "caption_position": caption_position,
            })
        return cleaned

    class Meta:
        model = Publication
        fields = (
            "id", "organization_id", "organization_name", "title", "excerpt",
            "content", "image_url", "media_blocks", "category", "status", "published_at",
            "created_at", "updated_at",
        )
        read_only_fields = ("id", "organization_id", "published_at", "created_at", "updated_at")


class PublicPublicationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Publication
        fields = (
            "id", "organization_name", "title", "excerpt", "content",
            "image_url", "media_blocks", "category", "published_at",
        )
