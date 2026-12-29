# QUẢNG NINH ATLAS
Hệ thống WebGIS hỗ trợ nghiên cứu thị trường, sàng lọc địa bàn và lập kế hoạch khảo sát. Kế thừa V21 FreeEnd, giữ nguyên MCDA, chi phí/hòa vốn, 2D/3D, báo cáo và OSRM tối ưu điểm cuối tự do.

## Khởi động
1. Giải nén toàn bộ ZIP vào một thư mục. Không đổi tên/di chuyển riêng vendor, data hay GIS.
2. Khuyến nghị dùng máy chủ cục bộ: mở terminal ở thư mục này, chạy `python -m http.server 8000`; mở http://localhost:8000/ bằng Chrome/Edge. Có thể thử mở trực tiếp index.html, nhưng quy tắc file:// và Local Storage khác nhau tùy trình duyệt.
3. Bản đồ nội bộ dùng WeMap SDK đi kèm; nhập khóa riêng tại Cài đặt WeMap nếu cần nền trực tuyến. Không gửi hoặc lưu khóa trong ZIP.
4. Mở GIS/Quang_Ninh_FIXED.qgz trong QGIS để xem 6 lớp. Lớp kinh doanh sử dụng tập phân tích 5.039 điểm.

## Giao diện bản đồ
- Các bảng bên trái/phải có nút mũi tên ở giữa cạnh tiếp giáp bản đồ. Bấm để thu gọn hoặc mở lại độc lập. Nội dung và trạng thái lọc không bị xóa.
- Kéo vạch cạnh bảng để thay đổi chiều rộng (máy tính); dùng phím mũi tên khi vạch có focus, Home/End để về giới hạn và nhấp đúp để về kích thước mặc định. Bản đồ được cập nhật kích thước, không tự chạy lệnh fit.
- Nút Tập trung bản đồ thu gọn các bảng đang có; Khôi phục bố cục đưa chúng về trạng thái trước đó. Các tab bản đồ nhớ trạng thái trong phiên mở trang. Trên màn hình hẹp nút thu gọn hiển thị theo hàng ngang.
- Bản đồ & dữ liệu: panel thông tin mặc định thu gọn khi không chọn đối tượng; chọn đối tượng sẽ mở chi tiết (trừ khi đang tập trung bản đồ). Không thêm sidebar cho trang thuần bảng biểu.
- Tổng quan giữ banner cũ, có ba lối vào tìm địa bàn theo ngành; ảnh minh họa AI được ghi rõ, không dùng làm bằng chứng thực địa.
- Kiểm thử bổ sung giao diện: `node tests/test-panels.cjs`. Xem `docs/UI_UPDATE.md` về phạm vi kiểm thử và giới hạn.

## Kiểm tra bố cục báo cáo và bảng dữ liệu
- Báo cáo sử dụng các phần toàn chiều rộng; bảng nhiều cột cuộn ngang riêng, không ngắt tên địa bàn thành từng ký tự.
- Tiêu đề dài được cấp thêm chiều rộng, dữ liệu số và tên được căn riêng. Khi in, bảng rộng được chia thành các phần tiếp nối, lặp cột nhận diện; không bỏ chỉ tiêu.
- Màn hình hẹp: thanh điều hướng không chồng tên website, thống kê toàn tỉnh hiển thị 2 cột, giữ nguyên số đầy đủ.
- Xem phương pháp, kết quả và giới hạn của lần kiểm thử trình duyệt trong `docs/UI_REPAIR_QA.md`.

## Dữ liệu hiện hành (không phải tổng điều tra thị trường)
| Chỉ tiêu | Số lượng |
|---|---:|
| Địa giới | 1 |
| Đơn vị cấp xã | 54 (30 phường, 22 xã, 2 đặc khu) |
| Dân số trung bình sơ bộ 2025 | 1.411.579 |
| Đoạn đường/lối đi | 43.351 |
| POI | 2.002 |
| Cơ sở kinh doanh phân tích | 5.039 |
| Công trình đường bao theo metadata | 635.560 |
| Tệp ô công trình | 1.265 |

5.044 là bản ghi nguồn. V21/V21.1 hợp nhất 5 cặp trùng tọa độ/tên/địa bàn/ngành/nguồn, giữ ID nguồn và alias; 5.039 là tập phân tích (A=3, B=45, C=4.991; 53/54 địa bàn có điểm cơ sở). Không phải 5.039 công ty đã đăng ký. Cái Chiên chưa có điểm được chấp nhận. Ranh giới là nguồn cộng đồng, dân số là sơ bộ 2025. Không cộng cơ học POI và cơ sở vì có thể trùng đối tượng. Chiều cao công trình chủ yếu minh họa 6 m; không phải mô hình chiều cao thực tế.

