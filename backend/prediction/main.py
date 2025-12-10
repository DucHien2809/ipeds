import os
import joblib
import numpy as np
import pandas as pd
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

# Import các hàm tiền xử lý 
from artifact.fill_na import fill_missing_values
from artifact.capping import cap_outliers
from artifact.normalize_percent import normalize_percent_columns
from artifact.MinMaxScaling import min_max_scale_and_encode


app = FastAPI()

# Cấu hình CORS - Allow local development and production URLs
ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://localhost:3001",
    # Add your Vercel deployment URLs here when you deploy the backend
    # Example: "https://ipeds-website.vercel.app",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app$",  # Allow all Vercel deployments
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class PredictionRequest(BaseModel):
    data: dict
    model_name: str

@app.get("/")
def health_check():
    return {"status": "ok", "message": "API is running."}

@app.post("/predict")
def predict(request: PredictionRequest):
    try:
        # Chuyển dữ liệu đầu vào thành DataFrame
        input_data = pd.DataFrame([request.data])
        model_name = request.model_name

        # Tiền xử lý dữ liệu
        normalize_data = normalize_percent_columns(input_data)
        fill_data = fill_missing_values(normalize_data)
        capped_data = cap_outliers(fill_data)
        final_data = min_max_scale_and_encode(capped_data)

        print(final_data.head())


        # Load mô hình tương ứng - sử dụng absolute path
        # Get the directory where this file is located
        current_file = Path(__file__)
        backend_dir = current_file.parent
        model_path = backend_dir / "models" / "prediction" / f"{model_name}.pkl"
        
        if not model_path.exists():
            raise HTTPException(status_code=404, detail=f"Model '{model_name}' not found at {model_path}.") 
        
        model = joblib.load(model_path)
        prediction = model.predict(final_data)
        
        return {
            "success": True,
            "prediction": float(prediction[0]),
            "model_used": model_name
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="localhost", port=8000)