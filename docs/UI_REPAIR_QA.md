# Kiểm thử và sửa bố cục giao diện

## Nguyên nhân
Bảng báo cáo được đặt trong lưới hai cột, trong khi nhiều bảng có số cột lớn. CSS dùng chung cho phép bẻ từ ở bất kỳ ký tự nào và giữ nhiều tiêu đề số trên một dòng, khiến cột văn bản bị ép hẹp dù dữ liệu tiếng Việt vẫn đúng. Quy tắc này còn có thể tác động tới các bảng ở phân tích, khảo sát và so sánh.

## Thay đổi
- Báo cáo bố trí các phần theo một cột, giữ toàn bộ tiêu đề, hàng và chỉ tiêu.
- Bảng có chiều rộng tối thiểu theo loại cột; tiêu đề dài được cấp thêm không gian. Tên địa bàn bẻ theo từ, số không ngắt tùy tiện; bảng rộng có vùng cuộn ngang riêng, không kéo rộng toàn trang.
- Bảng được tạo động cũng dùng quy tắc trên. Không thay thế dữ liệu đầu vào, thuật toán, bộ lọc hay CSV; tránh thay đổi cách tính.
- Màn hình hẹp: tách điều hướng khỏi thương hiệu và ô tìm kiếm, dùng 2 cột KPI để không cắt chữ số. Điều chỉnh nhãn trường, các hộp nội dung và danh sách khảo sát.
- In báo cáo: bảng nhiều hơn 6 cột chia theo nhóm cột, lặp cột nhận diện. Giữ tiếng Việt, căn lề, xử lý ngắt trang; dữ liệu CSV vẫn giữ cấu trúc cũ.
- Bỏ nhãn phiên bản giao diện cũ khỏi thương hiệu và dòng chân trang in. Giữ phiên bản **nguồn dữ liệu** để truy xuất nguồn.

## Kiểm thử trình duyệt
Mở trực tiếp index.html qua file://, trình duyệt WebKitGTK có bộ máy kết xuất thực; dùng dữ liệu địa bàn hiện có, A/B có tọa độ và hồ sơ kiểm thử. Đây không phải Chrome/Edge trên Windows. Đã thao tác đủ 8 tab chính, các tab con của Tổng quan và Khảo sát vị trí, mô hình bảng/bản đồ của Tìm địa bàn và So sánh, Khảo sát nhanh, bảng so sánh 54 địa bàn, sidebar trái/phải, tập trung/khôi phục bản đồ, và kiểm tra bổ sung khi có điểm khảo sát. Các hồ sơ thử chỉ tồn tại trong phiên kiểm thử, không đóng gói vào dữ liệu người dùng.

Kích thước viewport: 390×844, 1024×768, 1366×768, 1920×1080. Có 79 lượt đo DOM trên bản sửa bảng, 26 lượt kiểm tra bổ sung sau sửa header/KPI, tổng 105 lượt (bao gồm trạng thái và lượt lặp). Qua 229 lượt quan sát bảng: không ghi nhận ô văn bản có chuỗi dài hơn 4 ký tự và chiều rộng nhỏ hơn 55 px; không ghi nhận hàng dữ liệu vượt 140 px theo phép đo; không ghi nhận tràn chiều rộng root hay lỗi JS không xử lý trong các lượt này. Cuộn ngang nội bộ của bảng rộng là chủ ý. Các tiêu chí này không phải bảo đảm phát hiện mọi lỗi trực quan ở mọi dữ liệu.

| Hạng mục | Trước (1440 px) | Sau (1366 px) |
|---|---:|---:|
| Cột tên địa bàn trong xếp hạng | 32 px | 202 px |
| Chiều cao đầu bảng xếp hạng | 162 px | 36 px |
| Cột khu vực bảng so sánh báo cáo | 32 px | 145 px |
| Chiều cao đầu bảng so sánh báo cáo | 507 px | 75 px |

Ở 1366 px, bản đồ mặc định rộng 1087 px; khi đóng bảng trái tăng lên 1334 px. Có đối tượng được chọn, hai bảng mở, bản đồ rộng 755 px; chế độ tập trung tăng lên 1334 px, khôi phục trả về 755 px. WeMap SDK nền nội bộ khởi tạo thành công; ảnh kết xuất bản đồ và canvas hợp lệ được kiểm tra. Ở 390 px bốn KPI hiện đủ 1.411.579; 54; 6.207,95; 227, không chồng thương hiệu lên điều hướng.

## Kiểm thử in
WebKitGTK tạo PDF A4 13 trang với hồ sơ có 54 địa bàn, 2 vị trí A/B và 2 điểm khảo sát. Đủ 8 phần, 16 bảng sau chia, 12 nhãn bảng tiếp nối; không bảng nào trên 6 cột. Kiểm tra ảnh kết xuất và văn bản trích xuất: số điểm 76,57 và tên địa bàn có dấu còn nguyên. Một số nhãn bảng tiếp nối có thể nằm cuối trang trước khi bảng sang trang tiếp theo do trình dàn trang WebKit; không mất cột/hàng. Chrome/Edge có thể ngắt trang khác.

## Kiểm thử nghiệp vụ
- `node tests/test-logic.cjs`: PASS (SDK mock; dữ liệu/thuật toán/nghiệp vụ).
- `node tests/test-panels.cjs`: PASS (DOM mô phỏng).
- `node tests/test-routing20.cjs`: PASS (phản hồi giả lập, trường hợp lỗi).
- `node tests/test-free-end.cjs`: PASS (240 ma trận, 25 điểm).
- `python tests/verify-v21_1.py`: PASS (số lượng và tính nhất quán HTML/GeoJSON/CSV/GPKG).
- `node tests/test-table-layout.cjs`: PASS (phân loại cột tên, hạng, số, thiếu dữ liệu và chỉ tiêu hỗn hợp).

Tệp GIS, dữ liệu, asset hình ảnh và SDK vendor được đối chiếu SHA-256 với ZIP đầu vào, không thay đổi. Không có khóa mới hoặc hồ sơ thử được ghi vào ZIP. Mã nguồn giao diện và index.html đã được rebuild.

## Giới hạn
Không chạy trực tiếp Chrome/Edge Windows; không xác nhận nền WeMap trực tuyến hoặc OSRM live trong môi trường mạng hạn chế. Không thể cam kết không còn lỗi ở mọi kích thước, dữ liệu và cấu hình trình duyệt. Khuyến nghị trước khi bảo vệ mở Chrome/Edge qua localhost, thử lại báo cáo với hồ sơ của người dùng, kiểm tra nút cuộn ngang và in PDF.
