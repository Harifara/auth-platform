import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Crée l'administrateur initial (DJANGO_SUPERUSER_EMAIL / DJANGO_SUPERUSER_PASSWORD) s'il n'existe pas."

    def handle(self, *args, **options):
        email = os.environ.get("DJANGO_SUPERUSER_EMAIL", "").strip()
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD", "")
        if not email or not password:
            self.stdout.write("bootstrap_admin : variables absentes, ignoré.")
            return
        User = get_user_model()
        if User.objects.filter(email__iexact=email).exists():
            self.stdout.write("bootstrap_admin : l'administrateur existe déjà.")
            return
        User.objects.create_superuser(email, password)
        self.stdout.write(f"bootstrap_admin : administrateur {email} créé.")
