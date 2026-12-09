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
            raise serializers.ValidationError("Une publication peut contenir au maximum 20 blocs de médias.")
        cleaned = []
        photo_count = 0
        for block in value:
            block_type = str(block.get("type", "image")).lower()
            if block_type in ("gallery", "carousel"):
                raw_images = block.get("images", [])
                if not isinstance(raw_images, list) or not raw_images:
                    raise serializers.ValidationError("Une galerie doit contenir au moins une photo.")
                images = []
                for image in raw_images:
                    if not isinstance(image, dict):
                        raise serializers.ValidationError("Format de photo invalide dans la galerie.")
                    image_url = str(image.get("image_url", "")).strip()
                    if not image_url or not image_url.startswith(("https://", "http://")):
                        raise serializers.ValidationError("Chaque photo doit avoir une URL HTTP ou HTTPS valide.")
                    images.append({"image_url": image_url, "caption": str(image.get("caption", "")).strip()[:1000]})
                photo_count += len(images)
                layout = "carousel" if block_type == "carousel" or block.get("layout") == "carousel" else "grid"
                direction = str(block.get("direction", "ltr"))
                if direction not in ("ltr", "rtl"):
                    direction = "ltr"
                try:
                    columns = int(block.get("columns", 3))
                except (TypeError, ValueError):
                    columns = 3
                if columns not in (2, 3, 4):
                    columns = 3
                cleaned.append({
                    "type": "carousel" if layout == "carousel" else "gallery",
                    "layout": layout,
                    "images": images,
                    "caption": str(block.get("caption", "")).strip()[:2000],
                    "columns": columns,
                    "direction": direction,
                    "autoplay": bool(block.get("autoplay", False)),
                    "image_size": str(block.get("image_size", "full")) if str(block.get("image_size", "full")) in ("small", "medium", "large", "full") else "full",
                    "image_position": str(block.get("image_position", "center")) if str(block.get("image_position", "center")) in ("left", "center", "right") else "center",
                    "caption_position": str(block.get("caption_position", "bottom")) if str(block.get("caption_position", "bottom")) in ("left", "right", "top", "bottom") else "bottom",
                })
            else:
                image_url = str(block.get("image_url", "")).strip()
                caption = str(block.get("caption", "")).strip()
                if not image_url and not caption:
                    continue
                if image_url and not image_url.startswith(("https://", "http://")):
                    raise serializers.ValidationError("Chaque photo doit avoir une URL HTTP ou HTTPS valide.")
                photo_count += 1 if image_url else 0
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
                    "type": "image", "image_url": image_url, "caption": caption[:2000],
                    "image_size": image_size, "image_position": image_position,
                    "caption_position": caption_position,
                })
        if photo_count > 20:
            raise serializers.ValidationError("Une publication peut contenir au maximum 20 photos.")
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
