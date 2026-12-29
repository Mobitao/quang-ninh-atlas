# Kiểm định kỹ thuật và phương pháp

Ngày thực hiện: 29/12/2026. Đây là hồ sơ kiểm định cho bộ mã nguồn và dữ liệu đi kèm, không phải chứng nhận dữ liệu pháp lý hoặc cam kết dịch vụ trực tuyến.

## 1. Hình học và diện tích

- 54 polygon cấp xã đều hợp lệ; tọa độ polygon cấp xã giữ nguyên.
- Diện tích thuộc tính giữ nguyên; đối chiếu Hồng Gai 5,00 km² và Hạ Long 6,08 km² với thông tin công bố tại https://quangninh.gov.vn/Trang/ChiTietBVGioiThieu.aspx?bvid=526. Nguồn bổ sung: https://www.quangninh.gov.vn/bannganh/ttpvhcc/Trang/ChiTietTinTuc.aspx?nid=2185.
- Diện tích hình học được đo geodesic trên WGS84 và lưu tại geometryAreaKm2. Hồng Gai 31,6603 km² là diện tích polygon hiển thị, không thay thế 5,00 km² công bố. Không kết luận nguyên nhân pháp lý hoặc đường bờ khi chưa có bản đồ chính thức.
- Ranh tỉnh hiển thị được dissolve từ chính 54 đơn vị. Diện tích đối xứng sai khác với hợp cấp xã trước xử lý là 540,610458 km²; sau xử lý là 0 km². Hợp các đơn vị hợp lệ, không có phần chồng lấn diện tích đáng kể theo phép kiểm tra.
- Diện tích hình học hợp tỉnh: 5.822,710483 km². Diện tích thuộc tính cấp tỉnh: 6.207,95 km²; tổng thuộc tính 54 xã: 6.154,84 km². Không ép hai con số thống kê thành bằng nhau. Mỗi chỉ tiêu dùng mẫu số ghi rõ: toàn tỉnh theo thuộc tính cấp tỉnh, từng xã theo thuộc tính xã, nhóm xã theo tổng thuộc tính nhóm.
- Bản đồ GIS và WebGIS sử dụng cùng lớp ranh dẫn xuất. Tệp nguồn nguyên trạng lưu trong quality/inputs/original_*.geojson. Tọa độ đường và polygon cấp xã không thay đổi, do đó phép giao cắt đường đã tính vẫn hợp lệ; cập nhật hash đầu vào sau khi thêm thuộc tính (tools/harmonize_boundaries.py).
- MCDA giữ điểm chính theo diện tích thuộc tính; chi tiết địa bàn trình bày kết quả giả định khi dùng diện tích polygon với cùng ngành, phạm vi và trọng số. Chrome thực tế: ngành ăn uống, toàn tỉnh, trọng số mặc định, Hồng Gai hạng 2 so với hạng 8 nếu dùng polygon.

## 2. Hợp nhất mẫu cơ sở kinh doanh

5.044 quan sát nguồn được lưu nguyên trạng; 5.038 điểm trong tập phân tích. Các alias cũ vẫn giữ; thêm quan hệ giữa:

- overture-b9f0738b-41fd-442f-9f2d-12fa29dce376 (giữ, phân loại nguồn grocery_store, nhóm bán lẻ).
- overture-7293288c-8b8a-4731-a686-36ab47236010 (alias, nguồn vietnamese_restaurant).

Hai quan sát Chợ Trung tâm Uông Bí có cùng tọa độ (106.76869946, 21.03504644), tên như nhau sau chuẩn hóa chữ hoa/thường, cùng mã địa bàn 06811 và cùng record_id Meta 264963700271698. Cổng thông tin Quảng Ninh cũng ghi nhận đối tượng là chợ: https://quangninh.gov.vn/Trang/ChiTietTinTuc.aspx?nid=171272. Giữ nhóm bán lẻ như phân loại gần nhất trong hai quan sát; không khẳng định loại hình grocery_store là phân loại pháp lý hoặc xác nhận địa chỉ/hoạt động thực tế. Không xóa quan sát gốc, không tính hai lần trong MCDA, thống kê, khảo sát, CSV hoặc lớp phân tích QGIS.

Tập phân tích: A=3, B=45, C=4.990; 53/54 địa bàn có điểm. Hồ sơ xác minh pháp nhân không được mở rộng thêm. Các báo cáo kiểm định nguồn cũ trong quality có thể ghi 5.044 quan sát hoặc số lượng lịch sử; không nhầm với tập phân tích hiện hành.

## 3. Tổ chức bản triển khai

