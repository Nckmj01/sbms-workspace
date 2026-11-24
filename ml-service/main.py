from pathlib import Path
from io import BytesIO
import json
import os
import re
import secrets
import subprocess
import joblib
import pandas as pd
import psycopg2
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from triage_engine import TriageEngine
from shap_explainer import ShapExplainer

load_dotenv()

app = FastAPI(
    title="SBMS ML Service",
    description="Duplicate Detection and Automated Flood Triage Intelligence",
    version="2.0.0"
)

# Resolve model paths relative to the script directory
BASE_DIR = Path(__file__).resolve().parent
DUPLICATE_MODEL_PATH = BASE_DIR / "sbms_random_forest_model.pkl"
TRIAGE_MODEL_PATH = BASE_DIR / "triage_xgboost_pipeline.pkl"
METRICS_DIR = BASE_DIR / "model_metrics"
DUPLICATE_METRICS_PATH = METRICS_DIR / "duplicate_model_metrics.json"
DUPLICATE_FEEDBACK_METRICS_PATH = METRICS_DIR / "duplicate_feedback_metrics.json"
TRIAGE_METRICS_PATH = METRICS_DIR / "triage_model_metrics.json"

duplicate_model = None
triage_engine = None
shap_explainer = None


def load_required_model(path: Path, model_name: str):
    """Load a required model artifact and fail startup with an actionable error."""
    if not path.is_file():
        raise RuntimeError(f"Required {model_name} artifact is missing: {path}")

    try:
        return joblib.load(path)
    except Exception as exc:
        raise RuntimeError(f"Could not load {model_name} artifact at {path}: {exc}") from exc


def load_duplicate_model():
    """Prefer the active database artifact so retraining survives service restarts."""
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        try:
            with psycopg2.connect(database_url) as connection:
                with connection.cursor() as cursor:
                    cursor.execute('''
                        SELECT "modelBytes", "version" FROM "DuplicateModelArtifact"
                        WHERE "isActive" = TRUE
                        ORDER BY "createdAt" DESC LIMIT 1
                    ''')
                    row = cursor.fetchone()
            if row:
                model = joblib.load(BytesIO(bytes(row[0])))
                model._sbms_model_version = row[1]
                return model
        except Exception:
            # Until the migration is deployed, startup can still use the bundled artifact.
            print("Active duplicate artifact lookup unavailable; loading bundled model.")
    model = load_required_model(DUPLICATE_MODEL_PATH, "duplicate detection model")
    model._sbms_model_version = "Bundled_RandomForest"
    return model


@app.on_event("startup")
async def load_models():
    """Load model pipelines into memory at service startup."""
    global duplicate_model, triage_engine, shap_explainer

    duplicate_model = load_duplicate_model()
    triage_engine = TriageEngine(TRIAGE_MODEL_PATH)
    shap_explainer = ShapExplainer(triage_engine.model, TriageEngine.FEATURE_COLS)
    print("Duplicate detection and triage model artifacts loaded successfully.")


# Request validation schemas
class DuplicateRequest(BaseModel):
    name_jaro_winkler: float = Field(..., ge=0.0, le=1.0)
    national_id_levenshtein: float = Field(..., ge=0.0, le=1.0)
    dob_similarity: float = Field(default=0.5, ge=0.0, le=1.0)


class TriageRequest(BaseModel):
    income_index: int = Field(..., ge=1, le=5, description="HEF Band 1 to 5")
    is_informal_settlement: int = Field(..., ge=0, le=1)
    bursary_dependence: int = Field(..., ge=0, le=3)
    commute_distance_km: float = Field(..., ge=0.0)
    displacement_history: int = Field(..., ge=0)
    elevation_dem: float = Field(..., description="Elevation in meters")
    distance_to_river_m: float = Field(..., ge=0.0)
    is_flood_zone: int = Field(..., ge=0, le=1)
    rainfall_mm: float = Field(..., ge=0.0)
    assistance_history_count: int = Field(..., ge=0)


# Service Endpoints
@app.get("/health")
async def health_check():
    models = {
        "duplicate_model": "loaded" if duplicate_model is not None else "unavailable",
        "triage_engine": "loaded" if triage_engine is not None else "unavailable"
    }
    if any(status != "loaded" for status in models.values()):
        raise HTTPException(status_code=503, detail={"status": "not_ready", "models": models})
    return {"status": "healthy", **models}


