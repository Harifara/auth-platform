import uuid
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("accounts", "0002_user_account_status")]

    operations = [
        migrations.AddField(
            model_name="user",
            name="organization_id",
            field=models.UUIDField(blank=True, db_index=True, null=True),
        ),
        migrations.AddField(
            model_name="user",
            name="service_code",
            field=models.CharField(
                blank=True,
                choices=[
                    ("stock", "Gestion de stock"),
                    ("finance", "Finance"),
                    ("hr", "Ressources humaines"),
                    ("administration", "Administration"),
                ],
                max_length=40,
            ),
        ),
    ]
