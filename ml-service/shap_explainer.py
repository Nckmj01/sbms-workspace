import shap
import pandas as pd
import numpy as np


class ShapExplainer:
    def __init__(self, model, feature_names: list):
        self.model = model
        self.feature_names = feature_names
        self.explainer = shap.TreeExplainer(self.model)

    def explain_instance(self, feature_dict: dict, predicted_tier: int) -> dict:
        input_data = pd.DataFrame([{col: feature_dict.get(col, 0) for col in self.feature_names}])
        shap_raw = self.explainer.shap_values(input_data)

        # Handle both list and 3D array formats returned by shap
        if isinstance(shap_raw, list):
            instance_shap = shap_raw[predicted_tier][0]
        elif isinstance(shap_raw, np.ndarray) and shap_raw.ndim == 3:
            if shap_raw.shape[1] == len(self.feature_names):
                instance_shap = shap_raw[0, :, predicted_tier]
            else:
                instance_shap = shap_raw[0, predicted_tier, :]
        else:
            instance_shap = np.array(shap_raw)[0]

        contributions = {
            feat: round(float(val), 4)
            for feat, val in zip(self.feature_names, instance_shap)
        }

        # Identify top 3 features by absolute impact
        sorted_factors = sorted(contributions.items(), key=lambda x: abs(x[1]), reverse=True)
        top_features = [item[0] for item in sorted_factors[:3]]

        # Generate human-readable justification summary for the operator
        reasons = []
        for feat, val in sorted_factors[:3]:
            direction = "heightens risk" if val > 0 else "reduces risk"
            clean_feat = feat.replace("_", " ")
            reasons.append(f"{clean_feat} ({direction})")

        justification_text = f"Primary decision drivers: {', '.join(reasons)}."

        return {
            "shap_values": contributions,
            "top_features": top_features,
            "justification_text": justification_text
        }