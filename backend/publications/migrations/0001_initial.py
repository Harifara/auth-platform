import uuid

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Publication",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("organization_id", models.UUIDField(db_index=True)),
                ("organization_name", models.CharField(max_length=180)),
                ("title", models.CharField(max_length=180)),
                ("excerpt", models.CharField(blank=True, max_length=320)),
                ("content", models.TextField()),
                ("image_url", models.URLField(blank=True, max_length=1000)),
                ("category", models.CharField(blank=True, max_length=80)),
                ("status", models.CharField(choices=[("draft", "Brouillon"), ("published", "Publié"), ("archived", "Archivé")], db_index=True, default="draft", max_length=12)),
                ("published_at", models.DateTimeField(blank=True, db_index=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("created_by", models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="publications_created", to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-published_at", "-created_at"]},
        ),
        migrations.AddIndex(
            model_name="publication",
            index=models.Index(fields=["organization_id", "status", "-published_at"], name="publications_org_status_pub_idx"),
        ),
    ]