@app.get("/metrics")
async def evaluation_metrics():
    """Return benchmark results and any held-out officer-reviewed registration evaluation."""
    try:
        with DUPLICATE_METRICS_PATH.open(encoding="utf-8") as metrics_file:
            duplicate_raw = json.load(metrics_file)
        with TRIAGE_METRICS_PATH.open(encoding="utf-8") as metrics_file:
            triage_raw = json.load(metrics_file)
    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=503, detail=f"Evaluation metrics are unavailable: {exc}") from exc

    duplicate = duplicate_raw.get("final_test_evaluation", {})
    duplicate_cm = duplicate.get("Confusion_Matrix", [])
    duplicate_samples = sum(sum(row) for row in duplicate_cm)
    triage = triage_raw.get("metrics", {})
    try:
        with DUPLICATE_FEEDBACK_METRICS_PATH.open(encoding="utf-8") as metrics_file:
            duplicate_feedback = json.load(metrics_file)
    except (OSError, json.JSONDecodeError):
        duplicate_feedback = None
    if duplicate_feedback is None and os.getenv("DATABASE_URL"):
        try:
            with psycopg2.connect(os.getenv("DATABASE_URL")) as connection:
                with connection.cursor() as cursor:
                    cursor.execute('''
                        SELECT "metrics" FROM "DuplicateModelArtifact"
                        ORDER BY "createdAt" DESC LIMIT 1
                    ''')
                    row = cursor.fetchone()
            if row:
                duplicate_feedback = row[0]
        except Exception:
            duplicate_feedback = None
    return {
        "duplicate": {
            "model": "Random Forest",
            "evaluationScope": "Febrl2 benchmark candidate pairs; not an evaluation of the registration candidate-generation flow",
            "representsRegistrationFlow": False,
            "evaluationSplit": "stratified held-out test set",
            "testSamples": duplicate_raw.get("test_sample_count", duplicate_samples),
            "accuracy": duplicate.get("Accuracy"),
            "precision": duplicate.get("Precision"),
            "recall": duplicate.get("Recall"),
            "f1": duplicate.get("F1-Score"),
            "confusionMatrix": duplicate_cm,
            "featureImportances": duplicate.get("Feature_Importances", {}),
        },
        "duplicateReviewedRegistration": duplicate_feedback,
        "triage": {
            "model": "XGBoost",
            "runId": triage_raw.get("run_id"),
            "evaluationTimestamp": triage_raw.get("evaluation_timestamp"),
            "evaluationSplit": "stratified held-out test set",
            "testSamples": triage_raw.get("test_sample_count", int(triage_raw.get("classification_report", {}).get("weighted avg", {}).get("support", 0))),
            "accuracy": triage.get("accuracy"),
            "macroF1": triage.get("macro_f1"),
            "weightedF1": triage.get("weighted_f1"),
            "classificationReport": triage_raw.get("classification_report", {}),
            "confusionMatrix": triage_raw.get("confusion_matrix", []),
        },
    }


@app.post("/predict/duplicate")
async def predict_duplicate(req: DuplicateRequest):
    if duplicate_model is None:
        raise HTTPException(status_code=503, detail="Duplicate model unavailable")
    
    # Use the model's recorded feature contract so both current and legacy models work.
    supported_features = {
        "name_jaro_winkler": req.name_jaro_winkler,
        "national_id_levenshtein": req.national_id_levenshtein,
        "dob_similarity": req.dob_similarity,
    }
    model_features = list(getattr(duplicate_model, "feature_names_in_", []))
    if not model_features:
        feature_count = getattr(duplicate_model, "n_features_in_", 2)
        model_features = ["name_jaro_winkler", "national_id_levenshtein", "dob_similarity"][:feature_count]
    missing_features = [name for name in model_features if name not in supported_features]
    if missing_features:
        raise HTTPException(status_code=500, detail=f"Duplicate model has unsupported input features: {missing_features}")

    features = pd.DataFrame([{name: supported_features[name] for name in model_features}])

    prediction = duplicate_model.predict(features)[0]
    probabilities = duplicate_model.predict_proba(features)[0]
    classes = list(getattr(duplicate_model, "classes_", range(len(probabilities))))
    duplicate_class_index = classes.index(1) if 1 in classes else int(prediction)
    probability = probabilities[duplicate_class_index]
    return {
        "is_duplicate": bool(prediction),
        "duplicate_probability": float(probability),
        "model_version": getattr(duplicate_model, "_sbms_model_version", f"RandomForest_{len(model_features)}feature")
    }


@app.post("/predict/triage")
async def predict_triage(req: TriageRequest):
    """Predicts humanitarian triage tier using dual-layered XGBoost model."""
    if triage_engine is None:
        raise HTTPException(status_code=503, detail="Triage engine is unavailable. Ensure model artifact is present.")

    feature_dict = req.dict()
    result = triage_engine.predict(feature_dict)
    return result


@app.post("/explain/triage")
async def explain_triage(req: TriageRequest):
    """Generates per-instance SHAP feature contributions and justification for the triage assessment."""
    if triage_engine is None or shap_explainer is None:
        raise HTTPException(status_code=503, detail="Triage engine or SHAP explainer is unavailable.")

    feature_dict = req.dict()
    prediction_result = triage_engine.predict(feature_dict)
    explanation = shap_explainer.explain_instance(feature_dict, prediction_result["tier"])

    return {
        **prediction_result,
        **explanation
    }


@app.post("/api/ml/retrain/duplicate")
async def trigger_duplicate_retrain(x_ml_retrain_token: str = Header(default="")):
    global duplicate_model
    expected_token = os.getenv("ML_RETRAIN_TOKEN", "")
    if not expected_token or not secrets.compare_digest(x_ml_retrain_token, expected_token):
        raise HTTPException(status_code=403, detail="Authorized backend retraining access is required.")
    try:
        result = subprocess.run(
            ["python", "retrain.py"],
            capture_output=True,
            text=True,
            check=True
        )
        # Replace the in-memory artifact only after the training script has
        # completed validation and atomically written an accepted model.
        duplicate_model = load_duplicate_model()
        return {
            "status": "success",
            "message": "Reviewed-pair retraining and validation completed.",
            "metrics": json.loads(result.stdout.strip().splitlines()[-1]),
            "output": result.stdout
        }
    except subprocess.CalledProcessError as e:
        output = e.stderr.strip() or e.stdout.strip()
        runtime_error = re.findall(r"RuntimeError:\s*([^\r\n]+)", output)
        detail = runtime_error[-1] if runtime_error else "Retraining failed. Check the ML service logs."
        raise HTTPException(status_code=422, detail=detail)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Could not load the validated duplicate model: {e}")
