from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import joblib
import os

app = FastAPI(title="SBMS Entity Resolution ML Service")

# Load the model on startup
MODEL_PATH = "sbms_random_forest_model.pkl"
try:
    model = joblib.load(MODEL_PATH)
except Exception as e:
    print(f"Warning: Model not found at {MODEL_PATH}. Ensure the file is in the ml-service directory.")
    model = None

class MatchFeatures(BaseModel):
    name_jaro_winkler: float
    national_id_levenshtein: float

@app.get("/")
def health_check():
    return {"status": "ML Service is running", "model_loaded": model is not None}

@app.post("/predict")
def predict_duplicate(features: MatchFeatures):
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded.")
    
    # Format the input for scikit-learn (expects a 2D array)
    input_data = [[
        features.name_jaro_winkler,
        features.national_id_levenshtein
    ]]
    
    # Predict (1 = Duplicate, 0 = Not Duplicate)
    prediction = int(model.predict(input_data)[0])
    
    # Extract probability for the predicted class
    probabilities = model.predict_proba(input_data)[0]
    confidence = float(max(probabilities))

    return {
        "is_duplicate": bool(prediction == 1),
        "confidence": confidence,
        "human_label_required": confidence < 0.85  # Flag for Active Learning feedback
    }