"""Train and validate the duplicate classifier from officer-reviewed registration pairs."""

import json
import os
import tempfile
import warnings
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from uuid import uuid4

import joblib
import pandas as pd
import psycopg2
from psycopg2 import Binary
from dotenv import load_dotenv
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import GroupShuffleSplit

warnings.filterwarnings("ignore", category=UserWarning)

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "sbms_random_forest_model.pkl"
FEEDBACK_METRICS_PATH = BASE_DIR / "model_metrics" / "duplicate_feedback_metrics.json"
FEATURES = ["name_jaro_winkler", "national_id_levenshtein", "dob_similarity"]
MIN_REVIEWED_PAIRS = 50
MIN_CLASS_COUNT = 10

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")


def _pair_groups(record_ids):
    record_ids = [(str(left), str(right)) for left, right in record_ids]
    parent = {}

    def find(value):
        parent.setdefault(value, value)
        if parent[value] != value:
            parent[value] = find(parent[value])
        return parent[value]

    def union(left, right):
        root_left, root_right = find(left), find(right)
        if root_left != root_right:
            parent[root_right] = root_left

    for left, right in record_ids:
        union(left, right)
    return [find(left) for left, _ in record_ids]


def _metrics(model, features, labels):
    predictions = model.predict(features)
    return {
        "accuracy": float(accuracy_score(labels, predictions)),
        "precision": float(precision_score(labels, predictions, zero_division=0)),
        "recall": float(recall_score(labels, predictions, zero_division=0)),
        "f1": float(f1_score(labels, predictions, zero_division=0)),
    }


def _load_feedback():
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is required to read officer-reviewed feedback.")
    query = '''
        SELECT "record_1", "record_2", "name_jaro_winkler",
               "national_id_levenshtein", "dob_similarity", "human_label"
        FROM "ActiveLearningFeedback"
        WHERE "review_action" IN ('Confirmed Duplicate', 'Kept Both')
        ORDER BY "createdAt"
    '''
    with psycopg2.connect(DATABASE_URL) as connection:
        return pd.read_sql_query(query, connection)


def _load_incumbent():
    with psycopg2.connect(DATABASE_URL) as connection:
        with connection.cursor() as cursor:
            cursor.execute('''
                SELECT "modelBytes" FROM "DuplicateModelArtifact"
                WHERE "isActive" = TRUE
                ORDER BY "createdAt" DESC LIMIT 1
            ''')
            row = cursor.fetchone()
    if row:
        return joblib.load(BytesIO(bytes(row[0])))
    return joblib.load(MODEL_PATH) if MODEL_PATH.is_file() else None


def run_active_learning_loop():
    feedback = _load_feedback()
    if len(feedback) < MIN_REVIEWED_PAIRS:
        raise RuntimeError(
            f"Need at least {MIN_REVIEWED_PAIRS} reviewed pairs before retraining; found {len(feedback)}."
        )

    counts = feedback["human_label"].value_counts().to_dict()
    if any(counts.get(label, 0) < MIN_CLASS_COUNT for label in (0, 1)):
        raise RuntimeError(
            f"Need at least {MIN_CLASS_COUNT} reviewed examples of each class; found {counts}."
        )

    if feedback[FEATURES].isnull().any().any():
        raise RuntimeError("Reviewed feedback contains missing model features; no model was changed.")

    x = feedback[FEATURES].astype(float)
    y = feedback["human_label"].astype(int)
    groups = _pair_groups(zip(feedback["record_1"], feedback["record_2"]))
    splitter = GroupShuffleSplit(n_splits=100, test_size=0.2, random_state=42)
    split = None
    for train_idx, test_idx in splitter.split(x, y, groups):
        if y.iloc[train_idx].nunique() == 2 and y.iloc[test_idx].nunique() == 2:
            split = (train_idx, test_idx)
            break
    if split is None:
        raise RuntimeError(
            "Could not form a leakage-resistant holdout containing both labels. "
            "Collect reviewed pairs from more distinct beneficiary identities."
        )

    train_idx, test_idx = split
    x_train, y_train = x.iloc[train_idx], y.iloc[train_idx]
    x_test, y_test = x.iloc[test_idx], y.iloc[test_idx]

    candidate = RandomForestClassifier(
        n_estimators=200,
        class_weight="balanced_subsample",
        random_state=42,
        n_jobs=-1,
    )
    candidate.fit(x_train, y_train)
    candidate_metrics = _metrics(candidate, x_test, y_test)

    incumbent_metrics = None
    incumbent = _load_incumbent()
    if incumbent is not None:
        incumbent_features = list(getattr(incumbent, "feature_names_in_", FEATURES[:getattr(incumbent, "n_features_in_", 2)]))
        unknown = [name for name in incumbent_features if name not in x_test.columns]
        if not unknown:
            incumbent_metrics = _metrics(incumbent, x_test[incumbent_features], y_test)

    deployed = incumbent_metrics is None or (
        candidate_metrics["f1"] >= incumbent_metrics["f1"] and
        candidate_metrics["recall"] >= incumbent_metrics["recall"]
    )
    model_version = f"RandomForest_reviewed_{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}_{uuid4().hex[:8]}"
    candidate._sbms_model_version = model_version
    candidate_buffer = BytesIO()
    joblib.dump(candidate, candidate_buffer)
    model_bytes = candidate_buffer.getvalue()

    report = {
        "evaluation": "officer-reviewed registration candidate pairs",
        "sample_count": int(len(feedback)),
        "training_count": int(len(train_idx)),
        "holdout_count": int(len(test_idx)),
        "class_counts": {str(key): int(value) for key, value in counts.items()},
        "candidate_holdout_metrics": candidate_metrics,
        "incumbent_holdout_metrics": incumbent_metrics,
        "candidate_deployed": bool(deployed),
        "model_version": model_version,
        "deployed_feature_names": FEATURES,
    }
    with psycopg2.connect(DATABASE_URL) as connection:
        with connection.cursor() as cursor:
            if deployed:
                cursor.execute('UPDATE "DuplicateModelArtifact" SET "isActive" = FALSE WHERE "isActive" = TRUE')
            cursor.execute('''
                INSERT INTO "DuplicateModelArtifact"
                    ("id", "version", "modelBytes", "metrics", "isActive", "createdAt")
                VALUES (%s, %s, %s, %s::jsonb, %s, NOW())
            ''', (
                str(uuid4()), model_version, Binary(model_bytes), json.dumps(report), deployed,
            ))

    if deployed:
        descriptor, temporary_path = tempfile.mkstemp(prefix="duplicate-model-", suffix=".pkl", dir=BASE_DIR)
        os.close(descriptor)
        try:
            with open(temporary_path, "wb") as model_file:
                model_file.write(model_bytes)
            os.replace(temporary_path, MODEL_PATH)
        finally:
            if os.path.exists(temporary_path):
                os.remove(temporary_path)

    FEEDBACK_METRICS_PATH.parent.mkdir(parents=True, exist_ok=True)
    FEEDBACK_METRICS_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    result = run_active_learning_loop()
    print(json.dumps(result))
