from typing import Any

import numpy as np

from .image_service import prepare_image
from .model_service import ModelService


ROUTINE_DB: dict[str, dict[str, Any]] = {
    "Acne": {"am": ["Gentle Foaming Cleanser", "Salicylic Acid (BHA) Toner", "Niacinamide Serum", "Lightweight Oil-Free Moisturizer", "Non-comedogenic SPF 30+"], "pm": ["Double Cleanse (Micellar Water + Foaming Cleanser)", "Benzoyl Peroxide Spot Treatment", "Hydrating Serum (Hyaluronic Acid)", "Oil-Free Moisturizer"], "key_ingredients": "Salicylic Acid, Niacinamide, Benzoyl Peroxide", "why": "BHA unclogs pores, while niacinamide helps calm visible redness and excess sebum."},
    "Blackheads": {"am": ["Gel Cleanser", "BHA Liquid Exfoliant", "Vitamin C Serum", "Gel Moisturizer", "Lightweight SPF"], "pm": ["Cleansing Balm", "Gel Cleanser", "Clay Mask (1-2x/week)", "Niacinamide Serum", "Lightweight Moisturizer"], "key_ingredients": "Salicylic Acid, Clay, Niacinamide", "why": "Oil-soluble BHA helps clear pore debris, while clay absorbs excess oil."},
    "Dark Spots": {"am": ["Gentle Cleanser", "Vitamin C Serum", "Alpha Arbutin", "Moisturizer", "High Protection SPF 50+"], "pm": ["Double Cleanse", "AHA Exfoliant (2x/week)", "Tranexamic Acid Serum", "Nourishing Moisturizer"], "key_ingredients": "Vitamin C, Alpha Arbutin, AHAs, Tranexamic Acid", "why": "Brightening actives support a more even-looking tone; daily SPF helps prevent further darkening."},
    "Dry Skin": {"am": ["Hydrating Cream Cleanser", "Hyaluronic Acid Serum", "Ceramide-rich Moisturizer", "Hydrating SPF"], "pm": ["Cleansing Oil", "Hydrating Cleanser", "Milky Toner", "Peptide Serum", "Thick Ceramide Moisturizer"], "key_ingredients": "Hyaluronic Acid, Ceramides, Glycerin, Squalane", "why": "Humectants and barrier-supporting lipids help replenish moisture and reduce water loss."},
    "Oily Skin": {"am": ["Foaming Cleanser", "Niacinamide Toner", "Hyaluronic Acid Serum", "Oil-Free Gel Moisturizer", "Matte Finish SPF"], "pm": ["Double Cleanse", "BHA Exfoliant", "Lightweight Gel Moisturizer"], "key_ingredients": "Niacinamide, Salicylic Acid, Green Tea Extract", "why": "Lightweight hydration and niacinamide help balance oil without stripping the skin barrier."},
    "Wrinkles": {"am": ["Gentle Cleanser", "Vitamin C Serum", "Peptide Serum", "Moisturizer", "Anti-aging SPF 50"], "pm": ["Double Cleanse", "Retinol / Retinoid Treatment", "Rich Repairing Moisturizer"], "key_ingredients": "Retinol, Peptides, Vitamin C, Ceramides", "why": "Retinoids and peptides support renewal and the appearance of firmer, smoother skin."},
    "Pores": {"am": ["Gel Cleanser", "Niacinamide Serum", "Lightweight Moisturizer", "SPF"], "pm": ["Double Cleanse", "BHA Liquid Exfoliant", "Niacinamide Serum", "Lightweight Moisturizer"], "key_ingredients": "Niacinamide, Salicylic Acid (BHA)", "why": "BHA clears pore debris while niacinamide helps refine the look of texture."},
    "Normal": {"am": ["Gentle Cleanser", "Antioxidant Serum (optional)", "Moisturizer", "SPF 30+"], "pm": ["Double Cleanse", "Hydrating Toner", "Moisturizer"], "key_ingredients": "Antioxidants, Hyaluronic Acid", "why": "A consistent barrier-first routine helps maintain healthy-looking skin."},
}


def calculate_health_score(probs: np.ndarray, class_names: list[str]) -> dict[str, Any]:
    prob_dict = {
        name: float(probability)
        for name, probability in zip(class_names, probs)
    }

    acne_signal = min(
        1.0,
        prob_dict.get("Acne", 0.0) + prob_dict.get("Blackheads", 0.0),
    )

    sub_scores = {
        "Hydration": round((1 - prob_dict.get("Dry Skin", 0.0)) * 100, 1),
        "Clarity": round((1 - acne_signal) * 100, 1),
        "Texture": round((1 - prob_dict.get("Pores", 0.0)) * 100, 1),
        "Even Tone": round((1 - prob_dict.get("Dark Spots", 0.0)) * 100, 1),
        "Youthfulness": round((1 - prob_dict.get("Wrinkles", 0.0)) * 100, 1),
    }

    weights = {
        "Hydration": 0.20,
        "Clarity": 0.25,
        "Texture": 0.20,
        "Even Tone": 0.15,
        "Youthfulness": 0.20,
    }

    overall_score = round(
        sum(sub_scores[key] * weights[key] for key in weights),
        1,
    )

    all_predictions = sorted(
        prob_dict.items(),
        key=lambda item: item[1],
        reverse=True,
    )

    top_predictions = all_predictions[:3]

    dominant = [
        (condition, probability)
        for condition, probability in all_predictions
        if condition != "Normal" and probability >= 0.20
    ]

    return {
        "overall_score": overall_score,
        "sub_scores": sub_scores,
        "dominant_conditions": [
            {
                "name": name,
                "probability": round(probability, 4),
            }
            for name, probability in dominant
        ],
        "predicted_condition": top_predictions[0][0],
        "confidence": round(top_predictions[0][1], 4),
        "top_predictions": [
            {
                "name": name,
                "probability": round(probability, 4),
            }
            for name, probability in top_predictions
        ],
        "all_predictions": [
            {
                "name": name,
                "probability": round(probability, 4),
            }
            for name, probability in all_predictions
        ],
    }

def build_routine(dominant_conditions: list[dict[str, Any]]) -> dict[str, Any]:
    primary = dominant_conditions[0]["name"] if dominant_conditions else "Normal"
    routine = dict(ROUTINE_DB[primary])
    routine["primary_focus"] = primary
    if len(dominant_conditions) > 1:
        secondary = dominant_conditions[1]["name"]
        routine["secondary_focus"] = secondary
        routine["bonus_advice"] = f"Also consider {ROUTINE_DB[secondary]['key_ingredients']} for {secondary}."
    return routine


async def analyze_files(files: list[Any], model_service: ModelService) -> dict[str, Any]:
    if not 1 <= len(files) <= 3:
        raise ValueError("Upload between one and three images.")

    image_batches = []
    filenames = []
    for file in files:
        if not file.content_type or not file.content_type.startswith("image/"):
            raise ValueError("Only image uploads are supported.")
        try:
            image_batches.append(prepare_image(await file.read(), model_service.image_size))
        except ValueError:
            raise
        filenames.append(file.filename or "uploaded image")

    probabilities = np.mean([model_service.predict(image_batch) for image_batch in image_batches], axis=0)
    health_data = calculate_health_score(probabilities, model_service.class_names)
    health_data["routine"] = build_routine(health_data["dominant_conditions"])
    health_data["filenames"] = filenames
    health_data["images_analyzed"] = len(files)
    return health_data