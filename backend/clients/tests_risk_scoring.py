from decimal import Decimal
from django.test import SimpleTestCase

from clients.risk_scoring import calculate_labft_score, classify_score
from clients.segmentation_metrics import brokerage_band, commercial_potential


class RiskScoringTests(SimpleTestCase):
    def test_source_labft_example_scores_35(self):
        grades = dict(zip(
            ['profile_structure', 'profession_sector', 'geographic_risk', 'pep_exposure',
             'funds_wealth_origin', 'transaction_behavior', 'products_services_channels'],
            [1, 2, 0, 0, 1, 2, 1],
        ))
        result = calculate_labft_score(grades)
        self.assertEqual(result, {'status': 'calculated', 'score': Decimal('35'), 'classification': 'Modéré'})

    def test_missing_labft_grade_is_pending_and_invalid_grades_are_rejected(self):
        self.assertEqual(calculate_labft_score({})['status'], 'pending')
        grades = {key: 0 for key in ['profile_structure', 'profession_sector', 'geographic_risk',
                                      'pep_exposure', 'funds_wealth_origin', 'transaction_behavior',
                                      'products_services_channels']}
        grades['geographic_risk'] = 4
        with self.assertRaises(ValueError):
            calculate_labft_score(grades)

    def test_classification_uses_unrounded_boundaries(self):
        self.assertEqual(classify_score(Decimal('24.999')), 'Faible')
        self.assertEqual(classify_score(Decimal('25')), 'Modéré')
        self.assertEqual(classify_score(Decimal('49.999')), 'Modéré')
        self.assertEqual(classify_score(Decimal('50')), 'Élevé')
        self.assertEqual(classify_score(Decimal('75')), 'Très élevé')
        self.assertEqual(classify_score(Decimal('100')), 'Très élevé')
        with self.assertRaises(ValueError):
            classify_score(Decimal('100.01'))


class SegmentationMetricTests(SimpleTestCase):
    def test_brokerage_threshold_edges_and_invalid_negative(self):
        self.assertEqual(brokerage_band('0'), 'Sans courtage')
        self.assertEqual(brokerage_band('999.999'), 'Faible')
        self.assertEqual(brokerage_band('1000'), 'Intermédiaire')
        self.assertEqual(brokerage_band('5000'), 'Élevé')
        self.assertEqual(brokerage_band('20000'), 'Top contributeur')
        with self.assertRaises(ValueError):
            brokerage_band('-0.01')

    def test_potential_requires_all_evidence_grades(self):
        self.assertEqual(commercial_potential({})['status'], 'incomplete')
        result = commercial_potential({'needs_interest': 3, 'capacity': 3, 'engagement': 3, 'timeframe': 3})
        self.assertEqual(result, {'status': 'calculated', 'score': Decimal('100'), 'classification': 'Très élevé'})
