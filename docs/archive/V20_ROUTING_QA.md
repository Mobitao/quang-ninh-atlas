# V20 Routing — báo cáo bàn giao

## Provider
- WeMap GL JS 0.0.4 giữ nguyên; không thay SDK, không gửi khóa WeMap cho bên thứ ba. Trang chính thức https://wemap.vn/ giới thiệu bản đồ/tìm kiếm và hệ sinh thái; chưa tìm được tài liệu HTTP Routing chính thức tương thích, vì vậy **không xác minh được quyền routing của khóa** và không tự đoán endpoint.
- OSRM Route/Trip FOSSGIS car, https://routing.openstreetmap.de/routed-car. Route GeoJSON overview=full, legs, km/time. Trip giữ điểm đầu/cuối, đề xuất theo chi phí định tuyến (không đảm bảo tối ưu tuyệt đối). Không cần Table vì Route/Trip đã trả về legs. Điểm snapping trong phạm vi 100m; đường ferry nếu profile cho phép là dữ liệu mạng OSM, không đảm bảo lịch tàu.
- Demo học tập không SLA, giới hạn 1 req/1,2s mỗi trang, chỉ bấm nút, attribution và link sửa map. Tọa độ có thể được ghi log bên máy chủ. Không dùng demo làm production.
- Tài liệu: https://project-osrm.org/docs/v5.24.0/api/ ; https://routing.openstreetmap.de/about.html

## Thay đổi
- src/routing-provider.js: adapter, xác thực input/response, parsing route/trip/geometry/legs, lỗi mạng.
- src/pages.js: state xuất phát + nhiều điểm, thứ tự, search, marker ảnh local, line GeoJSON, fit, request abort/version và timeout 15s, invalidate, lưu/CSV/in.
- src/index.template.html, src/style.css: bố cục tối thiểu, các nút và kết quả.
- src/ux.js, src/simple.js, src/inspect19.js: đổi nhãn và giữ hành động tích hợp; src/report.js: báo cáo dùng dữ liệu routing thật.
- build.py, index.html (build); tests/test-logic.cjs cập nhật kỳ vọng không vẽ đường giả; tests/test-routing20.cjs bổ sung. HUONG_DAN_V20.txt.
- Không sửa các lớp GeoJSON, assets panorama, dữ liệu kinh doanh, công trình, WeMap vendor hoặc thuật toán khảo sát bán kính.

## Kết quả QA
| Trường hợp | Kết quả |
|---|---|
| Chrome thật: Mường Thanh Grand Hạ Long (20.95425,107.02238) → Mường Thanh Luxury Hạ Long Centre (20.95583,107.04772) | PASS: 3,81 km, 5 phút, 1 chặng; đường màu xanh đi theo mạng đường; tự fit; nền WeMap SDK nội bộ. |
| Chrome thật: tải lại, lưu xuất phát và thứ tự | PASS: giữ điểm; km/thời gian trả về — cho tới khi tính lại; nền nội bộ tải không còn cảnh báo glyph sau sửa marker. |
| Chrome thật: thêm Chợ Hòn Gai và Bảo tàng Quảng Ninh | PASS thao tác nhập, danh sách 3 điểm, kết quả cũ bị xóa; Bãi Cháy và Hồng Gai. Chưa xác minh được kết quả tuyến 4 điểm vì Chrome ngắt capture. |
| Chrome thật: định tuyến giữa hai phường, qua cầu, vùng biển/đảo | CHƯA XÁC MINH đầy đủ; không ghi số liệu suy đoán. |
| Không có tuyến, NoSegment, response lỗi, tọa độ sai, offline, abort, Trip mapping | PASS unit test với response mô phỏng (không phải live API). |
| API timeout | Implement timeout 15s & abort/version; chưa kiểm thử timeout thực trên Chrome. |
| Thêm/xóa/đổi thứ tự, xuất CSV, checklist, 6 lớp, radius, 54 đơn vị, 635.560 công trình | PASS unit/regression trên Node (mock SDK). |
| Backend test qua terminal | DNS host không phân giải được, nhưng Chrome đã gọi thành công real Route Service. |

Lệnh đã chạy: python build.py; node tests/test-routing20.cjs; node tests/test-logic.cjs. Exit code 0.
Hạn chế: Chrome live thất bại capture khi tiếp tục kiểm thử; chưa xác minh Trip live, tuyến xuyên phường/biển, timeout thực, hoặc SDK nền trực tuyến bằng khóa hiện tại trong V20. Không có kết quả giả. Cần kiểm thử bổ sung trước triển khai thực tế.

## So sánh byte với baseline V19
- Tệp nguyên trạng: 1415
- Đã sửa: build.py, index.html, src\index.template.html, src\inspect19.js, src\pages.js, src\report.js, src\simple.js, src\style.css, src\ux.js, tests\test-logic.cjs
- Thêm: HUONG_DAN_V20.txt, src\routing-provider.js, tests\test-routing20.cjs, V20_ROUTING_QA.md
