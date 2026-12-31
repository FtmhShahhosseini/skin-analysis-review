from typing import Any, TypedDict


class AnalysisResponse(TypedDict, total=False):
    overall_score: float
    sub_scores: dict[str, float]
    dominant_conditions: list[dict[str, Any]]
    predicted_condition: str
    confidence: float
    top_predictions: list[dict[str, Any]]
    routine: dict[str, Any]
    filenames: list[str]
    images_analyzed: int