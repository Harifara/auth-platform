
import uuid

from django.contrib.auth.models import (
    AbstractBaseUser,
    BaseUserManager,
    PermissionsMixin,
)
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError("L'email est obligatoire.")

        user = self.model(
            email=email.strip().lower(),
            **extra,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        extra.setdefault("role", User.Role.ADMIN)
        extra.setdefault("is_email_verified", True)
        extra.setdefault(
            "account_status",
            User.AccountStatus.APPROVED,
        )

        if extra.get("is_staff") is not True:
            raise ValueError("Un super administrateur doit être staff.")

        if extra.get("is_superuser") is not True:
            raise ValueError("Le compte doit être super administrateur.")

        return self._create_user(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):

    class Role(models.TextChoices):
        USER = "user", "Utilisateur"
        MANAGER = "manager", "Gestionnaire"
        ADMIN = "admin", "Administrateur"

    class AccountStatus(models.TextChoices):
        PENDING = "pending", "En attente"
        APPROVED = "approved", "Approuvé"
        REJECTED = "rejected", "Refusé"
        SUSPENDED = "suspended", "Suspendu"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    avatar_url = models.URLField(max_length=600, blank=True)
    avatar_path = models.CharField(max_length=300, blank=True)

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.USER,
    )

    organization_id = models.UUIDField(null=True, blank=True, db_index=True)
    service_code = models.CharField(
        max_length=40,
        blank=True,
        choices=(
            ("stock", "Gestion de stock"),
            ("finance", "Finance"),
            ("hr", "Ressources humaines"),
            ("administration", "Administration"),
            ("publication", "Publication"),
        ),
    )

    account_status = models.CharField(
        max_length=20,
        choices=AccountStatus.choices,
        default=AccountStatus.APPROVED,
        db_index=True,
    )

    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_email_verified = models.BooleanField(default=False)

    date_joined = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    class Meta:
        ordering = ["-date_joined"]

    def __str__(self):
        return self.email
