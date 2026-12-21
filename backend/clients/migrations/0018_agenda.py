from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("clients", "0015_followups")]
    operations = [
        migrations.AddField(model_name="appointment", name="party",
                            field=models.ForeignKey(null=True, on_delete=models.PROTECT, to="clients.party")),
        migrations.AddField(model_name="appointment", name="internal", field=models.BooleanField(null=True)),
        migrations.AddField(model_name="appointment", name="outcome", field=models.JSONField(null=True)),
    ]
