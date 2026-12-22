from dataclasses import replace
from datetime import timedelta
from uuid import uuid4
from django.test import SimpleTestCase
from django.utils.timezone import now
from commercial.audience import Selection, review_audience


class AudienceReviewTests(SimpleTestCase):
    def setUp(self):
        a,b,c,d = self.parties = [uuid4() for _ in range(4)]
        self.selection = Selection(uuid4(), "segment-v1", now(), (a,b,a,c,d))
        self.access = {a,b,c}
        self.preferences = {a:True,b:False,d:True}
        self.checks = dict(organization=self.selection.organization, segment_version="segment-v1",
                           now=now(), visible=self.access.__contains__, eligible=lambda key:True,
                           allowed_contact=self.preferences.get)

    def test_preview_bound_to_scope_and_never_expands(self):
        from commercial.audience import CampaignScope, preview
        scope = CampaignScope(self.selection.organization, uuid4(), uuid4(), "demo")
        checks = dict(self.checks, authorized=lambda context: True)
        first = preview(self.selection, scope=scope, **checks)
        self.preferences[self.parties[1]] = True
        self.access.remove(self.parties[0])
        reduced = preview(first, scope=scope, **checks)
        self.assertEqual(reduced.selection.parties, ())
        self.assertTrue(preview(reduced, scope=scope, **checks).needs_review)
        for change in [dict(actor=uuid4()), dict(campaign=uuid4()), dict(channel="other"),
                       dict(organization=uuid4())]:
            with self.assertRaises(PermissionError):
                preview(first, scope=replace(scope, **change), **checks)
        checks["authorized"] = lambda context: False
        with self.assertRaises(PermissionError):
            preview(first, scope=scope, **checks)

    def test_recheck_preferences_scope_and_deduplicate(self):
        a,b,c,d = self.parties
        self.assertEqual(review_audience(self.selection, **self.checks).parties, (a,))
        self.access.remove(a)
        self.assertEqual(review_audience(self.selection, **self.checks).parties, ())
        self.access.add(a)
        self.checks["eligible"] = lambda key:False
        self.assertEqual(review_audience(self.selection, **self.checks).parties, ())

    def test_recheck_preview_after_preference_or_segment_change(self):
        preview = review_audience(self.selection, **self.checks)
        self.preferences[self.parties[0]] = False
        self.assertEqual(review_audience(preview, **self.checks).parties, ())
        self.checks["segment_version"] = "segment-v2"
        with self.assertRaises(ValueError):
            review_audience(preview, **self.checks)

    def test_reject_foreign_stale_or_malformed_selection(self):
        for changes in [dict(organization=uuid4()), dict(segment_version="old"),
                        dict(parties=("external-account",)), dict(selected_at=now()+timedelta(days=1)),
                        dict(selected_at=now().replace(tzinfo=None))]:
            with self.assertRaises(ValueError):
                review_audience(replace(self.selection, **changes), **self.checks)

    def test_unavailable_preferences_cannot_return_partial_audience(self):
        def unavailable(key):
            if key == self.parties[1]:
                raise RuntimeError()
            return True
        self.checks["allowed_contact"] = unavailable
        with self.assertRaises(RuntimeError):
            review_audience(self.selection, **self.checks)
