import pandas as pd
import numpy as np

# 1. Đọc dữ liệu
file_path = 'Data_new_075.csv'
try:
    df = pd.read_csv(file_path)
    print(f"Đã đọc file: {file_path}")
except FileNotFoundError:
    print(f"Lỗi: Không tìm thấy file {file_path}")
    exit()

# 2. Tách cột số và cột chữ
numeric_cols = df.select_dtypes(include=[np.number]).columns
categorical_cols = df.select_dtypes(include=['object']).columns

print("\n--- Bắt đầu xử lý giá trị thiếu (Hybrid Approach) ---")

# --- XỬ LÝ CỘT SỐ ---
for col in numeric_cols:
    if df[col].isnull().sum() > 0:
        missing_before = df[col].isnull().sum()
        
        # BƯỚC 1: Điền bằng trung vị của CHÍNH TRƯỜNG ĐÓ (Group by Institution)
        # Nếu trường A có dữ liệu năm 2020, 2021 nhưng thiếu 2022 -> Lấy median(2020, 2021) điền vào 2022.
        df[col] = df[col].fillna(df.groupby('institution')[col].transform('median'))
        
        missing_after_step1 = df[col].isnull().sum()
        filled_step1 = missing_before - missing_after_step1
        
        # BƯỚC 2: Nếu vẫn còn thiếu (do trường đó thiếu sạch dữ liệu cả 10 năm)
        # -> Điền bằng trung vị TOÀN CỤC (Global Median) của tất cả các trường
        if missing_after_step1 > 0:
            global_median = df[col].median()
            df[col] = df[col].fillna(global_median)
            print(f"-> Cột '{col}':")
            print(f"   + Điền theo trường (Local): {filled_step1} dòng.")
            print(f"   + Điền toàn cục (Global):   {missing_after_step1} dòng (Dùng giá trị: {global_median:.2f}).")
        else:
            print(f"-> Cột '{col}': Đã điền xong 100% bằng dữ liệu nội bộ của trường.")

# --- XỬ LÝ CỘT CHỮ ---
for col in categorical_cols:
    if df[col].isnull().any():
        df[col] = df[col].fillna('Unknown')

# 3. Lưu file
df.to_csv(file_path, index=False)
print(f"\n✅ Đã xử lý xong. Dữ liệu được lưu tại: {file_path}")