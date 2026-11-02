from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from pathlib import Path
import pandas as pd
import joblib
import subprocess

app = FastAPI(
    title="SBMS ML Service",
    description="Duplicate Detection and Beneficiary Priority Scoring",
    version="1.0.0"
)

# Resolve paths relative to the current file
BASE_DIR = Path(__file__).resolve().parent
DUPLICATE_MODEL_PATH = BASE_DIR / "sbms_random_forest_model.pkl"
PRIORITY_MODEL_PATH = BASE_DIR / "priority_scoring_pipeline.pkl"

duplicate_model = None
priority_pipeline = None

@app.on_event("startup")
async def load_models():
    """Load models and preprocessing artefacts at startup, not on every prediction[cite: 24]."""
    global duplicate_model, priority_pipeline
    try:
        if DUPLICATE_MODEL_PATH.exists():
            duplicate_model = joblib.load(DUPLICATE_MODEL_PATH)
        if PRIORITY_MODEL_PATH.exists():
            priority_pipeline = joblib.load(PRIORITY_MODEL_PATH)
    except Exception as e:
        print(f"Failed to load models: {e}")

# Request Validation Schemas[cite: 24]
class DuplicateRequest(BaseModel):
    name_jaro_winkler: float = Field(..., ge=0.0, le=1.0)
    national_id_levenshtein: float = Field(..., ge=0.0, le=1.0)

class PriorityRequest(BaseModel):
    age: int = Field(..., ge=0, le=120)
    assistance_history_count: int = Field(..., ge=0)
    category: str = Field(..., pattern="^(Student|Staff|Community)$")

@app.get("/health")
async def health_check():
    """Lightweight endpoint to report readiness[cite: 24]."""
    if duplicate_model is None or priority_pipeline is None:
        raise HTTPException(status_code=503, detail="Models not fully loaded")
    return {"status": "healthy", "duplicate_model": "loaded", "priority_pipeline": "loaded"}

@app.post("/predict/duplicate")
async def predict_duplicate(req: DuplicateRequest):
    if duplicate_model is None:
        raise HTTPException(status_code=503, detail="Duplicate model unavailable")
    
    # Random Forest expects a 2D array
    features = [[req.name_jaro_winkler, req.national_id_levenshtein]]
    prediction = duplicate_model.predict(features)[0]
    probability = duplicate_model.predict_proba(features)[0][1]
    
    return {
        "is_duplicate": bool(prediction),
        "duplicate_probability": float(probability),
        "model_version": "RandomForest_v1"
    }


@app.post("/api/ml/retrain/duplicate")
async def trigger_duplicate_retrain():
    """Trigger the standalone active learning retraining script safely in the background."""
    try:
        # Run retrain.py as a subprocess so it doesn't block FastAPI
        result = subprocess.run(
            ["python", "retrain.py"],
            capture_output=True,
            text=True,
            check=True
        )
        return {
            "status": "success",
            "message": "Retraining script executed successfully.",
            "output": result.stdout
        }
    except subprocess.CalledProcessError as e:
        raise HTTPException(
            status_code=500,
            detail=f"Retraining script failed: {e.stderr}"
        )

@app.post("/predict/priority")
async def predict_priority(req: PriorityRequest):
    if priority_pipeline is None:
        raise HTTPException(status_code=503, detail="Priority model unavailable")
        
    # The pipeline requires a DataFrame with column names matching the OneHotEncoder[cite: 12]
    features = pd.DataFrame([{
        "age": req.age,
        "assistance_history_count": req.assistance_history_count,
        "category": req.category
    }])
    
    prediction = priority_pipeline.predict(features)[0]
    priority_map = {0: "Low", 1: "Medium", 2: "High"}
    
    return {
        "priority_score": int(prediction),
        "priority_label": priority_map.get(int(prediction), "Unknown"),
        "model_version": "GradientBoosting_Pipeline_v1"
    }