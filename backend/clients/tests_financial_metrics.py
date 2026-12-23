from datetime import date
from decimal import Decimal
from django.test import SimpleTestCase

from clients.financial_metrics import (
    aum, collection, encours, is_active_customer, reactivation_rate, retention,
    rolling_year_start,
)


class FinancialMetricTests(SimpleTestCase):
    def test_active_customer_uses_inclusive_rolling_calendar_year_and_completed_types(self):
        reference = date(2026, 2, 28)
        self.assertEqual(rolling_year_start(reference), date(2025, 2, 28))
        rows = [
            {'date': date(2025, 2, 27), 'type': 'subscription', 'status': 'completed'},
            {'date': date(2025, 2, 28), 'type': 'deposit', 'status': 'completed'},
            {'date': date(2026, 3, 1), 'type': 'withdrawal', 'status': 'completed'},
            {'date': date(2026, 2, 10), 'type': 'subscription', 'status': 'cancelled'},
        ]
        self.assertTrue(is_active_customer(rows, reference, history_complete=True))
        self.assertFalse(is_active_customer(rows[:1] + rows[2:], reference, history_complete=True))
        self.assertIsNone(is_active_customer([], reference, history_complete=False))

    def test_encours_includes_all_accounts_and_aum_only_managed_accounts(self):
        accounts = [
            {'securities': Decimal('100.125'), 'cash': Decimal('20.250'), 'managed': True},
            {'securities': Decimal('80.000'), 'cash': Decimal('9.625'), 'managed': False},
        ]
        self.assertEqual(encours(accounts), Decimal('210.000'))
        self.assertEqual(aum(accounts), Decimal('120.375'))

    def test_collection_excludes_cancelled_and_separates_gross_redemptions(self):
        rows = [
            {'type': 'subscription', 'status': 'completed', 'amount': Decimal('100.125')},
            {'type': 'redemption', 'status': 'completed', 'amount': Decimal('30.025')},
            {'type': 'subscription', 'status': 'cancelled', 'amount': Decimal('500.000')},
        ]
        self.assertEqual(collection(rows), {
            'gross_subscriptions': Decimal('100.125'),
            'redemptions': Decimal('30.025'),
            'net_collection': Decimal('70.100'),
        })

    def test_retention_preserves_formula_and_zero_denominator_is_unavailable(self):
        self.assertEqual(retention(10, 9, 2), Decimal('70'))
        self.assertEqual(retention(10, 8, 1), Decimal('70'))
        self.assertIsNone(retention(0, 0, 0))

    def test_reactivation_uses_eligible_cohort_and_zero_denominator_is_unavailable(self):
        self.assertEqual(reactivation_rate(8, 2), Decimal('25'))
        self.assertIsNone(reactivation_rate(0, 0))
