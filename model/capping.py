import pandas as pd
import numpy as np

# 1. Đọc dữ liệu
file_path = 'Data_new_075.csv'
output_file = 'Data_Capped.csv'

try:
    df = pd.read_csv(file_path)
    print(f"Đã đọc file: {file_path}")
except FileNotFoundError:
    print(f"Lỗi: Không tìm thấy file {file_path}")
    exit()

# 2. Xác định các cột cần xử lý
# Chỉ lấy các cột số (numeric)
numeric_cols = df.select_dtypes(include=[np.number]).columns

# Danh sách các cột KHÔNG NÊN Capping (Biến mục tiêu, Năm, ID...)
exclude_cols = ['graduation_rate_pct', 'year', 'missing_count']

# Lọc ra danh sách cuối cùng
cols_to_check = [col for col in numeric_cols if col not in exclude_cols]

print(f"\n--- Bắt đầu Capping (Ngưỡng 99%) cho {len(cols_to_check)} cột ---")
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

# 3. Lưu kết quả
df.to_csv(output_file, index=False)

print("\n" + "="*50)
print(f"HOÀN TẤT! Đã xử lý {count_capped} cột.")
print(f"File sạch outlier đã được lưu tại: {output_file}")
print("="*50)