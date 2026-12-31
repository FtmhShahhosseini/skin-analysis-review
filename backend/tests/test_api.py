import unittest

from backend.app import app
from backend.app.services.prediction_service import build_routine, calculate_health_score


class ApiStructureTests(unittest.TestCase):
    def test_health_and_analysis_routes_are_preserved(self) -> None:
        paths = set(app.openapi()["paths"])
        self.assertIn("/health", paths)
        self.assertIn("/api/health", paths)
        self.assertIn("/api/analyze", paths)


class PredictionServiceTests(unittest.TestCase):
    def test_health_score_keeps_top_prediction_and_scores(self) -> None:
        class_names = ["Normal", "Wrinkles", "Acne", "Blackheads", "Dark Spots", "Dry Skin", "Oily Skin", "Pores"]
        probabilities = __import__("numpy").array([0.05, 0.05, 0.7, 0.05, 0.05, 0.03, 0.04, 0.03])

        result = calculate_health_score(probabilities, class_names)

        self.assertEqual(result["predicted_condition"], "Acne")
        self.assertEqual(len(result["top_predictions"]), 3)
        self.assertEqual(set(result["sub_scores"]), {"Hydration", "Clarity", "Texture", "Even Tone", "Youthfulness"})

    def test_routine_defaults_to_normal(self) -> None:
        routine = build_routine([])

        self.assertEqual(routine["primary_focus"], "Normal")
        self.assertIn("am", routine)
        self.assertIn("pm", routine)


if __name__ == "__main__":
    unittest.main()