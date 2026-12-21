from django.test import TestCase
from identity.models import RoleAssignment
from testing import fixtures


class VisitTests(TestCase):
    setUp = fixtures.SecurityFixtures.setUp
    login_as = fixtures.SecurityFixtures.login_as

    @classmethod
    def setUpTestData(cls):
        fixtures.SecurityFixtures.setUpTestData.__func__(cls)
        cls.grant = RoleAssignment.objects.create(membership=cls.reader_m, scope="assigned",
            role=fixtures.role("visit-author", ["interactions.view", "interactions.manage"]))

    def report(self):
        return dict(place="Site test", objective="Test", needs="Test", products="Test",
                    result="Terminé", opportunities="Test")

    def create(self, **extra):
        self.login_as(self.reader)
        data = dict(kind="visit", subject="Synthétique", notes="Résumé",
                    occurred_at="2025-01-01T09:00:00Z", visit=self.report())
        return self.client.post(f"/api/clients/{self.own.pk}/interactions/", data | extra, format="json")

    def test_scope_and_revocation(self):
        item = self.create().json()
        for hidden in [self.other_org_hidden,self.same_org_hidden]:
            url = f"/api/clients/{hidden.pk}/interactions/"
            self.assertEqual(self.client.post(url, {}, format="json").status_code, 404)
            self.assertEqual(self.client.get(url+item["id"]+"/").status_code, 404)
        url = f"/api/clients/{self.own.pk}/interactions/{item['id']}/"
        self.grant.is_active = False
        self.grant.save()
        for actor in (self.reader,self.it):
            self.login_as(actor)
            self.assertEqual(self.client.get(url).status_code,404)
            self.assertEqual(self.client.patch(url,{},format="json").status_code,404)

    def test_attachment_byte_limit(self):
        attachment = {"name":"test.txt", "text":"é"*20000}
        response = self.create(visit=self.report() | {"attachment":attachment})
        self.assertEqual(response.status_code,201)
        self.assertEqual(response.json()["visit"]["attachment"],attachment)

    def test_revisions_and_validation(self):
        for change in [dict(kind="call"),dict(notes=""),dict(visit={}),
                       dict(visit=self.report()|{"agent":"forged"}),
                       dict(visit=self.report()|{"next_action":"Test"}),
                       dict(visit=self.report()|{"attachment":{"name":"test.txt","text":"é"*20000+"a"}}),
                       dict(visit=self.report()|{"attachment":{"name":"x.html","text":"Test"}})]:
            self.assertEqual(self.create(**change).status_code,400)
        item=self.create().json()
        url=f"/api/clients/{self.own.pk}/interactions/{item['id']}/"
        def update(**data):
            return self.client.patch(url,{"version":1,**data},format="json")
        self.assertEqual(update(kind="call").status_code,400)
        self.assertEqual(update(visit={"place":"X"}).status_code,400)
        self.assertEqual(update(notes="Correction").status_code,200)
        self.assertEqual(update(notes="Conflit").status_code,409)
        result=self.client.get(url).json()
        self.assertEqual(result["visit"]["agent"],self.reader.username)
        self.assertEqual(result["visit_history"][0]["notes"],"Résumé")
        self.assertEqual(self.own.interactions.count(),1)

    def test_planned_completed_cancelled_absent(self):
        self.login_as(self.reader)
        for action in ["cancel","absent","complete"]:
            data=dict(organization_id=str(self.org_a.pk),party_id=str(self.own.pk),kind="visit",
                      title=action,date="2025-01-01",start_time="10:00",end_time="11:00")
            item=self.client.post("/api/agenda/",data,format="json").json()
            url=f"/api/agenda/{item['id']}/"
            payload=dict(action=action,summary="Test",version=1)
            if action=="complete":
                self.assertEqual(self.client.patch(url,payload,format="json").status_code,400)
                payload["visit"]=self.report()
            self.assertEqual(self.client.patch(url,payload,format="json").status_code,200)
            self.assertEqual(self.client.patch(url,payload,format="json").status_code,409)
            self.assertEqual(self.own.interactions.count(),int(action=="complete"))
            metrics=self.client.get('/api/clients/activity-report/?date_from=2025-01-01&date_to=2025-01-01').json()
            self.assertEqual(metrics["interactions"]["by_kind"]["visit"],int(action=="complete"))
        self.assertEqual(self.own.interactions.get().visit["place"],"Site test")

    def test_legacy_narrative_and_attachment(self):
        item=self.create(visit=self.report() | {"attachment":{"name":"test.txt","text":"Synthétique"}}).json()
        self.assertEqual(item["visit"]["attachment"]["text"],"Synthétique")
        legacy=self.own.interactions.create(author=self.reader,kind="visit",subject="Test",notes="Ancien",
                                           occurred_at="2025-01-01T10:00:00Z")
        url=f"/api/clients/{self.own.pk}/interactions/{legacy.pk}/"
        self.assertIsNone(self.client.get(url).json()["visit"])
        response=self.client.patch(url,{"version":1,"visit":self.report(),"notes":"Nouveau"},format="json")
        self.assertEqual(response.json()["visit_history"][0]["notes"],"Ancien")
