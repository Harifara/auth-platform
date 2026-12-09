import django.db.models.deletion
import uuid
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("organizations", "0001_initial"),
        ("products", "0002_product_expiry_tracking"),
        ("warehouses", "0001_initial"),
        ("inventory", "0001_initial"),
    ]
    operations = [
        migrations.CreateModel(
            name="StockBatch",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("batch_number", models.CharField(blank=True, max_length=100)),
                ("expiry_date", models.DateField(blank=True, db_index=True, null=True)),
                ("quantity_received", models.DecimalField(decimal_places=3, max_digits=14)),
                ("quantity_remaining", models.DecimalField(decimal_places=3, max_digits=14)),
                ("received_at", models.DateTimeField(auto_now_add=True)),
                ("organization", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="stock_batches", to="organizations.organization")),
                ("product", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="stock_batches", to="products.product")),
                ("warehouse", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="stock_batches", to="warehouses.warehouse")),
            ],
            options={"ordering": ["expiry_date", "received_at"]},
        ),
        migrations.AddConstraint(model_name="stockbatch", constraint=models.CheckConstraint(condition=models.Q(("quantity_received__gt", 0)), name="batch_received_positive")),
        migrations.AddConstraint(model_name="stockbatch", constraint=models.CheckConstraint(condition=models.Q(("quantity_remaining__gte", 0)), name="batch_remaining_non_negative")),
        migrations.AddIndex(model_name="stockbatch", index=models.Index(fields=["organization", "product", "warehouse", "expiry_date"], name="batch_fefo_lookup")),
    ]
