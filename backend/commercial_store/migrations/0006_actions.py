import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('commercial_store', '0005_followups'),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name='campaigndraft',
            name='campaign_draft_only',
        ),
        migrations.AddField(
            model_name='campaigndraft',
            name='category',
            field=models.CharField(blank=True, max_length=100),
        ),
        migrations.AddField(
            model_name='campaigndraft',
            name='history',
            field=models.JSONField(default=list),
        ),
        migrations.AddField(
            model_name='campaigndraft',
            name='kind',
            field=models.CharField(default='campaign', max_length=10),
        ),
        migrations.AddField(
            model_name='campaigndraft',
            name='objective',
            field=models.CharField(blank=True, max_length=500),
        ),
        migrations.AddField(
            model_name='campaigndraft',
            name='parent',
            field=models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, related_name='actions', to='commercial_store.campaigndraft'),
        ),
        migrations.AlterField(
            model_name='campaigndraft',
            name='status',
            field=models.CharField(default='planned', editable=False, max_length=12),
        ),
        migrations.AddConstraint(
            model_name='campaigndraft',
            constraint=models.CheckConstraint(condition=models.Q(('status__in', ['draft', 'planned', 'ongoing', 'completed', 'cancelled'])), name='campaign_status_valid'),
        ),
        migrations.AddConstraint(
            model_name='campaigndraft',
            constraint=models.CheckConstraint(condition=models.Q(models.Q(('kind', 'campaign'), ('parent', None)), models.Q(('kind', 'action'), models.Q(('status', 'draft'), _negated=True)), _connector='OR'), name='campaign_parent_valid'),
        ),
    ]
