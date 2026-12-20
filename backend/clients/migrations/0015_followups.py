from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("clients", "0014_pipeline")]
    operations = [
        migrations.AddField(model_name=name, name="followups", field=models.JSONField(null=True))
        for name in ("prospect", "opportunity")
    ]
