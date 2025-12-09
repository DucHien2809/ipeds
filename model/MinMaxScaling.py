import pandas as pd
import numpy as np
from sklearn.preprocessing import MinMaxScaler, LabelEncoder

# 1. Đọc dữ liệu đã xử lý Outlier
file_path = 'Data_Capped.csv'
try:
    df = pd.read_csv(file_path)
    print(f"Đã đọc file: {file_path}")
except FileNotFoundError:
    print("Lỗi: Không tìm thấy file Data_Capped.csv.")
    exit()

# 2. XỬ LÝ SƠ BỘ (DROP CỘT KHÔNG CẦN THIẾT)
# Drop 'top_concepts' vì nó là list phức tạp, không phù hợp để OHE nguyên chuỗi
if 'top_concepts' in df.columns:
    df = df.drop(columns=['top_concepts'])
    print("-> Đã xóa cột 'top_concepts'.")

# 3. XỬ LÝ CỘT PHÂN LOẠI (CATEGORICAL)
object_cols = df.select_dtypes(include=['object']).columns
print(f"Các cột phân loại tìm thấy: {list(object_cols)}")

# A. Label Encoding cho 'institution' (High Cardinality)
if 'institution' in object_cols:
    le = LabelEncoder()
    df['institution'] = le.fit_transform(df['institution'].astype(str))
    
    # Lưu mapping để tra cứu sau này
    mapping = pd.DataFrame({'Institution_Name': le.classes_, 'Encoded_ID': range(len(le.classes_))})
    mapping.to_csv('school_id_mapping.csv', index=False)
    print("-> Đã Label Encode 'institution' và lưu mapping.")

# B. One-Hot Encoding cho các cột còn lại (Low Cardinality: type, country_code...)
# Lọc ra các cột object trừ 'institution' (đã xử lý ở trên)
cols_to_ohe = [col for col in object_cols if col != 'institution']

if len(cols_to_ohe) > 0:
    print(f"-> Đang One-Hot Encoding cho: {cols_to_ohe}")
    # dtype=int để ra số 0/1 thay vì True/False
    df = pd.get_dummies(df, columns=cols_to_ohe, dtype=int)

# 4. MIN-MAX SCALING (CHO CỘT SỐ)
numeric_cols = df.select_dtypes(include=[np.number]).columns
# Trừ cột mục tiêu và các cột ID/Năm
cols_to_scale = [col for col in numeric_cols if col not in ['graduation_rate_pct', 'year', 'institution', 'missing_count']]

print(f"\n--- Đang Min-Max Scaling cho {len(cols_to_scale)} cột ---")
scaler = MinMaxScaler()
df[cols_to_scale] = scaler.fit_transform(df[cols_to_scale])

# 5. LƯU FILE CUỐI CÙNG
output_file = 'Data_Final.csv'
df.to_csv(output_file, index=False)

print("\n" + "="*50)
print(f"✅ HOÀN TẤT! File '{output_file}' đã sẵn sàng.")
print(f"Kích thước dữ liệu sau khi OHE: {df.shape}")
print("="*50)