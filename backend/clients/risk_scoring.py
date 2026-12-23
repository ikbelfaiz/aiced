"""Pure LAB/FT scoring from explicitly assessed, complete criteria.

Geographic and product/channel grades are accepted only as inputs from an
approved assessment; this module does not infer or assign those grades.
"""
from decimal import Decimal

CRITERIA_WEIGHTS = {
    'profile_structure': 10,
    'profession_sector': 15,
    'geographic_risk': 15,
    'pep_exposure': 15,
    'funds_wealth_origin': 20,
    'transaction_behavior': 20,
    'products_services_channels': 5,
}
RISK_CLASSES = (
    (Decimal('0'), Decimal('25'), 'Faible'),
    (Decimal('25'), Decimal('50'), 'Modéré'),
    (Decimal('50'), Decimal('75'), 'Élevé'),
    (Decimal('75'), Decimal('100.0000001'), 'Très élevé'),
)


def classify_score(score):
    score = Decimal(score)
    if score < 0 or score > 100:
        raise ValueError('Le score doit être compris entre 0 et 100.')
    for lower, upper, label in RISK_CLASSES:
        if lower <= score < upper:
            return label
    raise ValueError('Score hors plage.')


def calculate_labft_score(grades):
    """Return pending for missing criteria; otherwise score and class."""
    if not isinstance(grades, dict) or set(grades) != set(CRITERIA_WEIGHTS):
        return {'status': 'pending', 'score': None, 'classification': None}
    for value in grades.values():
        if type(value) is not int or value not in (0, 1, 2, 3):
            raise ValueError('Chaque critère doit être noté de 0 à 3.')
    if sum(CRITERIA_WEIGHTS.values()) != 100:
        raise ValueError('La somme des pondérations doit être égale à 100.')
    score = sum(
        (Decimal(grades[key]) * Decimal(weight) / Decimal(3) for key, weight in CRITERIA_WEIGHTS.items()),
        Decimal('0'),
    )
    return {'status': 'calculated', 'score': score, 'classification': classify_score(score)}