## Các cải tiến V21.1
- Tìm địa bàn: Điểm MCDA giữ nguyên; cột mật độ cùng loại/ngành trên 1.000 dân được tính riêng, * đánh dấu chưa có mẫu cơ sở kinh doanh. Khi bấm địa bàn, xem nhóm cùng loại, có thể thay thế và chưa phân loại; so sánh hạng/điểm với trọng số mặc định trong cùng phạm vi.
- Chọn loại hình cụ thể ngay tại Tìm địa bàn hoặc Khảo sát vị trí. Cùng loại là ứng viên đối thủ trực tiếp theo tag nguồn; nhóm có thể thay thế là ứng viên gián tiếp theo quy tắc ngành; phần còn lại cùng ngành chưa xác định. Khi không chọn loại cụ thể chỉ đếm cùng ngành, các chỉ tiêu phân tách là —. Không sử dụng tên cơ sở để suy đoán hoặc mặc định mọi cơ sở khác loại là đối thủ.
- Khảo sát A/B và Khám phá nhanh: bảng phân bố theo khoảng không chồng lặp (0–0,5; 0,5–1; 1–2; 2–bán kính khi bán kính lớn hơn 2 km). Hiển thị cùng loại/ngành, có thể thay thế, chưa phân loại, POI, nguồn khách và hỗ trợ. Khoảng cách Haversine đường chim bay, không phải thời gian đi lại. POI có thể thuộc nhiều nhóm, không cộng cơ học.
- So sánh và Báo cáo/CSV: đồng bộ chỉ số mới, loại hình, lưu nhóm địa bàn, minh bạch nguồn.
- GIS: lớp phân tích riêng khớp ID website; nguyên trạng dữ liệu nguồn và hồ sơ kiểm định.
- Bản đồ gom cụm, 2D/3D và tối ưu lộ trình OSRM FreeEnd được giữ lại, không thay bằng thuật toán mới.
  
## Lập kế hoạch khảo sát
Chọn điểm xuất phát S và 1–25 điểm ghé. Nhấn Tính lộ trình để giữ thứ tự; nhấn Tối ưu từ 2 điểm ghé để tìm tổng khoảng cách nhỏ nhất trên ma trận OSRM, chỉ cố định S, điểm cuối tự do và không tự quay về. Cần Internet; dịch vụ demo không có SLA và không dự báo giao thông thời gian thực. Khi mất mạng hoặc không nối được điểm, không vẽ tuyến giả. Tọa độ yêu cầu định tuyến được gửi tới routing.openstreetmap.de. Hồ sơ lưu trong trình duyệt, chỉ lưu thứ tự, ghi chú và checklist; cần tính lại tuyến sau tải lại.

## Rebuild & kiểm thử
```sh
python build.py
python tests/verify-v21_1.py
node tests/test-logic.cjs
node tests/test-routing20.cjs
node tests/test-free-end.cjs
node tests/test-table-layout.cjs
```
Xem docs/CHANGELOG_V21_1.md, docs/TEST_REPORT_V21_1.md, quality/PIPELINE_README.md và quality/DATA_SOURCES.md. Tài liệu cũ trong docs/archive và các ảnh QA từ phiên bản trước là lịch sử, không chứng minh UI hiện tại đã được kiểm thử trình duyệt thật. 

## Phạm vi phân tích GIS
Mật độ và MCDA dùng diện tích thuộc tính areaKm2. Đo polygon WGS84 cho Hồng Gai khoảng 31,66 km², còn thuộc tính nguồn là 5,00 km². Đổi mẫu số trong phép kiểm tra độ nhạy ngành ăn uống làm thứ hạng thay từ 2 xuống 8. Hai lớp ranh cộng đồng có phần không trùng nhau. Cần đối chiếu nguồn có thẩm quyền trước khi hiệu chỉnh đường biên hoặc diện tích.

Chợ trung tâm Uông Bí có hai quan sát trùng tên và tọa độ, khác phân loại grocery_store và vietnamese_restaurant. Giữ cả hai ID để đối chiếu thực địa. Tệp kiểm định nguồn ghi 5.044 quan sát, lớp phân tích sau hợp nhất có 5.039 điểm.
