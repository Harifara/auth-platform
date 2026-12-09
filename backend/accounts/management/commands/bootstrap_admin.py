import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = (
        "Crée ou garantit le superadministrateur désigné par "
        "DJANGO_SUPERUSER_EMAIL et DJANGO_SUPERUSER_PASSWORD."
    )

    def handle(self, *args, **options):
        email = os.environ.get("DJANGO_SUPERUSER_EMAIL", "").strip()
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD", "")
        if not email or not password:
            self.stdout.write("bootstrap_admin : variables absentes, ignoré.")
            return

        User = get_user_model()
        user = User.objects.filter(email__iexact=email).first()

        if user is None:
            User.objects.create_superuser(email, password)
            self.stdout.write(
                self.style.SUCCESS(
                    f"bootstrap_admin : superadministrateur {email} créé."
                )
            )
            return

        # Promote the designated existing account without changing its password.
        user.is_staff = True
        user.is_superuser = True
        user.role = User.Role.ADMIN
        user.account_status = User.AccountStatus.APPROVED
        user.is_active = True
        user.is_email_verified = True
        user.save(
            update_fields=[
                "is_staff",
                "is_superuser",
                "role",
                "account_status",
                "is_active",
                "is_email_verified",
                "updated_at",
            ]
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"bootstrap_admin : compte {email} promu superadministrateur "
                "(mot de passe inchangé)."
            )
        )
