from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0004_user_avatar"),
    ]

    operations = [
        migrations.AlterField(
            model_name="user",
            name="service_code",
            field=models.CharField(
                blank=True,
                choices=[
                    ("stock", "Gestion de stock"),
                    ("finance", "Finance"),
                    ("hr", "Ressources humaines"),
                    ("administration", "Administration"),
                    ("publication", "Publication"),
                ],
                max_length=40,
            ),
        ),
    ]
