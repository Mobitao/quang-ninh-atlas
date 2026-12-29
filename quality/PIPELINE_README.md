# V21.1 — hướng dẫn sử dụng dữ liệu

Bản này giữ nguyên nguồn và hồ sơ kiểm định của V18/V21. Việc tái tạo lớp phân tích và website được hỗ trợ đầy đủ bằng `python build.py` từ thư mục gốc; không cần cài thư viện Python bên ngoài.

- Dữ liệu gốc 5.044 điểm: GIS/03_Export/quang_ninh_companies.geojson, GIS/02_Processed/quang_ninh_companies.gpkg, quality/business_locations.*.
- Dữ liệu phân tích 5.039 điểm: GIS/03_Export/quang_ninh_companies_analysis.geojson và .csv, GIS/02_Processed/quang_ninh_companies_analysis.gpkg. QGIS và HTML dùng cùng tập ID này.
- V21_aliases.json: tên, ID giữ lại, ID gộp. Năm cặp được gộp theo quy tắc V21, chưa đối chứng thực địa.
- quality/enterprises.csv: bảng pháp nhân có bằng chứng, **3 pháp nhân**, không phải 5.039 công ty.
- DATA_SOURCES.md, DATA_DICTIONARY.md, DATA_QUALITY_REPORT.md và các bảng kiểm định trong quality/ mô tả dữ liệu nguồn 5.044 điểm; không thay thế báo cáo phân tích V21.1. 

Chạy từ gốc:
```
python build.py
python tests/verify-v21_1.py
node tests/test-logic.cjs
node tests/test-routing20.cjs
node tests/test-free-end.cjs
```
Với Python của QGIS (đã cài PyQGIS), có thể thêm `--qgis` vào tests/verify-v21_1.py để kiểm tra tải 6 lớp.
Hướng dẫn pipeline thu thập toàn bộ từ các phiên bản trước được lưu trong docs/archive/PIPELINE_README_V18.md dưới dạng lịch sử. Không chạy nguyên xi: các wrapper tools/expand_companies.py và tools/verify_v6.py không có trong gói này. Bản V21.1 chưa thu thập lại dữ liệu nguồn, không mở rộng geocoding và không xác minh thêm pháp nhân. 
