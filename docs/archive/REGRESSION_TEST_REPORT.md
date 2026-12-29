# Kiểm thử V18
Chromium chạy index.html từ file, WeMap SDK dùng nền nội bộ. PASS chỉ áp dụng cho phạm vi ghi dưới đây. Nhật ký và ảnh trong QA, before là V17 và after là V18.
- PASS mở đủ 8 trang ở 1366×768. Không ghi nhận lỗi JavaScript trong lượt chạy. Chưa kiểm tra mọi nút của từng trang.
- PASS ẩn/hiện bảng phân tích tại 1280×720, 1366×768 và 1920×1080. Chiều rộng nội dung trang khớp cửa sổ và bản đồ đổi kích thước theo bảng.
- PASS bấm bật/tắt các lớp cơ sở, tiện ích, đường, dân số. Zoom 13→14→13 rồi Toàn cảnh về 8,29. Hủy chọn trả trạng thái false.
- PASS chọn Hồng Gai, 3D nghiêng 53 độ và 2D trở về 0 độ. Tìm Highlands, mở thông tin, lưu một điểm và thêm một điểm vào thực địa.
- PASS node tests/test-logic.cjs với bản đồ giả lập, gồm bộ lọc, bán kính, chọn địa bàn, so sánh, tài chính, lưu và kiểm tra bổ sung V18. Các tên phiên bản trong log chỉ nhóm kiểm thử kế thừa.
- PASS python tools/verify_data.py và python tools/verify_buildings_v17.py.
- NOT TESTED nền trực tuyến có khóa, click liên tiếp nhiều POI và cơ sở thực trên mọi độ phân giải, sắp xếp mọi bảng, mọi tổ hợp lọc với bán kính trên trình duyệt, thiết bị di động và xác minh thực địa.
