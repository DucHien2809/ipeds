import pandas as pd
import numpy as np
import joblib
from pathlib import Path
from sklearn.preprocessing import MinMaxScaler, LabelEncoder

# Import các hàm preprocessing
import sys

# Xác định đường dẫn trước khi import
root = Path(__file__).parent  # Thư mục model/
project_root = root.parent     # Thư mục gốc của project

# Thêm đường dẫn backend/prediction vào sys.path
backend_path = project_root / "backend" / "prediction"
sys.path.insert(0, str(backend_path))

from artifact.normalize_percent import normalize_percent_columns
from artifact.fill_na import fill_missing_values
from artifact.capping import cap_outliers

# Đường dẫn file input (trong cùng thư mục model/)
csv_path = root / "Data_new_075.csv"
if not csv_path.exists():
    raise FileNotFoundError(f"Không tìm thấy {csv_path}")

# Đường dẫn output (lên 1 cấp rồi vào backend)
output_dir = project_root / "backend" / "prediction" / "artifact"
scaler_path = output_dir / "scaler.pkl"
columns_path = output_dir / "scaler_cols.pkl"

print(f"📂 Đang load dữ liệu từ: {csv_path}")
df = pd.read_csv(csv_path)
print(f"✅ Đã load {len(df)} dòng, {len(df.columns)} cột\n")

# Bước 1: Normalize percent columns
print("=" * 50)
print("BƯỚC 1: Normalize percent columns")
print("=" * 50)
df = normalize_percent_columns(df)

# Bước 2: Fill missing values
print("=" * 50)
print("BƯỚC 2: Fill missing values")
print("=" * 50)
df = fill_missing_values(df)

# Bước 3: Capping outliers
print("=" * 50)
print("BƯỚC 3: Capping outliers")
print("=" * 50)
df = cap_outliers(df)

# Bước 4: Rename columns để match với backend
print("=" * 50)
print("BƯỚC 4: Rename columns")
print("=" * 50)
column_mapping = {
    'sat_25th_pct_rw': '25th_pct_sat_rw',
    'bs_2nd_major': 'Bs_2nd_major',
    'ms_2nd_major': 'Ms_2nd_major',
    'phd_2nd_major': 'Phd_2nd_major',
}
df = df.rename(columns=column_mapping)
print("✅ Đã rename columns")

# Bước 5: Drop top_concepts nếu có
if 'top_concepts' in df.columns:
    df = df.drop(columns=['top_concepts'])
    print("✅ Đã drop cột 'top_concepts'")

# Bước 6: Label Encoding cho institution
print("=" * 50)
print("BƯỚC 5: Label Encoding cho institution")
print("=" * 50)
object_cols = df.select_dtypes(include=['object']).columns
if 'institution' in object_cols:
    le = LabelEncoder()
    df['institution'] = le.fit_transform(df['institution'].astype(str))
    print("✅ Đã Label Encode 'institution'")

# Bước 7: One-Hot Encoding cho các categorical khác
print("=" * 50)
print("BƯỚC 6: One-Hot Encoding")
print("=" * 50)
cols_to_ohe = [col for col in object_cols if col != 'institution']
if len(cols_to_ohe) > 0:
    print(f"   One-Hot Encoding cho: {cols_to_ohe}")
    df = pd.get_dummies(df, columns=cols_to_ohe, dtype=int)
    print("✅ Đã One-Hot Encode")

# Bước 8: Đảm bảo có đầy đủ các cột one-hot
print("=" * 50)
print("BƯỚC 7: Đảm bảo đầy đủ one-hot columns")
print("=" * 50)
all_country_codes = ['country_code_AS', 'country_code_FM', 'country_code_GU', 
                     'country_code_PR', 'country_code_US', 'country_code_Unknown']
all_types = ['type_archive', 'type_company', 'type_education', 'type_facility',
             'type_funder', 'type_government', 'type_healthcare', 'type_nonprofit', 'type_other']

for col in all_country_codes + all_types:
    if col not in df.columns:
        df[col] = 0
        print(f"   ✅ Thêm cột thiếu: {col} = 0")

# Bước 9: Drop các cột không dùng để predict
print("=" * 50)
print("BƯỚC 8: Chuẩn bị dữ liệu để fit scaler")
print("=" * 50)
drop_cols = ['graduation_rate_pct', 'year', 'institution']
fit_df = df.drop(columns=[c for c in drop_cols if c in df.columns])
print(f"✅ Đã drop các cột: {[c for c in drop_cols if c in df.columns]}")
print(f"✅ Số cột còn lại để fit scaler: {len(fit_df.columns)}")

# Bước 10: Fit MinMaxScaler
print("=" * 50)
print("BƯỚC 9: Fit MinMaxScaler")
print("=" * 50)
scaler = MinMaxScaler()
scaler.fit(fit_df)
print(f"✅ Đã fit scaler trên {len(fit_df.columns)} cột")
print(f"   Min values (5 đầu): {scaler.data_min_[:5]}")
print(f"   Max values (5 đầu): {scaler.data_max_[:5]}")

# Bước 11: Save scaler và columns
print("=" * 50)
print("BƯỚC 10: Lưu scaler và columns")
print("=" * 50)
output_dir.mkdir(parents=True, exist_ok=True)

joblib.dump(scaler, scaler_path)
joblib.dump(list(fit_df.columns), columns_path)

print(f"✅ Đã lưu scaler vào: {scaler_path}")
print(f"✅ Đã lưu columns vào: {columns_path}")
print(f"✅ Tổng số features: {len(fit_df.columns)}")
print("\n" + "=" * 50)
print("🎉 HOÀN TẤT!")
print("=" * 50)
print(f"\n📁 File scaler.pkl đã được lưu tại: {scaler_path.absolute()}")
print(f"📁 File scaler_cols.pkl đã được lưu tại: {columns_path.absolute()}")