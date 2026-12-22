from datetime import date
from unittest.mock import patch
from django.test import TestCase
from identity.models import RoleAssignment
from testing import fixtures


@patch("clients.cases.today", return_value=date(2026,12,21))
class ServiceCaseTests(TestCase):
    setUp=fixtures.SecurityFixtures.setUp
    login_as=fixtures.SecurityFixtures.login_as
    api="/api/clients/cases/"

    @classmethod
    def setUpTestData(cls):
        fixtures.SecurityFixtures.setUpTestData.__func__(cls)
        role=fixtures.role("service-test",["interactions.view","interactions.manage"])
        for member in (cls.reader_m,cls.other_m):
            RoleAssignment.objects.create(membership=member,role=role,scope="assigned")

    def create(self,**extra):
        values=dict(organization_id=str(self.org_a.pk),party_id=str(self.own.pk),kind="complaint",
            received="2026-12-01",channel="Test",category="delay",subject="Exemple",
            description="Synthétique",priority="high",department="front")
        return self.client.post(self.api,values|extra,format="json")

    def change(self,row,**data):
        return self.client.patch(self.api+row["id"]+"/",dict(version=row["version"],**data),format="json")

    def test_isolation_and_revocation(self,clock):
        self.assertEqual(self.client.get(self.api).status_code,403)
        self.login_as(self.reader)
        for hidden in (self.other_org_hidden,self.same_org_hidden):
            self.assertEqual(self.create(party_id=str(hidden.pk)).status_code,404)
        self.assertEqual(self.create(handler_id=str(self.other.pk)).status_code,400)
        self.assertEqual(self.create(account="00123").status_code,404)
        self.assertEqual(self.create(organization_id=str(self.org_b.pk)).status_code,403)
        own=self.create().json()
        private=self.create(party_id=None).json()
        self.login_as(self.other)
        for row in [own,private]:
            self.assertEqual(self.change(row,status="ongoing").status_code,404)
        result=self.client.get(self.api).json()
        self.assertEqual(result["count"],0)
        self.assertEqual(result["metrics"]["responses"],0)
        self.login_as(self.it)
        self.assertEqual(self.client.get(self.api).status_code,403)
        self.login_as(self.reader)
        self.own.assigned_to=self.other_m
        self.own.save()
        self.assertEqual(self.change(own,status="resolved").status_code,404)
        self.assertEqual(self.client.get(self.api).json()["count"],1)

    def test_alerts_metrics_feedback_and_dates(self,clock):
        self.login_as(self.reader)
        self.assertEqual(self.create(received="2026-12-22").status_code,400)
        self.assertEqual(self.create(category="bad").status_code,400)
        self.assertEqual(self.create(reminder="2026-11-30").status_code,400)
        self.assertEqual(self.create(received="2026-12-14").json()["alert"],"normal")
        self.assertEqual(self.create(received="2026-12-06").json()["alert"],"watch")
        self.assertEqual(self.create().json()["alert"],"escalate")
        row=self.create(reminder="2026-12-19").json()
        self.assertEqual(row["alert"],"overdue")
        self.assertIsNone(self.client.get(self.api).json()["metrics"]["csat"])
        self.assertEqual(self.change(row,status="done").status_code,400)
        self.assertEqual(self.change(row,status="resolved",responded="2026-11-01",response="Test").status_code,400)
        closed=self.change(row,status="resolved",responded="2026-12-10",response="Test").json()
        self.assertEqual(closed["alert"],"closed")
        self.assertEqual(closed["days"],9)
        self.assertEqual(self.change(row,status="ongoing").status_code,409)
        self.assertEqual(self.change(closed,status="ongoing").status_code,400)
        self.assertEqual(self.change(closed,feedback="satisfied").status_code,200)
        second=self.create(kind="suggestion",category="Test").json()
        self.assertEqual(self.change(second,feedback="neutral").status_code,200)
        metrics=self.client.get(self.api+"?page_size=1").json()["metrics"]
        self.assertEqual(metrics["csat"],50)
        self.assertEqual(metrics["responses"],2)
        self.assertEqual(metrics["resolution_rate"],25)
        self.assertEqual(metrics["mean_days"],9)
        self.assertEqual(self.client.get(self.api+"?reminder_from=2026-12-01&archive=false").json()["count"],0)

    def test_c3_pooled_feedback_uses_valid_answers_before_pagination(self,clock):
        self.login_as(self.reader)
        first = self.create().json()
        self.assertEqual(self.change(first,feedback="satisfied").status_code,200)
        self.assertEqual(self.create(kind="request",category="Test").status_code,201)
        url = self.api + "?date_from=2026-12-01&date_to=2026-12-01&page_size=1"
        metrics = self.client.get(url).json()["metrics"]
        self.assertEqual({key:metrics[key] for key in ("total","responses","positive","csat","response_rate")},
                         dict(total=2,responses=1,positive=1,csat=100,response_rate=50))
        self.assertIsNone(self.client.get(url+"&kind=request").json()["metrics"]["csat"])

    def test_alert_counts_before_pagination(self,clock):
        self.login_as(self.reader)
        for day in ("05", "06", "13", "14"):
            self.create(received="2026-12-"+day)
        self.create(reminder="2026-12-20")
        row = self.create(reminder="2026-12-20").json()
        self.change(row,status="resolved",responded="2026-12-20",response="Test")
        self.create(priority="low")
        url = self.api+"?priority=high&page_size=1&alert=watch"
        data = self.client.get(url).json()
        self.assertEqual(data["by_alert"],dict(normal=1,watch=2,escalate=1,closed=1,overdue=1))
        self.assertEqual(data["count"],2)
        self.assertEqual(data["metrics"]["total"],2)
        self.assertEqual([row["alert"] for row in data["results"]],["watch"])
        self.assertEqual(self.client.get(self.api+"?alert=invalid").status_code,400)
        self.login_as(self.other)
        self.assertEqual(self.client.get(url).json()["by_alert"],{})

    def test_link_once_without_copying_feedback(self,clock):
        self.login_as(self.reader)
        row=self.create(kind="request",category="Test",benefit="Test").json()
        self.assertEqual(self.change(row,decision="refused").status_code,400)
        row=self.change(row,feedback="unsatisfied").json()
        payload=dict(escalate="Désaccord synthétique",category="other")
        result=self.change(row,**payload)
        self.assertEqual(result.status_code,201)
        complaint=result.json()
        self.assertEqual(complaint["origin"],row["reference"])
        linked=self.client.get(self.api+"?search="+complaint["reference"]).json()
        self.assertEqual(linked["count"],1)
        self.assertEqual(linked["results"][0]["id"],complaint["id"])
        self.assertEqual(complaint["feedback"],"")
        source=self.client.get(self.api+"?kind=request").json()["results"][0]
        self.assertEqual(source["complaint"],complaint["reference"])
        self.assertEqual(self.change(source,**payload).status_code,400)
        self.assertEqual(self.client.get(self.api).json()["metrics"]["responses"],1)
