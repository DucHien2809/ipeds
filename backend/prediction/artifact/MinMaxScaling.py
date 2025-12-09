import pandas as pd
import numpy as np
from sklearn.preprocessing import LabelEncoder
import joblib
from pathlib import Path

# Lấy đường dẫn tuyệt đối đến file scaler.pkl (cùng thư mục với file này)
scaler_path = Path(__file__).parent / 'scaler.pkl'
min_max_scaler = joblib.load(scaler_path)

# Định nghĩa các cột chuẩn từ Data_Final.csv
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

def min_max_scale_and_encode(df):
    """
    Xử lý data để giống với Data_Final.csv
    """
    # Chuẩn hóa tên cột từ frontend
    column_mapping = {
        'sat_25th_pct_rw': '25th_pct_sat_rw',
        'bs_2nd_major': 'Bs_2nd_major',
        'ms_2nd_major': 'Ms_2nd_major',
        'phd_2nd_major': 'Phd_2nd_major',
    }
    df = df.rename(columns=column_mapping)
    print(f"-> Đã chuẩn hóa tên cột")
    
    # Drop 'top_concepts' nếu có
    if 'top_concepts' in df.columns:
        df = df.drop(columns=['top_concepts'])
        print("-> Đã xóa cột 'top_concepts'.")

    # XỬ LÝ CỘT PHÂN LOẠI (CATEGORICAL)
    object_cols = df.select_dtypes(include=['object']).columns
    print(f"Các cột phân loại tìm thấy: {list(object_cols)}")

    # A. Label Encoding cho 'institution' (High Cardinality)
    if 'institution' in object_cols:
        le = LabelEncoder()
        df['institution'] = le.fit_transform(df['institution'].astype(str))
        print("-> Đã Label Encode 'institution'.")

    # B. One-Hot Encoding cho các cột còn lại (Low Cardinality: type, country_code...)
    cols_to_ohe = [col for col in object_cols if col != 'institution']

    if len(cols_to_ohe) > 0:
        print(f"-> Đang One-Hot Encoding cho: {cols_to_ohe}")
        df = pd.get_dummies(df, columns=cols_to_ohe, dtype=int)

    # C. Đảm bảo có đầy đủ các cột one-hot encoding
    # Thêm các cột thiếu với giá trị 0
    all_country_codes = ['country_code_AS', 'country_code_FM', 'country_code_GU', 
                         'country_code_PR', 'country_code_US', 'country_code_Unknown']
    all_types = ['type_archive', 'type_company', 'type_education', 'type_facility',
                 'type_funder', 'type_government', 'type_healthcare', 'type_nonprofit', 'type_other']
    
    for col in all_country_codes + all_types:
        if col not in df.columns:
            df[col] = 0
            print(f"-> Thêm cột thiếu: {col} = 0")

    # MIN-MAX SCALING (CHO CỘT SỐ)
    # Lấy danh sách cột mà scaler đã được fit (theo đúng thứ tự)
    scaler_cols = list(min_max_scaler.feature_names_in_)
    
    print(f"\n--- Đang Min-Max Scaling cho {len(scaler_cols)} cột ---")
    
    # Kiểm tra các cột thiếu trong df
    missing_cols = [col for col in scaler_cols if col not in df.columns]
    if missing_cols:
        print(f"⚠️ Các cột thiếu trong input: {missing_cols}")
        for col in missing_cols:
            df[col] = 0  # Thêm cột thiếu với giá trị 0
            
    # Đảm bảo thứ tự cột đúng như scaler đã fit
    df_for_scaling = df[scaler_cols].copy()
    print(f"-> Input shape: {df_for_scaling.shape}")
    print(f"-> Input values (5 cột đầu): {df_for_scaling.iloc[0, :5].tolist()}")
    
    scaled_values = min_max_scaler.transform(df_for_scaling)
    df[scaler_cols] = scaled_values
    
    print(f"-> Đã scale {len(scaler_cols)} cột về [0, 1]")
    print(f"-> Scaled values (5 cột đầu): {scaled_values[0, :5].tolist()}")

    # Đảm bảo thứ tự cột giống Data_Final.csv
    # Loại bỏ graduation_rate_pct (target), year và institution (không dùng để predict)
    final_cols = [col for col in EXPECTED_COLUMNS 
                  if col in df.columns 
                  and col not in ['graduation_rate_pct', 'year', 'institution']]
    df = df[final_cols]
    
    print(f"\n✅ Kích thước dữ liệu sau khi xử lý: {df.shape}")
    print(f"✅ Các cột cuối cùng (first 10): {list(df.columns[:10])}")
    print("-> Đã lưu dữ liệu cuối cùng vào models/debug_final_data.csv")
    return df
