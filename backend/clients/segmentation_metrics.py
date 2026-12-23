"""Pure customer segmentation calculations over validated synthetic/real facts."""
from decimal import Decimal


BROKERAGE_BANDS = (
    (Decimal('0'), Decimal('0'), 'Sans courtage'),
    (Decimal('0'), Decimal('1000'), 'Faible'),
    (Decimal('1000'), Decimal('5000'), 'Intermédiaire'),
    (Decimal('5000'), Decimal('20000'), 'Élevé'),
    (Decimal('20000'), None, 'Top contributeur'),
)
POTENTIAL_WEIGHTS = {
    'needs_interest': 30,
    'capacity': 25,
    'engagement': 25,
    'timeframe': 20,
}


def brokerage_band(value):
    value = Decimal(value)
    if value < 0:
        raise ValueError('Un courtage négatif doit être vérifié.')
    if value == 0:
        return 'Sans courtage'
    for lower, upper, label in BROKERAGE_BANDS[1:]:
        if value >= lower and (upper is None or value < upper):
            return label


def commercial_potential(grades):
    """Calculate 0–100 from the approved weighted grade fields; missing => pending."""
    if not isinstance(grades, dict) or set(grades) != set(POTENTIAL_WEIGHTS):
        return {'status': 'incomplete', 'score': None, 'classification': None}
    if any(type(value) is not int or value not in (0, 1, 2, 3) for value in grades.values()):
        raise ValueError('Chaque dimension doit être notée de 0 à 3.')
    score = sum(
        (Decimal(grades[key]) * Decimal(weight) / Decimal(3) for key, weight in POTENTIAL_WEIGHTS.items()),
        Decimal('0'),
    )
    if score < 25:
        label = 'Faible'
    elif score < 50:
        label = 'Modéré'
    elif score < 75:
        label = 'Élevé'
    else:
        label = 'Très élevé'
    return {'status': 'calculated', 'score': score, 'classification': label}
