"""
Vercel Serverless Function for ML Prediction
This file contains all preprocessing logic inline to work with Vercel's Python runtime
"""
from http.server import BaseHTTPRequestHandler
import json
import os
import sys
from pathlib import Path

# Add backend path to sys.path for importing artifacts
BACKEND_PATH = Path(__file__).parent.parent / "backend" / "prediction"
sys.path.insert(0, str(BACKEND_PATH))

import pandas as pd
import numpy as np
import joblib
from sklearn.preprocessing import LabelEncoder

# ============================================================
# Preprocessing Functions (inline to avoid import issues)
# ============================================================

def normalize_percent_columns(df):
    """Normalize percent columns to [0,1] range"""
    target_cols = [col for col in df.columns if 'percent' in col.lower() or 'pct' in col.lower()]
    
    for col in target_cols:
        if df[col].isnull().all():
            continue
        max_val = df[col].max()
        if max_val > 100:
            continue  # Skip score columns (SAT/ACT)
        if max_val > 1.0:
            df[col] = df[col].apply(lambda x: x / 100.0 if (pd.notnull(x) and x > 1.0) else x)
    
    return df


def fill_missing_values(df):
    """Fill missing values - numeric with 0, categorical with 'Unknown'"""
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    categorical_cols = df.select_dtypes(include=['object']).columns
    
    for col in numeric_cols:
        if df[col].isnull().sum() > 0:
            df[col] = df[col].fillna(0.0)
    
    for col in categorical_cols:
        if df[col].isnull().any():
            df[col] = df[col].fillna('Unknown')
    
    return df


def cap_outliers(df):
    """Cap outliers at 99th percentile"""
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    exclude_cols = ['graduation_rate_pct', 'year', 'missing_count']
    cols_to_check = [col for col in numeric_cols if col not in exclude_cols]
    
    for col in cols_to_check:
        if df[col].isnull().all():
            continue
        p99 = df[col].quantile(0.99)
        max_val = df[col].max()
        if max_val > p99:
            df[col] = np.where(df[col] > p99, p99, df[col])
    
    return df


# Expected columns from Data_Final.csv
EXPECTED_COLUMNS = [
    'tuition_fee', 'book_and_supplies', 'food_housing_on_campus',
    'other_expenses_on_campus', 'food_housing_off_campus',
    'other_expenses_off_campus', 'other_expenses_off_campus_family',
    'total_num_applicant', 'total_percent_admitted',
    'total_percent_admitted_enrolled', 'num_submitted_sat',
    'pct_submitted_sat', 'num_submitted_act', 'pct_submitted_act',
    '25th_pct_sat_rw', 'total_enrollment', 'international_student_percent',
    'Bs_2nd_major', 'Ms_2nd_major', 'Phd_2nd_major', 'pct_awarded_aid',
    'pct_awarded_pell_grant', 'avg_amount_awarded_pell_grant',
    'tuition_revenue_per_fte', 'private_revenue_per_fte',
    'academic_affairs_num_fte', 'physical_item_circulation',
    'digital_item_circulation', 'works_count', 'cited_by_count',
    'research_intensity', 'citation_impact', 'research_efficiency', 'year',
    'institution', 'country_code_AS', 'country_code_FM', 'country_code_GU',
    'country_code_PR', 'country_code_US', 'country_code_Unknown',
    'type_archive', 'type_company', 'type_education', 'type_facility',
    'type_funder', 'type_government', 'type_healthcare', 'type_nonprofit',
    'type_other'
]

# Load scaler once at module level
SCALER_PATH = BACKEND_PATH / "artifact" / "scaler.pkl"
MIN_MAX_SCALER = None

def get_scaler():
    global MIN_MAX_SCALER
    if MIN_MAX_SCALER is None:
        MIN_MAX_SCALER = joblib.load(SCALER_PATH)
    return MIN_MAX_SCALER


