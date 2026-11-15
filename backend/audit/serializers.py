from rest_framework import serializers

from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    action_label = serializers.CharField(source="get_action_display", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True, default="")

    class Meta:
        model = AuditLog
        fields = (
            "id", "created_at", "user", "user_name", "email", "action", "action_label",
            "success", "ip_address", "user_agent", "client", "metadata",
        )
