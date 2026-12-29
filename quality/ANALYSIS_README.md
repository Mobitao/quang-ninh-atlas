# Hồ sơ phân tích đang sử dụng

- 5.044 quan sát nguồn trong business_locations.* và lớp nguồn GIS; 5.038 điểm phân tích trong GIS/03_Export/quang_ninh_companies_analysis.*, GIS/02_Processed/quang_ninh_companies_analysis.gpkg và data/runtime/companies.js.
- V21_aliases.json là tên tệp tương thích lịch sử, chứa 6 cặp ID hợp nhất. Các bản ghi nguồn không bị xóa.
- Case Chợ Trung tâm Uông Bí được hợp nhất dựa trên trùng tên, tọa độ và ID Meta; giữ nguồn bán lẻ, không khẳng định xác minh pháp nhân. Xem docs/TECHNICAL_VALIDATION.md và analysis_dedup.csv.
- area_comparison.csv và geometry_audit.json là kết quả đo hình học WGS84 và đối chiếu thuộc tính. Ranh tỉnh hiển thị là hợp 54 đơn vị; diện tích thuộc tính không thay bằng diện tích polygon.
- Các tệp DATA_QUALITY_REPORT, data_quality_report.json, ward_coverage.csv và các hồ sơ nguồn trước đó mô tả tập nguồn, không phải kết quả thống kê của tập phân tích đã hợp nhất.
