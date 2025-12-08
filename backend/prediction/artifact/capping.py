import pandas as pd
import numpy as np

def cap_outliers(df):
    # 2. Xác định các cột cần xử lý
    # Chỉ lấy các cột số (numeric)
    numeric_cols = df.select_dtypes(include=[np.number]).columns

    # Danh sách các cột KHÔNG NÊN Capping (Biến mục tiêu, Năm, ID...)
    exclude_cols = ['graduation_rate_pct', 'year', 'missing_count']

    # Lọc ra danh sách cuối cùng
    cols_to_check = [col for col in numeric_cols if col not in exclude_cols]

    count_capped = 0

    for col in cols_to_check:
        # Bỏ qua nếu cột toàn dữ liệu rỗng
        if df[col].isnull().all():
            continue
            
        # Tính toán ngưỡng 99%
        p99 = df[col].quantile(0.99)
        max_val = df[col].max()
        
        # Kiểm tra: Nếu giá trị lớn nhất vượt xa ngưỡng 99% -> Cần Cap
        # (Dùng so sánh > p99 là đủ để bắt outlier phía trên)
        if max_val > p99:
            # Đếm số lượng dòng bị ảnh hưởng
            n_outliers = (df[col] > p99).sum()
            
            # Thực hiện thay thế: Những giá trị > p99 sẽ được gán bằng p99
            df[col] = np.where(df[col] > p99, p99, df[col])
            
            print(f"-> Cột '{col}':")
            print(f"   + Max cũ: {max_val:,.2f}")
            print(f"   + Ngưỡng trần (99%): {p99:,.2f}")
            print(f"   + Đã gọt bớt {n_outliers} dòng ngoại lai.")
            count_capped += 1
    
    print(f"\n--- Hoàn tất capping ngoại lai cho {count_capped} cột số ---\n")
    return df