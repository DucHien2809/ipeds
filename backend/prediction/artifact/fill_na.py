import pandas as pd
import numpy as np

def fill_missing_values(df):
    # 1. Tách cột số và cột chữ
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    categorical_cols = df.select_dtypes(include=['object']).columns
    
    # --- XỬ LÝ CỘT SỐ ---
    for col in numeric_cols:
        if df[col].isnull().sum() > 0:
            df[col] = df[col].fillna(0.0)

    # --- XỬ LÝ CỘT CHỮ ---
    for col in categorical_cols:
        if df[col].isnull().any():
            df[col] = df[col].fillna('Unknown')

    print("-> Hoàn tất điền giá trị thiếu cho cột số và cột chữ.")
    return df
