from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("clients","0018_agenda")]
    operations = [
        migrations.AddField(model_name="interaction", name=name, field=models.JSONField(null=True))
        for name in ("visit","visit_history")
    ]
