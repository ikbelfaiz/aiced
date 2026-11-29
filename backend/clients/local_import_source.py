"""Explicit single-database adapter, never an automatic fallback for RPC errors."""
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import transaction


def check_configuration():
    if (not getattr(settings, 'AICED_LOCAL_IMPORT_SYNC', False)
            or getattr(settings, 'IAM_REMOTE', False) or getattr(settings, 'IAM_OWNED', False)
            or getattr(settings, 'IMPORT_MODEL_APP', 'ingestion') != 'ingestion'):
        raise ImproperlyConfigured('La synchronisation locale exige le déploiement à base unique.')


class LocalImportSource:
    def __init__(self):
        check_configuration()

    @transaction.atomic
    def post(self, path, data):
        from core.import_gate import admit
        from ingestion.operational_reader import discovery, page
        check_configuration()
        admit(lock=True)
        if path == '/internal/v1/operational-person/discovery':
            return discovery(data['offset'])
        if path == '/internal/v1/operational-person/page':
            return page(data['organization_id'], data['batch_id'], data['offset'])
        raise ValueError('Unsupported local publication read')
