from __future__ import annotations

import json
import io
import os
from pathlib import Path
from typing import Any

import numpy as np
import tensorflow as tf
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image


ROOT_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT_DIR / "exported_model"
LABEL_MAP_PATH = MODEL_DIR / "label_map.json"

with LABEL_MAP_PATH.open(encoding="utf-8") as label_file:
    LABEL_MAP = json.load(label_file)

CLASS_NAMES = LABEL_MAP["class_names"]
IMG_SIZE = tuple(LABEL_MAP.get("img_size", [128, 128]))
MODEL_PATH = MODEL_DIR / "skin_disease_efficientnet_20260908_195942.keras"

if not MODEL_PATH.exists():
    raise RuntimeError(f"Model file not found: {MODEL_PATH}")

MODEL = tf.keras.models.load_model(MODEL_PATH)

ROUTINE_DB: dict[str, dict[str, Any]] = {
    "Acne": {
        "am": ["Gentle Foaming Cleanser", "Salicylic Acid (BHA) Toner", "Niacinamide Serum", "Lightweight Oil-Free Moisturizer", "Non-comedogenic SPF 30+"],
        "pm": ["Double Cleanse (Micellar Water + Foaming Cleanser)", "Benzoyl Peroxide Spot Treatment", "Hydrating Serum (Hyaluronic Acid)", "Oil-Free Moisturizer"],
        "key_ingredients": "Salicylic Acid, Niacinamide, Benzoyl Peroxide",
        "why": "BHA unclogs pores, while niacinamide helps calm visible redness and excess sebum.",
    },
    "Blackheads": {
        "am": ["Gel Cleanser", "BHA Liquid Exfoliant", "Vitamin C Serum", "Gel Moisturizer", "Lightweight SPF"],
        "pm": ["Cleansing Balm", "Gel Cleanser", "Clay Mask (1-2x/week)", "Niacinamide Serum", "Lightweight Moisturizer"],
        "key_ingredients": "Salicylic Acid, Clay, Niacinamide",
        "why": "Oil-soluble BHA helps clear pore debris, while clay absorbs excess oil.",
    },
    "Dark Spots": {
        "am": ["Gentle Cleanser", "Vitamin C Serum", "Alpha Arbutin", "Moisturizer", "High Protection SPF 50+"],
        "pm": ["Double Cleanse", "AHA Exfoliant (2x/week)", "Tranexamic Acid Serum", "Nourishing Moisturizer"],
        "key_ingredients": "Vitamin C, Alpha Arbutin, AHAs, Tranexamic Acid",
        "why": "Brightening actives support a more even-looking tone; daily SPF helps prevent further darkening.",
    },
    "Dry Skin": {
        "am": ["Hydrating Cream Cleanser", "Hyaluronic Acid Serum", "Ceramide-rich Moisturizer", "Hydrating SPF"],
        "pm": ["Cleansing Oil", "Hydrating Cleanser", "Milky Toner", "Peptide Serum", "Thick Ceramide Moisturizer"],
        "key_ingredients": "Hyaluronic Acid, Ceramides, Glycerin, Squalane",
        "why": "Humectants and barrier-supporting lipids help replenish moisture and reduce water loss.",
    },
    "Oily Skin": {
        "am": ["Foaming Cleanser", "Niacinamide Toner", "Hyaluronic Acid Serum", "Oil-Free Gel Moisturizer", "Matte Finish SPF"],
        "pm": ["Double Cleanse", "BHA Exfoliant", "Lightweight Gel Moisturizer"],
        "key_ingredients": "Niacinamide, Salicylic Acid, Green Tea Extract",
        "why": "Lightweight hydration and niacinamide help balance oil without stripping the skin barrier.",
    },
    "Wrinkles": {
        "am": ["Gentle Cleanser", "Vitamin C Serum", "Peptide Serum", "Moisturizer", "Anti-aging SPF 50"],
        "pm": ["Double Cleanse", "Retinol / Retinoid Treatment", "Rich Repairing Moisturizer"],
        "key_ingredients": "Retinol, Peptides, Vitamin C, Ceramides",
        "why": "Retinoids and peptides support renewal and the appearance of firmer, smoother skin.",
    },
    "Pores": {
        "am": ["Gel Cleanser", "Niacinamide Serum", "Lightweight Moisturizer", "SPF"],
        "pm": ["Double Cleanse", "BHA Liquid Exfoliant", "Niacinamide Serum", "Lightweight Moisturizer"],
        "key_ingredients": "Niacinamide, Salicylic Acid (BHA)",
        "why": "BHA clears pore debris while niacinamide helps refine the look of texture.",
    },
    "Normal": {
        "am": ["Gentle Cleanser", "Antioxidant Serum (optional)", "Moisturizer", "SPF 30+"],
        "pm": ["Double Cleanse", "Hydrating Toner", "Moisturizer"],
        "key_ingredients": "Antioxidants, Hyaluronic Acid",
        "why": "A consistent barrier-first routine helps maintain healthy-looking skin.",
    },
}

