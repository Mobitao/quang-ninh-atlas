# Quang Ninh Atlas V19 — Báo cáo thay đổi và kiểm thử

## Thay đổi
- Bản đồ & dữ liệu là chế độ tra cứu riêng, mặc định không có đối tượng chọn. Panel phải không hiển thị KPI, bảng hoặc biểu đồ tổng hợp. Danh sách kết quả và bộ lọc nằm bên trái.
- Highlight theo hình học gốc: điểm, đường, polygon; chỉ một đối tượng tại một thời điểm, có danh sách chọn khi trùng; không tự đổi camera khi click. Đóng hoặc tắt lớp sẽ xóa highlight. Tìm kiếm chủ động có thể đưa camera đến kết quả.
- Tổng quan ưu tiên dân số, 54 đơn vị, diện tích, mật độ; thống kê cơ sở theo ngành và địa bàn chuyển sang thống kê thị trường. Báo cáo giữ nhãn nguồn và mức xác minh. Khoảng cách thực địa là đường chim bay, không có định tuyến đường bộ.
- Dùng quy tắc chung cho bảng: STT/hạng căn giữa 48 px; nội dung trái; số phải; trạng thái, thao tác giữa; cuộn ngang ở khung bảng khi cần.
- Dữ liệu gốc, nguồn GIS/QGIS, QA và vendor V18 giữ nguyên; V19 build lại index.html từ nguồn.

## Kiểm thử
- PASS: `python build.py`.
- PASS: `node tests/test-logic.cjs` — kiểm thử V19 highlight điểm/đường/polygon, một đối tượng, không fit camera khi click, xóa khi đóng/tắt lớp; hồi quy V7–V18 gồm 6 lớp, Atlas, shortlist, so sánh, thực địa, lưu hồ sơ, tính toán, 3D, tile, xuất CSV và báo cáo. Đây là mock SDK, không thay thế thử nghiệm bản đồ thật.
- PASS thủ công trên Chrome nền nội bộ WeMap SDK, màn hình 1920×1080: panel chưa chọn trống; click xã Đông Ngũ và mục cơ sở 14 Pizza Halong, thông tin và highlight đúng; đóng lựa chọn, tắt/bật toàn bộ lớp; tổng quan dân số 1.411.579, diện tích GIS 6.207,95 km².
- Lần kiểm thử đầu: Chrome headless không khởi chạy được; kiểm thử trực quan tiếp tục ở lần QA bổ sung dưới đây.
- Dữ liệu đối chiếu SHA-256: xem `V19_DATA_INTEGRITY.json`.

## Cách chạy
Giải nén toàn bộ, mở `index.html` bằng Chrome. Không chỉ sao chép riêng index.html vì dữ liệu tile công trình nằm trong data. Có thể chạy lại build bằng `python build.py`. Bản V18 không bị ghi đè.

## QA Chrome bổ sung — 26/12/2026
- PASS: WeMap online bằng khóa người dùng nhập trong phiên, có nền bản đồ và trạng thái “WeMap · Nền trực tuyến”. Kiểm tra lại sau build CSS và kết nối thành công. Không lưu khóa trong mã nguồn, báo cáo hoặc ZIP.
- PASS: polygon xã Đông Ngũ (17.949 người), điểm 14 Pizza Halong, tìm và click Quốc lộ 18 (0,11 km và đoạn khác 1,24 km), POI Trường Cao đẳng Than - Khoáng sản Việt Nam; khi POI trùng công trình có hộp chọn đối tượng. Chọn/đóng/tắt lớp xóa highlight, camera giữ nguyên lúc click trực tiếp.
- PASS: viewport Chrome DevTools 1366×768 và 1920×1080 (online trước sửa CSS); kiểm tra trực quan bản đồ, panel, bảng Atlas, tổng quan, so sánh và nhãn thực địa.
- FIX: bảng Atlas rộng tối thiểu 890px, bảo đảm cột tên/nhóm không bẻ giữa chữ; cuộn ngang nội bộ. Biểu đồ dân số chừa vùng thanh cuộn để số không bị che. Kiểm tra lại trực quan 1366×768 sau sửa (nền nội bộ); sau đó kết nối online lại bản cuối thành công.
- PASS: build và toàn bộ test logic V7–V19 chạy lại sau sửa CSS.
- Giới hạn: kiểm tra trực quan theo các luồng đại diện, chưa duyệt toàn bộ mọi bảng và mọi tổ hợp bộ lọc; 3D, CSV, báo cáo và luồng tính toán được bao phủ bằng mock regression, không kiểm thử thủ công tất cả lần này.

## Giao diện Tổng quan — cập nhật 26/12/2026
- Hai khung Tổng quan và Tìm nơi phù hợp để kinh doanh sử dụng ảnh panorama minh họa Vịnh Hạ Long tạo bằng AI, lưu cục bộ trong assets/halong-hero.png; CSS phạm vi Tổng quan.
- PASS: build, toàn bộ test logic và kiểm tra trực quan hai khung trên Chrome cửa sổ desktop. Chưa thử riêng giao diện di động lần cập nhật này.
