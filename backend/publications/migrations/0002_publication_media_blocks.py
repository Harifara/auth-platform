from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("publications", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="publication",
            name="media_blocks",
            field=models.JSONField(blank=True, default=list),
        ),
    ]
