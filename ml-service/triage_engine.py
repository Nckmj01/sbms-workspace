from pathlib import Path
import joblib
import pandas as pd
import numpy as np


class TriageEngine:
    FEATURE_COLS = [
        "income_index",
        "is_informal_settlement",
        "bursary_dependence",
        "commute_distance_km",
        "displacement_history",
        "elevation_dem",
        "distance_to_river_m",
        "is_flood_zone",
        "rainfall_mm",
        "assistance_history_count"
    ]

    TIER_MAPPING = {
        0: "Tier 3: General Support",
        1: "Tier 2: Priority Aid",
        2: "Tier 1: Emergency Disbursal"
    }

    def __init__(self, model_path: Path):
        self.model_path = model_path
        self.model = None
        self.load_model()

    def load_model(self):
        if not self.model_path.exists():
            raise FileNotFoundError(f"Model file not found at: {self.model_path}")
        self.model = joblib.load(self.model_path)

    def predict(self, feature_dict: dict) -> dict:
        if self.model is None:
            raise RuntimeError("Model is not loaded.")

        # Ensure features are arranged in the exact order expected by the model
        input_data = pd.DataFrame([{col: feature_dict.get(col, 0) for col in self.FEATURE_COLS}])

        prediction = int(self.model.predict(input_data)[0])
        probabilities = self.model.predict_proba(input_data)[0]
        confidence = float(probabilities[prediction])

        return {
            "tier": prediction,
            "tier_label": self.TIER_MAPPING.get(prediction, "Unknown"),
            "confidence": round(confidence, 4),
            "probabilities": {
                self.TIER_MAPPING[i]: round(float(prob), 4)
                for i, prob in enumerate(probabilities)
            },
            "model_version": "XGBoost_Triage_v1"
        }