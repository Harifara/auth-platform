from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("products", "0001_initial")]
    operations = [
        migrations.AddField(
            model_name="product", name="product_type",
            field=models.CharField(choices=[("consumable", "Consommable"), ("durable", "Non consommable")], default="durable", max_length=20),
        ),
        migrations.AddField(
            model_name="product", name="track_expiry",
            field=models.BooleanField(default=False),
        ),
    ]
