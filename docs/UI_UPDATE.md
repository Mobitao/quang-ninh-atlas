# Cập nhật trải nghiệm và bố cục
## Phạm vi
- Các bảng bên trong Khảo sát nhanh, Bản đồ & dữ liệu, Tổng quan (Bản đồ theo chỉ tiêu, Du lịch & bản sắc), Tìm địa bàn và So sánh (khi bật bản đồ), Khảo sát vị trí và Lập kế hoạch khảo sát dùng chung bộ điều khiển.
- Nút ở giữa cạnh bản đồ, thu gọn/mở độc lập, thay đổi chiều rộng, khôi phục bố cục, ưu tiên không gian bản đồ. Panel trống có trạng thái hướng dẫn; mặc định đóng trong trang tra cứu nếu chưa chọn đối tượng.
- Một vùng cuộn chung bên lọc/kết quả trên desktop; chú giải gom cụm, giữ riêng trạng thái từng lớp. Hình ảnh mới trong Tổng quan và mục bản sắc là minh họa AI, không phải dữ liệu GIS.
- Không thay đổi mô hình, trọng số, thuật toán, quy tắc nguồn, dữ liệu gốc, mã khóa truy cập hoặc dịch vụ định tuyến. Các tài liệu dữ liệu và kiểm định cũ vẫn mang tên phiên bản tương ứng của chúng.

## Kết quả kiểm thử phát triển
| Kiểm tra | Kết quả |
| --- | --- |
| Cú pháp JavaScript mới, HTML ID duy nhất, DOM lồng đúng các phần sidebar/chú giải | PASS |
| tests/test-panels.cjs | PASS — DOM mô phỏng: mở/đóng hai phía, trạng thái theo tab, chế độ tập trung và phục hồi, tự mở chi tiết, điều khiển độ rộng bằng bàn phím, bảo toàn camera, resize |
| tests/test-logic.cjs | PASS — kiểm thử hồi quy nghiệp vụ và SDK/DOM mô phỏng |
| tests/test-routing20.cjs | PASS — phản hồi dịch vụ định tuyến mô phỏng |
| tests/test-free-end.cjs | PASS — 240 ma trận nhỏ và ma trận tổng hợp 25 điểm |
| tests/verify-v21_1.py | PASS — đồng nhất dữ liệu phân tích website/GeoJSON/CSV/GPKG, 54 đơn vị cấp xã, 43.351 đường, 2.002 POI, 5.039 điểm kinh doanh, dân số sơ bộ 1.411.579 |
| Duyệt web thực, WebGL trực tuyến, in PDF, thao tác kéo chuột thật | CHƯA KIỂM THỬ — môi trường thiếu tệp thực thi trình duyệt Chromium; trình duyệt riêng không truy cập được máy chủ cục bộ. |

Các ảnh cũ trong QA là kết quả của phiên bản trước, không phải ảnh chụp từ giao diện cập nhật. Các kiểm thử DOM mô phỏng không thay thế kiểm thử trực quan. Trước khi bảo vệ, mở trang qua máy chủ HTTP cục bộ, kiểm tra ở 1366×768 và 1920×1080, ở chế độ 2D/3D, thu gọn cả hai bảng, kéo vạch phân cách, click đối tượng, điều hướng từng tab và bật/tắt lớp. Điện thoại: kiểm tra nút ngang phía dưới toolbar.
