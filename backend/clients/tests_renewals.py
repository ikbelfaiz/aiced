from django.test import TestCase
from django.utils import timezone
from unittest.mock import patch
from datetime import date
from identity.models import RoleAssignment
from testing import fixtures
from .models import FinancialAccount


class RenewalTests(TestCase):
    setUp = fixtures.SecurityFixtures.setUp
    login_as = fixtures.SecurityFixtures.login_as
    url = "/api/clients/renewals/"

    @classmethod
    def setUpTestData(cls):
        fixtures.SecurityFixtures.setUpTestData.__func__(cls)
        cls.grant = RoleAssignment.objects.create(membership=cls.reader_m, role=cls.finance_role, scope="assigned")
        cls.account = FinancialAccount.objects.create(party=cls.own, source="TEST", external_id="TEST",
            source_as_of=timezone.now(), product_label="CEA")

    def add(self, **extra):
        data = dict(party_id=str(self.own.pk), reference="TEST", product="Synthétique", due="2025-03-01")
        return self.client.post(self.url, data | extra, format="json")

    def change(self, row, **extra):
        return self.client.patch(self.url+row["id"]+"/", {"version":row["version"], **extra}, format="json")

    def test_scope_precedes_totals_and_writes(self):
        self.assertEqual(self.client.get(self.url).status_code,403)
        self.login_as(self.reader)
        for hidden in [self.same_org_hidden,self.other_org_hidden]:
            self.assertEqual(self.add(party_id=str(hidden.pk)).status_code,404)
        row = self.add().json()
        self.login_as(self.manager)
        self.assertEqual(self.add(party_id=str(self.same_org_hidden.pk)).status_code,201)
        self.login_as(self.reader)
        self.assertEqual(self.client.get(self.url).json()["cohort"]["due"],1)
        self.own.assigned_to = self.other_m
        self.own.save()
        self.assertEqual(self.client.get(self.url).json()["count"],0)
        self.assertEqual(self.change(row, action="edit", due="2025-04-01").status_code,404)
        self.grant.is_active=False
        self.grant.save()
        for actor in [self.reader,self.it]:
            self.login_as(actor)
            self.assertEqual(self.client.get(self.url).status_code,403)
            self.assertIn(self.add().status_code,[403,404])

    def test_explicit_cohort_and_linked_reminders(self):
        self.login_as(self.reader)
        period=self.url+"?date_from=2025-03-01&date_to=2025-03-31"
        self.assertIsNone(self.client.get(period).json()["cohort"]["rate"])
        first=self.add(account_id=str(self.account.pk)).json()
        self.assertEqual(first["status"],"late")
        self.assertEqual(self.add(reference="test").status_code,400)
        second=self.add(reference="SECOND",due="2025-03-31").json()
        third=self.add(reference="THIRD",due="2099-04-01").json()
        self.assertEqual(third["status"],"planned")
        self.assertEqual(self.change(first,action="renew",effective="2099-03-01").status_code,400)
        updated=self.change(first,action="renew",effective="2025-04-02").json()
        self.assertEqual(updated["status"],"renewed")
        self.assertEqual(updated["reminder_state"],"completed")
        self.assertEqual(self.change(first,action="renew",effective="2025-04-02").status_code,409)
        self.assertEqual(self.change(updated,action="edit",due="2025-04-10").status_code,400)
        pending=self.client.get(self.url+"?due_only=true").json()
        self.assertEqual([r["id"] for r in pending["results"]],[second["id"]])
        self.assertEqual(pending["cohort"]["due"],3)
        self.assertEqual(self.change(second,action="decline",reason="Test").json()["reminder_state"],"cancelled")
        report=self.client.get(period+"&page_size=1").json()
        self.assertEqual(report["count"],2)
        self.assertEqual(report["cohort"],dict(due=2,renewed=1,rate=50))
        remaining=self.client.get(self.url+"?archive=false").json()
        self.assertEqual([r["id"] for r in remaining["results"]],[third["id"]])

    def test_reschedule_is_separate_from_contract_and_account_is_scoped(self):
        self.login_as(self.reader)
        self.assertEqual(self.add(account_id=str(self.own.pk)).status_code,404)
        self.assertEqual(self.add(owner_id=str(self.other.pk)).status_code,400)
        self.assertEqual(self.add(owner="party").json()["owner"],self.reader.username)
        row=self.client.get(self.url).json()["results"][0]
        updated=self.change(row,action="edit",reminder="2025-02-01").json()
        self.assertEqual(updated["due"],row["due"])
        self.assertEqual(len(updated["history"]),2)
        self.assertEqual(self.client.get(self.url+"?reminder_from=2025-03-01").json()["count"],0)
        self.assertEqual(self.client.get(self.url+"?date_from=2025-03-01&date_to=2025-02-01").status_code,400)

    @patch("clients.renewals.today",return_value=date(2025,3,1))
    def test_due_today_read_only_and_assignment(self, clock):
        self.login_as(self.manager)
        row=self.add(owner="party").json()
        self.assertEqual(row["status"],"due")
        self.assertEqual(self.client.get(self.url+"?due_only=true").json()["count"],1)
        self.assertEqual(self.client.get(self.url+"?mine=true").json()["count"],0)
        self.login_as(self.reader)
        self.assertEqual(self.client.get(self.url+"?mine=true").json()["count"],1)
        self.reader_grant.role=fixtures.role("renewal-read",["clients.view"])
        self.reader_grant.save()
        self.assertFalse(self.client.get(self.url).json()["results"][0]["can_edit"])
        self.assertEqual(self.change(row,action="renew",effective="2025-03-01").status_code,404)
        self.assertEqual(self.add(reference="OTHER").status_code,404)
