from uuid import uuid4
from django.test import SimpleTestCase,override_settings
from rest_framework.exceptions import PermissionDenied
from internal_api.client import ServiceUnavailable
from commercial.campaign_contract import CampaignInput,CampaignFilters
from .campaigns import permissions


class CampaignPolicyTests(SimpleTestCase):
    def test_workflow_and_archive(self):
        from types import SimpleNamespace
        from rest_framework.exceptions import ValidationError
        from commercial_store.models import CampaignDraft
        from .campaigns import apply_plan
        actor=SimpleNamespace(username="synthetic")
        task=CampaignDraft(kind="action",status="planned")
        task._state.adding=False
        parent=CampaignDraft(status="planned")
        with self.assertRaises(ValidationError):
            apply_plan(task,{"transition":"start"},parent,actor)
        parent.status="ongoing"
        apply_plan(task,{"transition":"start"},parent,actor)
        with self.assertRaises(ValidationError):
            apply_plan(task,{"transition":"cancel"},parent,actor)
        apply_plan(task,{"transition":"complete"},parent,actor)
        self.assertEqual([h["status"] for h in task.history],["ongoing","completed"])
        for state in ["completed","cancelled","draft"]:
            task.status=state
            with self.assertRaises(ValidationError):
                apply_plan(task,{"name":"Test"},parent,actor)

    @override_settings(CAMPAIGN_MILESTONES=False)
    def test_campaign_milestones_are_scoped_ordered_and_opt_in(self):
        from types import SimpleNamespace
        from rest_framework.exceptions import ValidationError
        from commercial_store.models import CampaignDraft
        from .campaigns import apply_plan
        actor = SimpleNamespace(username="synthetic")
        parent = CampaignDraft(kind="campaign", status="ongoing")
        task = CampaignDraft(kind="action", status="ongoing", parent=parent)
        task._state.adding = False
        with self.assertRaises(PermissionDenied):
            apply_plan(task, {"milestone": "contact"}, parent, actor)
        self.assertFalse(CampaignInput(data={"milestone": "won"}, partial=True).is_valid())
        with self.settings(CAMPAIGN_MILESTONES=True):
            for target, linked, values in [
                (task, None, {"milestone": "contact"}),
                (parent, None, {"milestone": "contact"}),
                (task, parent, {"milestone": "response"}),
                (task, parent, {"milestone": "contact", "transition": "complete"}),
                (task, parent, {"milestone": "contact", "name": "x"}),
            ]:
                with self.assertRaises(ValidationError):
                    apply_plan(target, values, linked, actor)
            for field in ("contact", "response"):
                apply_plan(task, {"milestone": field}, parent, actor)
                with self.assertRaises(ValidationError):
                    apply_plan(task, {"milestone": field}, parent, actor)
            self.assertEqual(task.status, "ongoing")
            self.assertEqual([h["event"] for h in task.history], ["contact", "response"])
            self.assertTrue(all(h["actor"] == actor.username and h["at"] for h in task.history))

    @override_settings(CAMPAIGN_MILESTONES=True)
    def test_tracking_requires_write_scope_and_open_linked_action(self):
        from types import SimpleNamespace
        from rest_framework.exceptions import ValidationError
        from commercial_store.models import ActorRef, CampaignDraft
        from .campaigns import apply_plan, output
        org = uuid4()
        actor = SimpleNamespace(username="synthetic")
        parent = CampaignDraft(status="ongoing")
        task = CampaignDraft(kind="action", status="ongoing", parent=parent,
                             organization_id=org, creator=ActorRef(pk=uuid4(), username=actor.username))
        task._state.adding = False
        self.assertFalse(output(task, {uuid4()})["can_track"])
        self.assertTrue(output(task, {org})["can_track"])
        with self.settings(CAMPAIGN_MILESTONES=False):
            self.assertFalse(output(task, {org})["can_track"])
        for task.status, parent.status in [("planned", "ongoing"), ("completed", "ongoing"),
                                           ("ongoing", "cancelled"), ("ongoing", "planned")]:
            with self.assertRaises(ValidationError):
                apply_plan(task, {"milestone": "contact"}, parent, actor)
        self.assertEqual(task.history, [])

    def data(self):
        a,b=map(str,[uuid4(),uuid4()]);member=str(uuid4())
        return a,b,{'organizations':[{'id':a,'name':'SYNTHETIC A'},{'id':b,'name':'SYNTHETIC B'}],
                    'grants':[{'organization_id':a,'membership_id':member,'scope':'assigned','capability':'opportunities.view'},
                              {'organization_id':b,'membership_id':member,'scope':'organization','capability':'opportunities.manage'}]}

    def test_view_and_manage_must_intersect_on_same_organization(self):
        from uuid import UUID
        a,b,data=self.data()
        self.assertEqual(permissions(data)[0],{UUID(a)})
        self.assertEqual(permissions(data,True)[0],set())
        data['grants'].append({**data['grants'][0],'capability':'opportunities.manage'})
        self.assertEqual(permissions(data,True)[0],{UUID(a)})

    def test_no_implicit_it_or_inactive_grant_fallback(self):
        _,_,data=self.data();data['grants']=[]
        with self.assertRaises(PermissionDenied):permissions(data)
        data['grants']=[{'capability':'users.manage','organization_id':data['organizations'][0]['id'],'membership_id':str(uuid4()),'scope':'organization'}]
        with self.assertRaises(PermissionDenied):permissions(data)

    def test_untrusted_or_malformed_iam_context_fails_closed(self):
        for field,value in [('scope','global'),('organization_id',str(uuid4())),('membership_id','invalid')]:
            _,_,data=self.data();data['grants'][0][field]=value
            with self.assertRaises(ServiceUnavailable):permissions(data)

    def test_no_status_custody_target_execution_or_client_identifiers_in_input(self):
        valid={'name':'SYNTHETIC','organization_id':str(uuid4())}
        for field in ['status','creator_id','owner_id','client_ids','segment_id','recipients','organization_scope','launch']:
            self.assertFalse(CampaignInput(data={**valid,field:'forged'}).is_valid())
        for data in [{'name':''},{'name':'x'*161},{'description':'x'*5001},{'targeting_notes':'x'*2001},{'version':0},{'planned_start':'2026-02-30'}]:
            self.assertFalse(CampaignInput(data={**valid,**data}).is_valid())
        self.assertTrue(CampaignInput(data={'name':'SYNTHETIC','organization_id':str(uuid4()),'planned_start':None,'planned_end':None}).is_valid())

    def test_pagination_and_ordering_are_bounded(self):
        for invalid in [{"kind":"draft"},{"status":"draft"},{"parent_id":"bad"}]:
            self.assertFalse(CampaignFilters(data=invalid).is_valid())
        for invalid in [{"transition":"send"},{"kind":"archive"},{"history":[]},{"parent_id":"bad"}]:
            self.assertFalse(CampaignInput(data=invalid,partial=True).is_valid())
        for data in [{'page':0},{'page_size':51},{'ordering':'creator_id'},{'search':'x'*201}]:
            self.assertFalse(CampaignFilters(data=data).is_valid())

    def test_business_date_uses_configured_timezone_not_host_date(self):
        from datetime import datetime,timezone
        from unittest.mock import patch
        from .campaigns import metadata
        with patch('commercial_service.campaigns.timezone.now',return_value=datetime(2031,6,1,0,30,tzinfo=timezone.utc)):
            with override_settings(COMMERCIAL_TIME_ZONE='Africa/Tunis'):
                self.assertEqual(metadata()['business_date'],'2031-06-01')
            with override_settings(COMMERCIAL_TIME_ZONE='America/New_York'):
                self.assertEqual(metadata()['business_date'],'2031-05-31')
