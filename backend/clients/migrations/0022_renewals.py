import django.db.models.deletion
import django.db.models.functions.text
import uuid
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('clients', '0020_visits'),
    ]

    operations = [
        migrations.CreateModel(
            name='Renewal',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('reference', models.CharField(max_length=100)),
                ('product', models.CharField(max_length=160)),
                ('owner_id', models.UUIDField()),
                ('owner', models.CharField(max_length=150)),
                ('due', models.DateField(db_index=True)),
                ('reminder', models.DateField(db_index=True)),
                ('outcome', models.CharField(blank=True, max_length=12)),
                ('effective', models.DateField(null=True)),
                ('history', models.JSONField(default=list)),
                ('version', models.PositiveIntegerField(default=1)),
                ('account', models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, to='clients.financialaccount')),
                ('operational', models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, to='clients.operationalaccountprojection')),
                ('party', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, to='clients.party')),
            ],
            options={
                'constraints': [models.UniqueConstraint(models.F('party'), django.db.models.functions.text.Lower('reference'), name='renewal_reference_unique'), models.CheckConstraint(condition=models.Q(('account', None), ('operational', None), _connector='OR'), name='renewal_single_account'), models.CheckConstraint(condition=models.Q(models.Q(('effective__isnull', False), ('outcome', 'renewed')), models.Q(('effective__isnull', True), ('outcome__in', ['', 'declined'])), _connector='OR'), name='renewal_outcome_valid')],
            },
        ),
    ]
