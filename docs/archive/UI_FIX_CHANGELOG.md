# Thay đổi V18
| ID | Hiện tượng và nguyên nhân | Xử lý và tệp trong src | Kiểm tra |
|---|---|---|---|
| UI-01 | Tiêu đề và số liệu dùng quy tắc căn lề khác nhau | style.css căn trái địa bàn, giữa bốn cột nguồn và số liệu, giữ tiêu đề khi cuộn | PASS ảnh bảng ở 1366×768 |
| UI-02 | Hai nhóm điều hướng cùng cạnh bản đồ | app.js, index.template.html, v18.js, style.css dùng thanh chung, giữ nút hướng Bắc và cập nhật kích thước bản đồ | PASS thao tác chính với nền nội bộ |
| UX-01 | Chi tiết nằm sau các khối khác và còn vị trí cuộn cũ | simple.js, v18.js, app.js đưa thông tin chính và thao tác lên đầu, thu gọn nguồn, cuộn lại khi đổi điểm | PASS tìm và mở cơ sở. NOT TESTED toàn bộ chuỗi đổi điểm trên bản đồ thật |
| 01, 06 | Mẫu cũ và xung đột ranh giới | build.py, GIS, quality, market.js tích hợp bộ đã kiểm tra | PASS đối chiếu dữ liệu |
| 02, 04, 05 | Cộng hai nguồn, ngành rộng, tính cả tâm đã chọn | v18.js, customers.js, regions.js, ux.js dùng mã chung, loại chính điểm có mã, tách loại hình | PASS kiểm thử logic trùng và tự đếm. NOT TESTED độ chính xác phân loại thực địa |
| 03, 09 | Thiếu thông tin cạnh tranh và phạm vi xếp hạng | recommendation.js, simple.js hiện số cùng ngành và phạm vi bên cạnh điểm. Giữ cạnh tranh ngoài công thức | PASS màn hình chính |
| 07, 08 | Hủy lại bật chọn, khóa tra cứu khác tên lớp | simple.js, v9.js hủy chọn, ánh xạ tên lớp | PASS hủy. NOT TESTED tìm kiếm chuyên sâu trên trình duyệt |
| 10, 11 | Thiếu nhãn đường nội bộ, trạng thái cũ khi dùng lại ô bản đồ | v18.js hiển thị tên đường có nguồn ở mức zoom gần, buildings.js đồng bộ chế độ | PASS ảnh địa điểm và chuyển 3D/2D |
| 12, 13 | Thiếu kiểm tra thứ tự sản lượng và xử lý tiêu chí trọng số 0 | finance.js yêu cầu số nguyên theo thứ tự, scoring.js lọc trọng số trước chuẩn hóa | PASS logic trọng số. NOT TESTED nhập sai trên giao diện |
