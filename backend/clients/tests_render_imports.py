from io import BytesIO
from unittest.mock import patch

from django.db import transaction
from django.test import TransactionTestCase, override_settings
from openpyxl import Workbook
from internal_api.client import ServiceUnavailable

from clients.models import Party, OperationalImportJob, OperationalPersonProjection, OperationalCompanyProjection, OperationalAccountProjection
from clients.operational_worker import run_once
from identity.models import RoleAssignment
from ingestion.models import ImportBatch, RuntimeState
from ingestion.templates import TEMPLATES
from testing.fixtures import SecurityFixtures, role


@override_settings(AICED_LOCAL_IMPORT_SYNC=True)
class RenderImportTests(SecurityFixtures, TransactionTestCase):
    def setUp(self):
        with transaction.atomic():
            SecurityFixtures.setUpTestData.__func__(type(self))
        super().setUp()
        permissions = ['imports.view', 'imports.upload', 'imports.approve', 'clients.view_financial']
        grant = role('synthetic-render-import', permissions)
        for member in [self.manager_m, self.reader_m]:
            RoleAssignment.objects.create(membership=member, role=grant, scope='organization')

    def upload(self, template='physical', key='SYNTH-RENDER-1', scope='operational'):
        book = Workbook(); sheet = book.active
        sheet.title = TEMPLATES[template]['sheet']
        sheet.append(TEMPLATES[template]['headers'])
        row = [None] * len(TEMPLATES[template]['headers'])
        if template == 'accounts':
            row[3], row[4] = 'SYNTH-RENDER-1', key
        else:
            row[1], row[2] = key, 'Synthetic Render Client'
        sheet.append(row)
        output = BytesIO(); book.save(output)
        self.login_as(self.reader)
        url = f'/api/imports/{self.org_a.pk}/upload/?template={template}&source_as_of=2026-01-01&snapshot_kind=partial&date_format=ISO&data_scope={scope}'
        response = self.client.post(url, output.getvalue(), content_type='application/octet-stream')
        self.assertEqual(response.status_code, 201, response.data)
        return ImportBatch.objects.get(pk=response.data['id'])

    def publish(self, batch):
        self.login_as(self.manager)
        response = self.client.post(f'/api/imports/{self.org_a.pk}/batches/{batch.pk}/publish/', {}, format='json')
        self.assertEqual(response.status_code, 200, response.data)

    def test_upload_publish_sync_client_count_and_replay(self):
        self.login_as(self.manager)
        before = self.client.get('/api/clients/').data['count']
        batch = self.upload()
        run_once()
        self.assertFalse(OperationalImportJob.objects.exists())
        # Uploader cannot approve their own batch.
        self.assertEqual(self.client.post(f'/api/imports/{self.org_a.pk}/batches/{batch.pk}/publish/', {}, format='json').status_code, 403)
        self.publish(batch)
        run_once(); run_once()
        job = OperationalImportJob.objects.get(batch_id=batch.pk)
        self.assertEqual((job.status, job.processed), ('complete', 1))
        self.assertEqual(self.client.get('/api/clients/').data['count'], before + 1)
        projection = OperationalPersonProjection.objects.get(batch_id=batch.pk)
        self.assertEqual(self.client.get(f'/api/clients/{projection.party_id}/').status_code, 200)
        self.assertEqual(OperationalPersonProjection.objects.count(), 1)

    def test_company_and_account_use_existing_mapping(self):
        for template, key in [('physical','SYNTH-RENDER-1'), ('legal','SYNTH-COMPANY'), ('accounts','SYNTH-ACCOUNT')]:
            batch = self.upload(template, key); self.publish(batch); run_once()
            self.assertEqual(OperationalImportJob.objects.get(batch_id=batch.pk).status, 'complete')
        self.assertEqual(OperationalCompanyProjection.objects.count(), 1)
        self.assertEqual(OperationalAccountProjection.objects.get().party_id, OperationalPersonProjection.objects.get().party_id)

    def test_status_and_clients_are_scoped_and_require_import_rights(self):
        batch = self.upload(); self.publish(batch); run_once()
        url = f'/api/clients/operational-import-jobs/{batch.pk}/?organization_id={self.org_a.pk}'
        self.assertEqual(self.client.get(url).status_code, 200)
        self.assertIn(self.client.get(url.replace(str(self.org_a.pk), str(self.org_b.pk))).status_code, (403,404))
        self.login_as(self.it)
        self.assertEqual(self.client.get(url).status_code, 403)
        self.assertEqual(self.client.get('/api/clients/').status_code, 403)

    def test_synthetic_batches_are_not_reclassified_or_synchronized(self):
        batch = self.upload(scope='synthetic'); self.publish(batch); run_once()
        self.assertFalse(OperationalImportJob.objects.exists())

    def test_frozen_import_gate_prevents_projection(self):
        batch = self.upload(); self.publish(batch)
        RuntimeState.objects.update_or_create(pk=1, defaults={'mode':'frozen'})
        with self.assertRaises(ServiceUnavailable):
            run_once()
        self.assertFalse(OperationalPersonProjection.objects.exists())

    def test_audit_failure_rolls_back_page_and_retry_recovers(self):
        batch = self.upload(); self.publish(batch)
        with patch('clients.operational_imports.record', side_effect=RuntimeError('test audit failure')):
            run_once()
        self.assertFalse(OperationalPersonProjection.objects.exists())
        self.assertEqual(OperationalImportJob.objects.get(batch_id=batch.pk).processed, 0)
        run_once()
        self.assertEqual(OperationalImportJob.objects.get(batch_id=batch.pk).status, 'complete')
