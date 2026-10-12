import pandas as pd
import psycopg2
import joblib
import os
import warnings
from sklearn.ensemble import RandomForestClassifier
from dotenv import load_dotenv

warnings.filterwarnings('ignore', category=UserWarning)

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")

def run_active_learning_loop():
    print("Initiating Active Learning Retraining Loop...")
    
    try:
        conn = psycopg2.connect(DATABASE_URL)
        query = 'SELECT name_jaro_winkler, national_id_levenshtein, human_label as label FROM "ActiveLearningFeedback"'
        new_feedback_df = pd.read_sql_query(query, conn)
        conn.close()
    except Exception as e:
        print(f"Database connection failed: {e}")
        return

    if new_feedback_df.empty:
        print("No new manual feedback found in PostgreSQL. Model is up to date.")
        return
        
    print(f"Pulled {len(new_feedback_df)} newly verified records from Beneficiary Officers.")

    try:
        historical_df = pd.read_csv("febrl2_blocked_similarity_features.csv") 
        historical_df = historical_df.rename(columns={'is_duplicate': 'label'})
    except FileNotFoundError:
        print("Error: 'febrl2_blocked_similarity_features.csv' not found in ml-service.")
        return

    print("Merging human feedback with baseline data and retraining Random Forest...")
    combined_df = pd.concat([historical_df, new_feedback_df], ignore_index=True)

    X = combined_df[['name_jaro_winkler', 'national_id_levenshtein']]
    y = combined_df['label']

    champion_model = RandomForestClassifier(n_estimators=100, random_state=42)
    champion_model.fit(X, y)

    print("Saving the newly upgraded champion model...")
    joblib.dump(champion_model, "sbms_random_forest_model.pkl")
    
    print("Active Learning pipeline executed successfully!")

if __name__ == "__main__":
    run_active_learning_loop()