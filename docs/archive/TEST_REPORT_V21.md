# Cập nhật V21 · Điểm cuối tự do

Bản này thay thế quy tắc giữ điểm cuối của V20 và V21 cũ. Dùng OSRM Table lấy khoảng cách có hướng giữa các điểm. Thuật toán nhánh cận với bài toán phân công tìm thứ tự có tổng khoảng cách nhỏ nhất trong ma trận, quy đổi đến 0,1 m. Cạnh quay về điểm đầu được tính chi phí 0 trong phép giải và loại khỏi tuyến hiển thị. OSRM Route vẽ tuyến ô tô theo thứ tự mới, cho phép đổi hướng tại điểm ghé. Khoảng cách chặng do cấu hình ô tô OSRM trả về, không bảo đảm từng chặng là đường ngắn nhất trong mọi tuyến đường hiện hữu. Cần Internet và dịch vụ có hỗ trợ ma trận khoảng cách. Có thể hủy tính nếu nhiều điểm. Sau tải lại chỉ giữ danh sách, cần tính lại tuyến.

Trình duyệt qua máy chủ cục bộ, OSRM trực tuyến. Xuất phát 14 Pizza Halong. Chợ Hạ Long (Vân Đồn), 1900 Coffee House, Bảo tàng Quảng Ninh cho 128,25 km và 114 phút. Sau tối ưu là 1900 Coffee House, Bảo tàng Quảng Ninh, Chợ Hạ Long với 58,45 km và 57 phút. Tải lại giữ thứ tự mới. Đã xác nhận nút bật khi có hai điểm.

Kiểm thử Node đối chiếu với duyệt toàn bộ hoán vị trên 240 ma trận có hướng với 2–7 điểm ghé, gồm trường hợp thiếu kết nối. Đã thử một ma trận tổng hợp 25 điểm ghé. Chưa thử 25 điểm trực tuyến. Thời gian giải có thể tăng mạnh theo độ phức tạp của ma trận.

## Báo cáo trước khi cập nhật

# Kiểm thử V21

## Phạm vi

Hai bản gốc chạy riêng trong trình duyệt trên máy cục bộ. V19 Multi có bộ chọn 54 đơn vị. V20 có bộ chọn A/B và kế hoạch OSRM. Bộ logic V19 Multi cũ dừng khi tìm bảng phụ đã bỏ. Bộ logic V20 và kiểm thử bộ định tuyến chạy thành công. V21 thay kiểm tra bảng phụ bằng kiểm tra số khu vực, độ dài từng hàng, dữ liệu xuất, nhóm đã lưu và trường hợp lặp mã.

## Trình duyệt thực, nền WeMap nội bộ qua HTTP cục bộ

| Thử nghiệm | Kết quả quan sát |
|---|---|
| Khởi động và điều hướng | Mở cả 8 trang ở 1366×768, 1536×864 và 1920×1080. Chiều rộng tài liệu bằng chiều rộng cửa sổ, không thấy NaN, undefined hay Infinity trong nội dung. |
| Bản đồ | Tắt tất cả còn 0 lớp chọn, bật lại có 6. Chọn Bãi Cháy tải 3.979 công trình 3D rồi chuyển về 2D. |
| Tìm kiếm | 14 Pizza trả một cơ sở. Chọn đoạn Quốc lộ 18 được 0,11 km. Đông Ngũ hiển thị 17.949 người. Mở POI trường cao đẳng ở Uông Bí. |
| So sánh | Tìm Bãi Cháy có dấu và không dấu đều ra một lựa chọn. Qua 2, 3, 5, 10, 54 khu vực đều có một bảng, lần lượt 3, 4, 6, 11, 55 cột tính cả tiêu đề. Có thanh tỷ lệ. Mở bản đồ thấy tiêu đề 54 khu vực. |
| Khôi phục | Thay 54 bằng 3, tải lại chỉ còn Cô Tô, Vân Đồn và An Sinh. Phần 4 và tệp CSV riêng cùng ba tên và dân số 6.928, 50.958, 24.158. |
| Kế hoạch | Chuyển POI Hữu Nghị vào kế hoạch, lưu, tải lại vẫn thấy 1 điểm. |
| Xếp hạng và tài chính | Hạ Long 76,57 điểm ngành ăn uống mặc định. Hòa vốn 50 và 67 sản phẩm/ngày. Có cảnh báo khi giá âm, giá bằng biến phí và số ngày bằng 0. |
| Lỗi | Không thấy lỗi console trong các lần kiểm tra. Không phát hiện ID HTML lặp trong mẫu. |

## Kiểm thử tự động

Node chạy tests/test-logic.cjs và tests/test-routing20.cjs với tệp đọc từ ZIP trong bộ nhớ. Cả hai trả mã 0 trên bản hợp nhất. Bộ logic dùng DOM và SDK giả lập, gồm highlight, bộ lọc, Atlas, tính điểm và thiếu dữ liệu, tài chính, hoạt động thực địa, báo cáo, tải tile và vùng. Bộ OSRM dùng phản hồi mẫu để thử tuyến, tối ưu thứ tự, lỗi tọa độ, mất mạng, hủy và phản hồi sai. Build chạy bằng Python với đường dẫn ảo trong bộ nhớ. Node kiểm tra cú pháp mã nhúng.

Sau kiểm tra trình duyệt, CSV tổng hợp đổi từ hàng nhiều cột sang ba cột. Đã chạy lại kiểm thử tự động cho số dòng so sánh của CSV tổng hợp. CSV riêng không thay đổi.

## Giới hạn

Chưa thử WeMap có khóa, OSRM trực tuyến, in PDF, mở bằng file trực tiếp, mọi nút hoặc mọi tổ hợp bộ lọc. Kiểm tra độ rộng trang không chứng minh mọi ô đều vừa chữ. Chưa đo tốc độ theo chuẩn hiệu năng. Không có xuất XLSX gốc trong luồng đã thử. CSV UTF-8 có thể mở bằng Excel. Kết quả thực địa và dữ liệu nguồn chưa được xác minh độc lập.
