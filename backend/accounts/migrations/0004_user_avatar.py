from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("accounts", "0003_user_organization_service")]

    operations = [
        migrations.AddField(
            model_name="user",
            name="avatar_url",
            field=models.URLField(blank=True, max_length=600),
        ),
        migrations.AddField(
            model_name="user",
            name="avatar_path",
            field=models.CharField(blank=True, max_length=300),
        ),
    ]
