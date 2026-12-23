"""Pure calculations over normalized, reviewed financial facts.

This module deliberately has no source adapter or persistence. Callers must
provide a complete, authorized snapshot and identify missing history explicitly.
"""
from calendar import monthrange
from datetime import date
from decimal import Decimal


QUALIFYING_ACTIVITY = frozenset({
    'securities_purchase', 'securities_sale', 'subscription', 'deposit', 'withdrawal',
})
COMPLETED = 'completed'
ZERO = Decimal('0')


def rolling_year_start(reference_date: date) -> date:
    """Inclusive calendar-month boundary 12 months before the reference date."""
    year = reference_date.year - 1
    day = min(reference_date.day, monthrange(year, reference_date.month)[1])
    return date(year, reference_date.month, day)


def is_active_customer(transactions, reference_date: date, history_complete: bool):
    """Return True/False, or None when source history is not sufficient."""
    if not history_complete:
        return None
    start = rolling_year_start(reference_date)
    return any(
        row['status'] == COMPLETED
        and row['type'] in QUALIFYING_ACTIVITY
        and start <= row['date'] <= reference_date
        for row in transactions
    )


def encours(accounts) -> Decimal:
    """Sum all validated account valuations (securities plus cash)."""
    return sum((row['securities'] + row['cash'] for row in accounts), ZERO)


def aum(accounts) -> Decimal:
    """Sum valuations only for accounts managed under mandate."""
    return sum((row['securities'] + row['cash'] for row in accounts if row['managed']), ZERO)


def collection(transactions):
    completed = [row for row in transactions if row['status'] == COMPLETED]
    gross = sum((row['amount'] for row in completed if row['type'] == 'subscription'), ZERO)
    redemptions = sum((row['amount'] for row in completed if row['type'] == 'redemption'), ZERO)
    return {'gross_subscriptions': gross, 'redemptions': redemptions, 'net_collection': gross - redemptions}


def retention(initial_active: int, final_active: int, new_customers: int):
    if initial_active == 0:
        return None
    return Decimal(final_active - new_customers) * Decimal(100) / Decimal(initial_active)


def reactivation_rate(eligible_inactive: int, reactivated: int):
    if eligible_inactive == 0:
        return None
    return Decimal(reactivated) * Decimal(100) / Decimal(eligible_inactive)
