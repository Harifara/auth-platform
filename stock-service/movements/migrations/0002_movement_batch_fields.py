from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("movements", "0001_initial")]
    operations = [
        migrations.AddField(model_name="stockmovement", name="batch_number", field=models.CharField(blank=True, max_length=100)),
        migrations.AddField(model_name="stockmovement", name="expiry_date", field=models.DateField(blank=True, null=True)),
    ]
