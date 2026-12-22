"""S6 preparation regressions; all rows are synthetic and test-DB-only."""

from unittest.mock import patch
from dataclasses import replace
from decimal import Decimal
from datetime import timedelta, timezone as utc
from django.utils import timezone
from django.test import TestCase
from django.http import Http404
from rest_framework.exceptions import ValidationError
from audit.models import AuditEvent, AuditOutbox
from clients.models import Opportunity
from clients.workspace import save_activity
from commercial.contracts import OpportunityInput
from commercial.lifecycle import VerifiedCompletion, apply_verified_completion
from commercial.services import save_opportunity
from identity.models import RoleAssignment
from testing.fixtures import SecurityFixtures, role


class CommercialBoundaryTests(SecurityFixtures, TestCase):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        commercial = role(
            "synthetic-commercial", ["opportunities.view", "opportunities.manage"]
        )
        RoleAssignment.objects.create(
            membership=cls.reader_m, role=commercial, scope="assigned"
        )

    def test_opportunity_retry_preserves_version_and_audit(self):
        from uuid import uuid4
        from core.create_retry import RetryConflict
        data = dict(title="Synthetic", amount="12.5", retry_id=str(uuid4()))
        first = save_opportunity(self.reader,self.own.pk,data)
        again = save_opportunity(self.reader,self.own.pk,data)
        self.assertEqual((again.pk,again.version),(first.pk,1))
        self.assertEqual(AuditEvent.objects.filter(target_id=first.pk,action="clients.opportunities_saved").count(),1)
        with self.assertRaises(RetryConflict):
            save_opportunity(self.reader,self.own.pk,dict(data,title="Changed"))
        with self.assertRaises(ValidationError):
            save_opportunity(self.reader,self.own.pk,dict(data,version=1),first.pk)
        with self.assertRaises(Http404):
            save_opportunity(self.reader,self.other_org_hidden.pk,data)

    def test_local_dispatch_preserves_decimal_version_and_audit(self):
        item = save_activity(
            self.reader,
            self.own.pk,
            "opportunities",
            {"title": "Synthetic", "amount": "123.456"},
        )
        self.assertEqual(str(item.amount), "123.456")
        event = AuditEvent.objects.get(
            target_id=item.pk, action="clients.opportunities_saved"
        )
        self.assertTrue(AuditOutbox.objects.filter(event=event).exists())
        with self.assertRaises(ValidationError):
            save_opportunity(self.reader, self.own.pk, {"version": 1, "status": "won"}, item.pk)
        updated = save_opportunity(self.reader, self.own.pk, {
            "version": 1, "stage": "lost", "loss_reason": "Projet annulé"
        }, item.pk)
        self.assertEqual(updated.version, 2)
        self.assertEqual(updated.status, "lost")
        self.assertIsNotNone(updated.closed_on)
        self.assertEqual([row["stage"] for row in updated.transitions], ["identified", "lost"])

    def test_pipeline_scope_history_and_evidence(self):
        item = save_opportunity(self.reader, self.own.pk, {"title": "Test", "stage": "proposal"})
        self.assertEqual(item.owner_id, self.reader.pk)
        for fields in [{"stage": "won"}, {"status": "lost"}, {"stage": "lost", "loss_reason": " "},
                       {"stage": "proposal", "status": "lost"}, {"actual_amount": "12.345"},
                       {"owner_id": str(self.other.pk)}, {"transitions": []}, {"completion_reference": "fake"}]:
            with self.assertRaises(ValidationError):
                save_opportunity(self.reader, self.own.pk, {"version": 1, **fields}, item.pk)
        with self.assertRaises(Http404):
            save_opportunity(self.reader, self.other_org_hidden.pk, {"version": 1, "stage": "pending"}, item.pk)
        item.refresh_from_db()
        self.assertEqual(item.version, 1)
        self.assertEqual(len(item.transitions), 1)

    def test_cross_client_and_cross_organization_denied(self):
        for party in (self.same_org_hidden, self.other_org_hidden):
            with self.assertRaises(Http404):
                save_opportunity(self.reader, party.pk, {"title": "Synthetic"})
        self.assertFalse(Opportunity.objects.exists())

    def test_outcome_closes_only_explicitly_linked_followups(self):
        def make_item():
            item = save_opportunity(self.reader, self.own.pk, {"title": "Test"})
            for kind in ("opportunity", "other"):
                item = save_opportunity(self.reader, self.own.pk, {
                    "version": item.version, "followup": dict(action="create", kind=kind,
                    objective="Test", due="2027-01-01", owner="parent"),
                }, item.pk)
            return item
        first, second = make_item(), make_item()
        first = save_opportunity(self.reader, self.own.pk, {
            "version": first.version, "stage":"lost", "loss_reason":"Test",
        }, first.pk)
        self.assertEqual([t["state"] for t in first.followups], ["cancelled", "pending"])
        second.refresh_from_db()
        self.assertEqual([t["state"] for t in second.followups], ["pending", "pending"])
        receipt = VerifiedCompletion(self.own.pk, second.pk, "synthetic-b04", timezone.now(), None)
        apply_verified_completion(second, receipt, self.reader)
        self.assertEqual([t["state"] for t in second.followups], ["completed", "pending"])

    def test_verified_completion_applies_only_once_to_one_opportunity(self):
        first, second = [
            save_opportunity(self.reader, self.own.pk, {"title": title, "amount": "123.456"})
            for title in ("Test A", "Test B")
        ]
        receipt = VerifiedCompletion(self.own.pk, first.pk, "synthetic-1", timezone.now(), Decimal("99.999"))
        with self.assertRaises(ValidationError):
            apply_verified_completion(second, receipt, self.reader)
        with self.assertRaises(ValidationError):
            apply_verified_completion(first, replace(receipt, party_id=self.other_org_hidden.pk), self.reader)
        self.assertTrue(apply_verified_completion(first, receipt, self.reader))
        first.save()
        first.refresh_from_db()
        self.assertFalse(apply_verified_completion(first, receipt, self.reader))
        equivalent = receipt.effective_at.astimezone(utc(timedelta(hours=1)))
        self.assertFalse(apply_verified_completion(first, replace(receipt,effective_at=equivalent), self.reader))
        with self.assertRaises(ValidationError):
            apply_verified_completion(first, replace(receipt,effective_at=receipt.effective_at-timedelta(microseconds=1)), self.reader)
        self.assertEqual((first.status, first.amount, first.actual_amount), ("won", Decimal("123.456"), Decimal("99.999")))
        self.assertEqual(second.status, "open")
        self.assertEqual(len(first.transitions), 2)
        with self.assertRaises(ValidationError):
            apply_verified_completion(first, replace(receipt, actual_amount=Decimal("100")), self.reader)

    def test_required_audit_failure_rolls_back_opportunity(self):
        with patch(
            "commercial.services.record",
            side_effect=RuntimeError("synthetic audit failure"),
        ):
            with self.assertRaises(RuntimeError):
                save_opportunity(self.reader, self.own.pk, {"title": "Synthetic"})
        self.assertFalse(Opportunity.objects.exists())

    def test_author_and_party_cannot_be_injected(self):
        for field in ("author_id", "party_id", "organization_id"):
            data = OpportunityInput(
                data={"title": "Synthetic", field: str(self.other.pk)}
            )
            self.assertFalse(data.is_valid(), field)
        self.assertFalse(
            OpportunityInput(data={"title": "Synthetic", "amount": "-1"}).is_valid()
        )

    def test_unknown_activity_does_not_create_opportunity(self):
        with self.assertRaises(ValidationError):
            save_activity(self.reader, self.own.pk, "arbitrary", {"title": "Synthetic"})
        self.assertFalse(Opportunity.objects.exists())

    def test_update_audit_failure_preserves_old_value_and_version(self):
        item = save_opportunity(self.reader, self.own.pk, {"title": "Synthetic"})
        with patch(
            "commercial.services.record",
            side_effect=RuntimeError("synthetic audit failure"),
        ):
            with self.assertRaises(RuntimeError):
                save_opportunity(
                    self.reader,
                    self.own.pk,
                    {"version": 1, "title": "Changed"},
                    item.pk,
                )
        item.refresh_from_db()
        self.assertEqual(item.title, "Synthetic")
        self.assertEqual(item.version, 1)

    def test_stale_version_does_not_overwrite(self):
        from clients.workspace import Conflict

        item = save_opportunity(self.reader, self.own.pk, {"title": "Synthetic"})
        with self.assertRaises(Conflict):
            save_opportunity(
                self.reader, self.own.pk, {"version": 99, "title": "Changed"}, item.pk
            )
        item.refresh_from_db()
        self.assertEqual(item.title, "Synthetic")
        self.assertEqual(item.version, 1)
