"""Bounded immutable publication reads shared by local and service deployments."""
import json

from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError

from .runtime import model


def published_people():
    return model('ImportBatch').objects.filter(data_scope='operational', status='published',
        template__in=['physical', 'legal', 'accounts'], template_version=1, fixed_configuration_version=1)


def discovery(offset):
    batches = list(published_people().order_by('published_at', 'id')[offset:offset + 101])
    return {'batches': [{'batch_id': str(batch.pk), 'organization_id': str(batch.organization_id), 'template': batch.template} for batch in batches[:100]],
            'next_offset': offset + 100 if len(batches) > 100 else None}


def page(organization_id, batch_id, offset):
    batch = get_object_or_404(published_people(), pk=batch_id, organization_id=organization_id)
    snapshots = list(model('SourceSnapshot').objects.filter(row__batch=batch).select_related('row').order_by('row__number')[offset:offset + 21])
    rows = []
    for snapshot in snapshots[:20]:
        cells = snapshot.row.cells
        allowed = {'physical': ('2', '3', '4', '5', '12', '13', '15'), 'legal': ('2', '3', '4', '7', '8'), 'accounts': ('4', '5')}[batch.template]
        item = {'row_id': str(snapshot.row_id), 'source_id': snapshot.external_key,
                'cells': {key: cells[key] for key in allowed if key in cells},
                'normalized_dates': {key: value for key, value in snapshot.row.normalized_dates.items() if key == '9' and batch.template == 'physical'}}
        if len(json.dumps([*rows, item]).encode('utf-8')) > 48000:
            if not rows:
                raise ValidationError('Ligne trop volumineuse pour la synchronisation.')
            break
        rows.append(item)
    return {'batch_id': str(batch.pk), 'organization_id': str(batch.organization_id),
            'template': batch.template, 'source_as_of': batch.source_as_of, 'published_at': batch.published_at,
            'offset': offset, 'next_offset': offset + len(rows) if len(snapshots) > len(rows) else None, 'rows': rows}