def min_max_scale_and_encode(df):
    """Scale and encode features to match training data format"""
    # Column name mapping from frontend to model format
    column_mapping = {
        'sat_25th_pct_rw': '25th_pct_sat_rw',
        'bs_2nd_major': 'Bs_2nd_major',
        'ms_2nd_major': 'Ms_2nd_major',
        'phd_2nd_major': 'Phd_2nd_major',
    }
    df = df.rename(columns=column_mapping)
    
    # Drop 'top_concepts' if present
    if 'top_concepts' in df.columns:
        df = df.drop(columns=['top_concepts'])
    
    # Handle categorical columns
    object_cols = df.select_dtypes(include=['object']).columns
    
    # Label Encoding for 'institution'
    if 'institution' in object_cols:
        le = LabelEncoder()
        df['institution'] = le.fit_transform(df['institution'].astype(str))
    
    # One-Hot Encoding for other categorical columns
    cols_to_ohe = [col for col in object_cols if col != 'institution']
    if len(cols_to_ohe) > 0:
        df = pd.get_dummies(df, columns=cols_to_ohe, dtype=int)
    
    # Add missing one-hot columns with 0
    all_country_codes = ['country_code_AS', 'country_code_FM', 'country_code_GU', 
                         'country_code_PR', 'country_code_US', 'country_code_Unknown']
    all_types = ['type_archive', 'type_company', 'type_education', 'type_facility',
                 'type_funder', 'type_government', 'type_healthcare', 'type_nonprofit', 'type_other']
    
    for col in all_country_codes + all_types:
        if col not in df.columns:
            df[col] = 0
    
    # Min-Max Scaling
    scaler = get_scaler()
    scaler_cols = list(scaler.feature_names_in_)
    
    # Add missing columns
    for col in scaler_cols:
        if col not in df.columns:
            df[col] = 0
    
    # Scale
    df_for_scaling = df[scaler_cols].copy()
    scaled_values = scaler.transform(df_for_scaling)
    df[scaler_cols] = scaled_values
    
    # Final column selection
    final_cols = [col for col in EXPECTED_COLUMNS 
                  if col in df.columns 
                  and col not in ['graduation_rate_pct', 'year', 'institution']]
    df = df[final_cols]
    
    return df


def load_model(model_name: str):
    """Load a prediction model by name"""
    model_path = BACKEND_PATH / "models" / "prediction" / f"{model_name}.pkl"
    if not model_path.exists():
        raise FileNotFoundError(f"Model '{model_name}' not found at {model_path}")
    return joblib.load(model_path)


def predict(data: dict, model_name: str) -> dict:
    """Run prediction pipeline"""
    try:
        # Convert input to DataFrame
        input_data = pd.DataFrame([data])
        
        # Preprocessing pipeline
        normalized = normalize_percent_columns(input_data)
        filled = fill_missing_values(normalized)
        capped = cap_outliers(filled)
        final = min_max_scale_and_encode(capped)
        
        # Load model and predict
        model = load_model(model_name)
        prediction = model.predict(final)
        
        return {
            "success": True,
            "prediction": float(prediction[0]),
            "model_used": model_name
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {
            "success": False,
            "error": str(e)
        }


# ============================================================
# Vercel Handler
# ============================================================

class handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        """Handle CORS preflight requests"""
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
    
    def do_POST(self):
        """Handle prediction requests"""
        try:
            # Read request body
            content_length = int(self.headers.get('Content-Length', 0))
            post_data = self.rfile.read(content_length)
            request = json.loads(post_data.decode('utf-8'))
            
            # Extract data and model name
            data = request.get('data', {})
            model_name = request.get('model_name', 'random_forest')
            
            # Run prediction
            result = predict(data, model_name)
            
            # Send response
            self.send_response(200 if result.get('success') else 500)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(result).encode('utf-8'))
            
        except Exception as e:
            self.send_response(500)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            error_response = {"success": False, "error": str(e)}
            self.wfile.write(json.dumps(error_response).encode('utf-8'))
    
    def do_GET(self):
        """Health check endpoint"""
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        response = {"status": "ok", "message": "Prediction API is running on Vercel"}
        self.wfile.write(json.dumps(response).encode('utf-8'))

