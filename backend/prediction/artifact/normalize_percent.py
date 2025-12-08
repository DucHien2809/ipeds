import pandas as pd
import numpy as np

def normalize_percent_columns(df):
      # 2. Tìm các cột có chứa chữ "percent" hoặc "pct"
    target_cols = [col for col in df.columns if 'percent' in col.lower() or 'pct' in col.lower()]
    print(f"\nTìm thấy các cột tiềm năng: {target_cols}")

    count = 0
    for col in target_cols:
        # Bỏ qua nếu cột toàn dữ liệu rỗng
        if df[col].isnull().all():
            continue
            
        max_val = df[col].max()
        
        # LOGIC LỌC:
        # Nếu max > 100 -> Đây chắc chắn là điểm số (SAT/ACT score ~ 400-800) -> BỎ QUA (theo yêu cầu của bạn)
        if max_val > 100:
            print(f"-> Bỏ qua cột điểm số: {col} (Max value: {max_val})")
            continue
            
        # Nếu 1 < max <= 100 -> Đây là phần trăm dạng 0-100 -> CHIA CHO 100
        if max_val > 1.0:
            print(f"-> Đang chuẩn hóa về [0,1]: {col}")
            df[col] = df[col].apply(lambda x: x / 100.0 if (pd.notnull(x) and x > 1.0) else x)
            count += 1
        else:
            # Nếu max <= 1 -> Đã chuẩn rồi, không làm gì cả
            print(f"-> Cột {col} đã chuẩn [0,1], giữ nguyên.")
            
    print(f"\n--- Hoàn tất chuẩn hóa {count} cột phần trăm về [0,1] ---\n")
    return df
    