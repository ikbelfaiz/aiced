from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("commercial_store", "0004_pipeline")]
    operations = [
        migrations.AddField(model_name="opportunity", name="followups", field=models.JSONField(null=True))
    ]
