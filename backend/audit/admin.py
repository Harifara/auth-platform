from django.contrib import admin

from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = (
        "created_at",
        "email",
        "action",
        "success",
        "ip_address",
        "client",
    )

    list_filter = ("action", "success", "client")
    search_fields = ("email", "ip_address")
    date_hierarchy = "created_at"

    def _is_superadmin(self, request):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_superuser
        )

    def has_module_permission(self, request):
        return self._is_superadmin(request)

    def has_view_permission(self, request, obj=None):
        return self._is_superadmin(request)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
