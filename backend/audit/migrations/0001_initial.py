import uuid

import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="AuditLog",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(db_index=True, default=django.utils.timezone.now, editable=False)),
                ("email", models.CharField(blank=True, max_length=254)),
                ("action", models.CharField(choices=[
                    ("register", "Inscription"),
                    ("login_success", "Connexion réussie"),
                    ("login_failed", "Connexion échouée"),
                    ("logout", "Déconnexion"),
                    ("password_change", "Changement de mot de passe"),
                    ("password_reset_request", "Demande de réinitialisation"),
                    ("password_reset_confirm", "Réinitialisation du mot de passe"),
                    ("email_verified", "Email confirmé"),
                    ("profile_update", "Modification du profil"),
                    ("audit_export", "Export du journal d'audit"),
                ], db_index=True, max_length=60)),
                ("success", models.BooleanField(default=True)),
                ("ip_address", models.GenericIPAddressField(blank=True, null=True)),
                ("user_agent", models.CharField(blank=True, max_length=300)),
                ("client", models.CharField(blank=True, max_length=20)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("user", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="audit_logs", to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]
