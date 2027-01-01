import unittest

import numpy as np

from backend.app import app
from backend.app.services.prediction_service import (
    build_routine,
    calculate_health_score,
)


class ApiStructureTests(unittest.TestCase):
    def test_health_and_analysis_routes_are_preserved(self):
        paths = set(app.openapi()["paths"])
        self.assertIn("/api/health", paths)
        self.assertIn("/api/analyze", paths)


class PredictionServiceTests(unittest.TestCase):
    def test_health_score_keeps_top_prediction_and_scores(self):
        class_names = [
            "Normal",
            "Wrinkles",
            "Acne",
            "Blackheads",
            "Dark Spots",
            "Dry Skin",
            "Oily Skin",
            "Pores",
        ]
        probabilities = np.array(
            [.05, .05, .70, .05, .05, .03, .04, .03]
        )

        result = calculate_health_score(probabilities, class_names)

        self.assertEqual(result["predicted_condition"], "Acne")
        self.assertEqual(len(result["top_predictions"]), 3)
        self.assertIn("Hydration", result["sub_scores"])
        self.assertIn("Texture", result["sub_scores"])

    def test_routine_defaults_to_normal(self):
        routine = build_routine([])
        self.assertEqual(routine["primary_focus"], "Normal")
        self.assertIn("am", routine)
        self.assertIn("pm", routine)


if __name__ == "__main__":
    unittest.main()
