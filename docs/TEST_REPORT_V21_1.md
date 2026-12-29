# Kết quả kiểm thử V21.1 — 27/12/2026

Các kiểm tra sau được chạy trên phiên bản V21.1 tại môi trường phát triển, không chỉ sao chép báo cáo cũ.

| Hạng mục | Kết quả |
|---|---|
| Build website từ mã nguồn, so sánh SHA-256 HTML qua hai lần build | PASS |
| tests/verify-v21_1.py | PASS |
| Mở dự án QGIS bằng PyQGIS, kiểm tra từng lớp isValid() và featureCount() | PASS — 1 địa giới, 54 đối tượng đơn vị cấp xã, 54 bản ghi lớp dân số, 43.351 đường, 2.002 POI, 5.039 cơ sở kinh doanh |
| Kiểm định SQLite / GPKG phân tích, ID và RTree | PASS |
| HTML / GeoJSON / CSV / GPKG cùng tập 5.039 ID, tọa độ HTML/GeoJSON/CSV đối chiếu | PASS |
| 5.044 ID nguồn và 5 alias hợp nhất | PASS |
| Node kiểm tra cú pháp JS | PASS |
| tests/test-logic.cjs (WeMap/DOM mô phỏng) | PASS — gồm các kiểm thử hồi quy cũ và ca bổ sung V21.1 |
| Phân loại theo loại hình, xử lý chưa chọn loại, khóa bản ghi trùng, loại điểm khảo sát khỏi đối thủ | PASS |
| Tổng số điểm theo các vòng không chồng lặp khớp thống kê tổng; chỉ số cạnh tranh theo địa bàn khớp dữ liệu so sánh và cơ chế xuất | PASS |
| tests/test-routing20.cjs (phản hồi API mô phỏng) | PASS |
| tests/test-free-end.cjs | PASS — 240 ma trận 2–7 điểm ghé đối chiếu brute force và 1 ma trận tổng hợp 25 điểm |
| Trình duyệt thực: giao diện, thao tác, layout, tốc độ | CHƯA KIỂM THỬ TRỰC TIẾP trong lần nâng cấp (môi trường thiếu tệp thực thi Chromium) |
| WeMap trực tuyến xác thực bằng khóa nhóm | CHƯA KIỂM THỬ lại |
| Gọi OSRM thực và in PDF | CHƯA KIỂM THỬ lại |

**Lưu ý:** Không coi kiểm thử DOM/SDK mô phỏng là kiểm thử giao diện thực. Các ảnh trong QA và báo cáo docs/archive là chứng cứ của phiên bản trước; có thể chứa 5.044 bản ghi và giao diện cũ. Quy tắc phân loại cạnh tranh được kiểm tra logic, chưa được đối chiếu thực địa. Không có thêm dữ liệu doanh nghiệp hoặc dữ liệu nhu cầu thực tế.

Trước khi nộp, mở ZIP trên máy bảo vệ, kiểm tra 6 lớp, lựa chọn ngành/loại hình đồng bộ, bảng địa bàn, bán kính A/B, 2D/3D, lưu hồ sơ, export CSV/PDF và OSRM trên tuyến có kết nối. Khóa WeMap không được nhúng vào file.
