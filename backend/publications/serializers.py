from rest_framework import serializers

from .models import Publication


class PublicationSerializer(serializers.ModelSerializer):
    media_blocks = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        allow_empty=True,
    )

    def validate_media_blocks(self, value):
        if len(value) > 30:
            raise serializers.ValidationError("Une publication peut contenir au maximum 30 blocs.")
        cleaned = []
        photo_count = 0
        positions = ("left", "center", "right", "top", "bottom", "overlay")
        overlay_positions = ("top-left", "top-center", "top-right", "center", "bottom-left", "bottom-center", "bottom-right")
        colors = ("light", "dark")
        backgrounds = ("none", "dark", "light", "green")
        for block in value:
            block_type = str(block.get("type", "image")).lower()
            if block_type in ("text", "quote"):
                text = str(block.get("text", block.get("caption", ""))).strip()
                if not text:
                    continue
                cleaned.append({
                    "type": block_type,
                    "heading": str(block.get("heading", "")).strip()[:180],
                    "text": text[:8000],
                    "attribution": str(block.get("attribution", "")).strip()[:300],
                    "align": str(block.get("align", "left")) if str(block.get("align", "left")) in ("left", "center", "right") else "left",
                })
                continue

            if block_type in ("gallery", "carousel", "mosaic") or isinstance(block.get("images"), list):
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
                    images.append({
                        "image_url": image_url,
                        "caption": str(image.get("caption", "")).strip()[:1000],
                    })
                photo_count += len(images)
                layout = str(block.get("layout", block_type))
                if layout not in ("grid", "carousel", "mosaic"):
                    layout = "carousel" if block_type == "carousel" else "mosaic" if block_type == "mosaic" else "grid"
                direction = str(block.get("direction", "ltr"))
                if direction not in ("ltr", "rtl"):
                    direction = "ltr"
                try:
                    columns = int(block.get("columns", 3))
                except (TypeError, ValueError):
                    columns = 3
                if columns not in (2, 3, 4):
                    columns = 3
                caption_position = str(block.get("caption_position", "bottom"))
                if caption_position not in positions:
                    caption_position = "bottom"
                cleaned.append({
                    "type": "carousel" if layout == "carousel" else "mosaic" if layout == "mosaic" else "gallery",
                    "layout": layout,
                    "images": images,
                    "caption": str(block.get("caption", "")).strip()[:2000],
                    "overlay_text": str(block.get("overlay_text", "")).strip()[:2000],
                    "overlay_position": str(block.get("overlay_position", "bottom-left")) if str(block.get("overlay_position", "bottom-left")) in overlay_positions else "bottom-left",
                    "overlay_color": str(block.get("overlay_color", "light")) if str(block.get("overlay_color", "light")) in colors else "light",
                    "overlay_background": str(block.get("overlay_background", "dark")) if str(block.get("overlay_background", "dark")) in backgrounds else "dark",
                    "overlay_x": max(0, min(100, int(block.get("overlay_x", 22)))) if str(block.get("overlay_x", 22)).lstrip("-").isdigit() else 22,
                    "overlay_y": max(0, min(100, int(block.get("overlay_y", 82)))) if str(block.get("overlay_y", 82)).lstrip("-").isdigit() else 82,
                    "columns": columns,
                    "direction": direction,
                    "autoplay": bool(block.get("autoplay", False)),
                    "image_size": str(block.get("image_size", "full")) if str(block.get("image_size", "full")) in ("small", "medium", "large", "full") else "full",
                    "image_position": str(block.get("image_position", "center")) if str(block.get("image_position", "center")) in ("left", "center", "right") else "center",
                    "caption_position": caption_position,
                })
                continue

            image_url = str(block.get("image_url", "")).strip()
            caption = str(block.get("caption", "")).strip()
            if not image_url and not caption and not block.get("overlay_text"):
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
            if caption_position not in positions:
                caption_position = "bottom"
            cleaned.append({
                "type": "image",
                "image_url": image_url,
                "caption": caption[:2000],
                "caption_position": caption_position,
                "image_size": image_size,
                "image_position": image_position,
                "overlay_text": str(block.get("overlay_text", "")).strip()[:2000],
                "overlay_position": str(block.get("overlay_position", "bottom-left")) if str(block.get("overlay_position", "bottom-left")) in overlay_positions else "bottom-left",
                "overlay_color": str(block.get("overlay_color", "light")) if str(block.get("overlay_color", "light")) in colors else "light",
                "overlay_background": str(block.get("overlay_background", "dark")) if str(block.get("overlay_background", "dark")) in backgrounds else "dark",
                "overlay_x": max(0, min(100, int(block.get("overlay_x", 22)))) if str(block.get("overlay_x", 22)).lstrip("-").isdigit() else 22,
                "overlay_y": max(0, min(100, int(block.get("overlay_y", 82)))) if str(block.get("overlay_y", 82)).lstrip("-").isdigit() else 82,
                "overlay_align": str(block.get("overlay_align", "left")) if str(block.get("overlay_align", "left")) in ("left", "center", "right") else "left",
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
