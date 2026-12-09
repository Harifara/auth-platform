import uuid

from django.core.exceptions import ValidationError
from django.db import models


class Membership(models.Model):

    class Status(models.TextChoices):
        INVITED = "invited", "Invité"
        ACTIVE = "active", "Actif"
        SUSPENDED = "suspended", "Suspendu"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="memberships",
    )

    user_id = models.UUIDField(db_index=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
    )

    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-joined_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "user_id"],
                name="unique_org_user_membership",
            )
        ]

    def __str__(self):
        return f"{self.user_id} - {self.organization.name}"


class Permission(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="permissions",
    )

    code = models.CharField(max_length=120)
    name = models.CharField(max_length=150)
    module = models.CharField(max_length=80)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["module", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "code"],
                name="unique_permission_code_per_org",
            )
        ]

    def __str__(self):
        return f"{self.organization.name} - {self.code}"


class Role(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    organization = models.ForeignKey(
        "organizations.Organization",
        on_delete=models.CASCADE,
        related_name="roles",
    )

    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)

    permissions = models.ManyToManyField(
    Permission,
    through="RolePermission",
    blank=True,
    related_name="roles",
)

    is_active = models.BooleanField(default=True)
    is_system = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "name"],
                name="unique_role_name_per_org",
            )
        ]

    def __str__(self):
        return f"{self.name} - {self.organization.name}"


class MembershipRole(models.Model):
    membership = models.ForeignKey(
        Membership,
        on_delete=models.CASCADE,
        related_name="assigned_roles",
    )

    role = models.ForeignKey(
        Role,
        on_delete=models.CASCADE,
        related_name="assigned_members",
    )

    assigned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["membership", "role"],
                name="unique_membership_role",
            )
        ]

    def clean(self):
        if (
            self.membership_id
            and self.role_id
            and self.membership.organization_id != self.role.organization_id
        ):
            raise ValidationError(
                "Le rôle et le membre doivent appartenir à la même organisation."
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.membership.user_id} - {self.role.name}"

class RolePermission(models.Model):
    role = models.ForeignKey(
        Role,
        on_delete=models.CASCADE,
        related_name="permission_links",
    )

    permission = models.ForeignKey(
        Permission,
        on_delete=models.CASCADE,
        related_name="role_links",
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["role", "permission"],
                name="unique_role_permission",
            )
        ]

    def clean(self):
        if (
            self.role_id
            and self.permission_id
            and self.role.organization_id != self.permission.organization_id
        ):
            raise ValidationError(
                "Le rôle et la permission doivent appartenir à la même organisation."
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.role.name} - {self.permission.code}"