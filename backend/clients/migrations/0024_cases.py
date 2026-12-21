import django.db.models.deletion
import uuid
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('clients', '0022_renewals'),
    ]

    operations = [
        migrations.CreateModel(
            name='ServiceCase',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('organization_id', models.UUIDField(db_index=True)),
                ('account', models.CharField(blank=True, max_length=160)),
                ('kind', models.CharField(max_length=12)),
                ('received', models.DateField(db_index=True)),
                ('owner_id', models.UUIDField()),
                ('owner', models.CharField(max_length=150)),
                ('handler_id', models.UUIDField()),
                ('handler', models.CharField(max_length=150)),
                ('channel', models.CharField(max_length=80)),
                ('category', models.CharField(max_length=120)),
                ('subject', models.CharField(max_length=160)),
                ('description', models.TextField(max_length=5000)),
                ('priority', models.CharField(max_length=12)),
                ('department', models.CharField(max_length=20)),
                ('status', models.CharField(default='new', max_length=24)),
                ('response', models.TextField(blank=True, max_length=5000)),
                ('responded', models.DateField(null=True)),
                ('benefit', models.TextField(blank=True, max_length=1000)),
                ('decision', models.CharField(blank=True, max_length=20)),
                ('next_action', models.CharField(blank=True, max_length=500)),
                ('feedback', models.CharField(blank=True, max_length=16)),
                ('reminder', models.DateField(db_index=True, null=True)),
                ('history', models.JSONField(default=list)),
                ('version', models.PositiveIntegerField(default=1)),
                ('origin', models.OneToOneField(null=True, on_delete=django.db.models.deletion.PROTECT, related_name='complaint', to='clients.servicecase')),
                ('party', models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, to='clients.party')),
            ],
            options={
                'constraints': [models.CheckConstraint(condition=models.Q(models.Q(('kind', 'complaint'), ('status__in', ['new', 'ongoing', 'customer', 'department', 'resolved', 'unresolved'])), models.Q(('kind__in', ['request', 'suggestion']), ('origin', None), ('status__in', ['new', 'ongoing', 'waiting', 'done', 'refused', 'dropped'])), _connector='OR'), name='service_case_status_valid'), models.CheckConstraint(condition=models.Q(('party__isnull', False), ('account', ''), _connector='OR'), name='case_account_requires_party')],
            },
        ),
    ]
