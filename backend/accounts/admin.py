from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("-date_joined",)

    list_display = (
        "email",
        "full_name",
        "role",
        "account_status",
        "is_active",
        "is_email_verified",
    )

    list_filter = (
        "role",
        "account_status",
        "is_active",
        "is_staff",
        "is_email_verified",
    )

    search_fields = ("email", "full_name", "phone")

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        (
            "Profil",
            {
                "fields": (
                    "full_name",
                    "phone",
                    "role",
                    "account_status",
                    "is_email_verified",
                )
            },
        ),
        (
            "Permissions",
            {
                "fields": (
                    "is_active",
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )

    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "password1", "password2"),
            },
        ),
    )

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
        return self._is_superadmin(request)

    def has_change_permission(self, request, obj=None):
        return self._is_superadmin(request)

    def has_delete_permission(self, request, obj=None):
        return self._is_superadmin(request)