- index.html trước xử lý 38.412.495 byte. Sau xử lý khoảng 280 KB; dữ liệu lớn, CSS và JS nằm trong data/runtime.
- Các tệp runtime cộng index.html khoảng 35,70 MB (không tính SDK, ảnh và tile công trình) so với 38,41 MB của HTML cũ. Cache dữ liệu theo lớp; vẫn tải đồng bộ khi mở lần đầu, không tuyên bố thời gian tải giảm tương ứng 99%.
- Giữ nguyên toàn bộ tọa độ và trường ứng dụng sử dụng. Nén theo cấu trúc: source_details chỉ lưu ở hồ sơ GIS, URL từng đoạn đường OSM được dựng lại từ ID. Không bỏ lớp hoặc làm thưa tọa độ.
- Test HTTP lần đầu phát hiện đường dẫn ảnh tương đối trong CSS tách rời; sửa đường dẫn và thêm favicon, lần cuối không có HTTP 404 nội bộ. Trường hợp thiếu tệp dữ liệu hiển thị thông báo.
- Cần đưa toàn bộ data/runtime cùng index.html lên GitHub Pages; chỉ ghi đè index.html không đủ nữa.

## 4. Kết quả kiểm thử

| Kiểm tra | Kết quả |
|---|---|
| tests/verify-v21_1.py | PASS: 5.038 điểm phân tích Web/GeoJSON/CSV/GPKG, tọa độ, ID alias, chỉ mục, 54 đơn vị, 43.351 đường, 2.002 POI, dân số 1.411.579 |
| tests/verify-v21_1.py --qgis | PASS: QGIS 3.44.16 thực tế tải đủ 6 lớp, số lượng 1/54/54/43.351/2.002/5.038 |
| tests/verify-geometry.py | PASS: ranh hợp nhất, diện tích WGS84, nguồn thuộc tính, hash đường, số điểm Atlas, runtime |
| tests/test-logic.cjs | PASS: logic nghiệp vụ với SDK mô phỏng, gồm MCDA/A-B/Atlas/CSV/chi phí/báo cáo/3D/ghi chú và fallback |
| tests/test-routing20.cjs | PASS: phản hồi route/legs, lỗi NoRoute/NoSegment, dữ liệu không hợp lệ, mất mạng, hủy yêu cầu (mô phỏng) |
| tests/test-free-end.cjs | PASS: 240 ma trận và 25 điểm ghé |
| tests/test-table-layout.cjs | PASS: căn cột |
| tests/test-panels.cjs | PASS: thu gọn, mở lại, kéo/keyboard, trạng thái focus, không tự đổi camera (mô phỏng DOM) |
| tests/test-browser.cjs | PASS: Chrome thực tế qua HTTP localhost, nền nội bộ WeMap, chọn điểm/đường/polygon, click đối tượng thật có 2 lựa chọn, panel, Atlas tắt/bật tô màu, 3D nạp 10.598 công trình ở khu vực thử và pitch 53°, các tab chính và độ nhạy MCDA; kiểm tra 1366×768 và 390×844, không có lỗi JavaScript hoặc HTTP nội bộ |

Ảnh kiểm thử hiện hành: QA/current-*.png. Các bài kiểm thử logic không thay thế kiểm tra trình duyệt. Kiểm thử trình duyệt bao phủ các luồng trên, không phải mọi tổ hợp dữ liệu, trình duyệt, thiết bị hay tình huống người dùng.

## 5. Dịch vụ trực tuyến và giới hạn còn lại

- WeMap trực tuyến: đã thử sử dụng khóa do người dùng cung cấp trong phiên kiểm thử, không lưu khóa. Trong môi trường chạy thử không kết nối được máy chủ; nền nội bộ tự phục hồi đúng. Chưa chứng minh nền trực tuyến hoạt động thành công.
- OSRM: đã thử gửi yêu cầu định tuyến thật với ba tọa độ lấy từ mạng đường của dự án. Môi trường thử không nhận được phản hồi OSRM; ứng dụng báo lỗi rõ ràng. Không chạy tối ưu trực tuyến thành công do yêu cầu tuyến đầu tiên thất bại. Kiểm thử thuật toán và xử lý phản hồi mô phỏng đạt, không xem đó là kiểm chứng endpoint thật.
- Ranh giới hiển thị đã đồng nhất nhưng không tuyên bố đã xác nhận bản đồ pháp lý. 52 diện tích cấp xã còn lại chưa được đối chiếu riêng với nguồn có thẩm quyền. Dữ liệu nguồn và phần sai lệch được giữ minh bạch.
- Chưa triển khai bản này lên GitHub Pages; người dùng cần push và thử đường dẫn công khai từ trình duyệt của mình.

