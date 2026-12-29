# Quảng Ninh Market Research V21

Hai gói có chung nền Atlas. Trong 1.425 tệp của V19 Multi có 1.410 tệp giống từng byte với V20. V20 có thêm bộ định tuyến, kiểm thử định tuyến và hai tài liệu. V21 chạy một ứng dụng với một bản đồ, một bộ dữ liệu và một quy trình build.

| Thành phần | V19 Multi | V20 | V21 |
|---|---|---|---|
| Giao diện | 8 trang, bảng nhiều cột | 8 trang, kế hoạch khảo sát | Điều hướng V20, chọn vùng V19, tên V21 |
| Bản đồ | Viền nhiều vùng và công trình | Thêm lớp tuyến và điểm xuất phát | Dùng chung SDK, viền theo toàn bộ mã đã áp dụng, tuyến riêng |
| Dữ liệu | 5.044 hồ sơ cơ sở | Cùng nguồn | 5.039 điểm phân tích, lưu đối chiếu ID |
| Tìm kiếm | Tìm không dấu trong bộ chọn | Tìm điểm để lập lịch | Giữ cả hai theo ngữ cảnh |
| Bộ lọc | Vùng hành chính và khảo sát | Bổ sung đích thêm điểm | Tách lựa chọn nhóm khỏi tâm A/B và điểm xuất phát |
| So sánh | 2–54, một nhóm gần nhất | A/B và bảng riêng tối đa ba địa bàn | Một bảng chính, thanh tỷ lệ, CSV, bản đồ, báo cáo theo nhóm |
| Thuật toán | Min–Max, WSM, bán kính, hòa vốn | Thêm OSRM Route và Trip | Giữ khoảng cách theo bán kính riêng với lộ trình ô tô |
| Báo cáo | Chỉ tiêu nhiều vùng | Hành trình theo chặng | Phần 4 dùng nhóm cuối, phần 7 dùng lịch trình, CSV tổng hợp ba cột |
| Hiệu năng | Tải tile khi cần | Gọi dịch vụ khi có yêu cầu | Không nhân đôi dữ liệu, tính bộ chỉ tiêu một lần mỗi vùng, tải tile động |

## Quyết định tích hợp

- build.py dùng thứ tự nạp của V20 và nạp comparison21.js sau inspect19.js. Mỗi mô-đun có một bản nguồn. Không ghép hai index. Để tái tạo bằng Python, chạy build.py tại thư mục gốc. Bản phát hành đã build sẵn.
- cartography, workspace, market và recommendation lấy cách xử lý nhiều vùng của V19 Multi. pages, ux, report và mẫu HTML ghép theo chức năng. Giữ các hành động đưa điểm vào kế hoạch của V20. Dùng lại finance, scoring, heritage, buildings và các mô-đun chung.
- Tái sử dụng cấu trúc hồ sơ tương thích qn_atlas_project_v18. lastAreas chỉ chứa mã của lần gần nhất. Danh sách đã lưu và hai tâm khảo sát có mục đích riêng. Xóa hồ sơ cũng đặt lại điểm xuất phát và kết quả định tuyến.
- Nguồn Overture giống nhau giữa hai bản. Không coi điểm mẫu là số doanh nghiệp đăng ký. Kiểm tra DATA_INTEGRITY_V21.md trước khi trích số liệu.
- Bộ định tuyến công cộng cần mạng và có thể từ chối điểm xa đường. Chỉ bấm tính hoặc tối ưu khi được phép gửi tọa độ đến máy chủ. Không có dữ liệu giao thông trực tiếp.
- Tài liệu mang tên V18–V20 và báo cáo cũ mô tả phiên bản nguồn. Kiểm thử V21 được ghi riêng trong TEST_REPORT_V21.md.