app = FastAPI(title="AI Skin Analyzer API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "FRONTEND_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def calculate_health_score(probs: np.ndarray) -> dict[str, Any]:
    prob_dict = {CLASS_NAMES[index]: float(probs[index]) for index in range(len(CLASS_NAMES))}

    def penalty(condition: str, multiplier: float = 1.0) -> float:
        return min(prob_dict.get(condition, 0.0) * 100 * multiplier, 100)

    sub_scores = {
        "Hydration": 100 - penalty("Dry Skin") - penalty("Oily Skin", 0.5),
        "Clarity": 100 - penalty("Acne", 1.2) - penalty("Blackheads") - penalty("Pores", 0.6),
        "Texture": 100 - penalty("Acne", 0.8) - penalty("Blackheads", 0.8) - penalty("Wrinkles", 0.5),
        "Even Tone": 100 - penalty("Dark Spots", 1.5),
        "Youthfulness": 100 - penalty("Wrinkles", 1.5),
    }
    sub_scores = {key: round(max(0, min(100, value)), 1) for key, value in sub_scores.items()}
    weights = {"Hydration": 0.2, "Clarity": 0.25, "Texture": 0.2, "Even Tone": 0.15, "Youthfulness": 0.2}
    overall_score = round(sum(sub_scores[key] * weights[key] for key in sub_scores), 1)
    dominant = sorted(
        [(condition, probability) for condition, probability in prob_dict.items() if condition != "Normal" and probability > 0.2],
        key=lambda item: item[1],
        reverse=True,
    )
    top_predictions = sorted(prob_dict.items(), key=lambda item: item[1], reverse=True)[:3]
    return {
        "overall_score": overall_score,
        "sub_scores": sub_scores,
        "dominant_conditions": [{"name": name, "probability": round(probability, 4)} for name, probability in dominant],
        "predicted_condition": top_predictions[0][0],
        "confidence": round(top_predictions[0][1], 4),
        "top_predictions": [{"name": name, "probability": round(probability, 4)} for name, probability in top_predictions],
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


def prepare_image(contents: bytes) -> np.ndarray:
    try:
        image = Image.open(io.BytesIO(contents)).convert("RGB")
    except Exception as error:
        raise HTTPException(status_code=400, detail="Please upload a valid image file.") from error
    image = image.resize(IMG_SIZE)
    return np.expand_dims(np.asarray(image, dtype=np.float32) / 255.0, axis=0)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/analyze")
async def analyze(files: list[UploadFile] = File(..., alias="file")) -> dict[str, Any]:
    if not 1 <= len(files) <= 3:
        raise HTTPException(status_code=400, detail="Upload between one and three images.")

    image_batches = []
    filenames = []
    for file in files:
        if not file.content_type or not file.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="Only image uploads are supported.")
        image_batches.append(prepare_image(await file.read()))
        filenames.append(file.filename or "uploaded image")

    probabilities = np.mean(
        [MODEL.predict(image_batch, verbose=0)[0] for image_batch in image_batches],
        axis=0,
    )
    health_data = calculate_health_score(probabilities)
    health_data["routine"] = build_routine(health_data["dominant_conditions"])
    health_data["filenames"] = filenames
    health_data["images_analyzed"] = len(files)
    return health_data