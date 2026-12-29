# QUẢNG NINH ATLAS — MARKET RESEARCH WEBGIS

Quảng Ninh Atlas là hệ thống WebGIS hỗ trợ nghiên cứu thị trường, phân tích không gian, sàng lọc địa bàn kinh doanh và lập kế hoạch khảo sát tại Quảng Ninh. Hệ thống kết hợp bản đồ WeMap SDK với dữ liệu dân cư, giao thông, POI và cơ sở kinh doanh.

- Website triển khai: https://mobitao.github.io/quang-ninh-atlas/
- Repository: https://github.com/Mobitao/quang-ninh-atlas

## Dữ liệu

| Lớp dữ liệu | Quy mô |
|---|---:|
| Địa giới toàn tỉnh | 1 |
| Đơn vị cấp xã | 54 (30 phường, 22 xã, 2 đặc khu) |
| Dân số trung bình sơ bộ 2025 | 1.411.579 người |
| Đoạn đường và lối đi | 43.351 |
| Điểm quan tâm (POI) | 2.002 |
| Địa điểm kinh doanh phân tích | 5.038 |

Nguồn dữ liệu kinh doanh gồm 5.044 quan sát; hợp nhất sáu bản ghi trùng, bảo toàn ID nguồn và hồ sơ kiểm định. 5.038 là số điểm phân tích, không phải số pháp nhân đã đăng ký. Lớp công trình dùng 635.560 hình dạng theo metadata, phân thành 1.265 ô dữ liệu để tải theo vùng.

## Chức năng

- **Tổng quan:** Thống kê dân số, địa bàn, giao thông, POI và cơ sở kinh doanh.
- **Bản đồ và dữ liệu:** Bật/tắt sáu lớp GIS, tìm kiếm, truy vấn đối tượng, bản đồ 2D/3D, phân tích Atlas theo mật độ và độ phủ.
- **Tìm địa bàn:** Xếp hạng MCDA (Min–Max, tổng trọng số WSM), tùy chỉnh trọng số, phân tích cạnh tranh riêng theo ngành/loại hình và kiểm tra độ nhạy theo diện tích.
- **Khảo sát vị trí:** Phân tích bán kính, so sánh A/B, phân bố theo các khoảng không chồng lặp, nguồn khách tiềm năng và nhóm dịch vụ hỗ trợ.
- **So sánh và tài chính:** Đối chiếu địa bàn, lập giả định chi phí, doanh thu và hòa vốn.
- **Lập kế hoạch khảo sát:** Điểm xuất phát cố định và tối đa 25 điểm ghé; tính lộ trình ô tô OSRM hoặc tối ưu thứ tự với điểm cuối tự do.
- **Báo cáo:** Tổng hợp kết quả, xuất CSV, lưu hồ sơ trên trình duyệt và in báo cáo.

## Công nghệ

HTML, CSS, JavaScript, WeMap SDK, GeoJSON, QGIS, Python, MCDA, OSRM và GitHub Pages.

## Sử dụng

Giải nén toàn bộ dự án hoặc clone repository. Giữ nguyên các đường dẫn tương đối.

    python -m http.server 8000

Mở http://localhost:8000/ bằng Chrome hoặc Edge. Bản đồ nội bộ chạy bằng SDK và dữ liệu trong dự án; để dùng thêm nền bản đồ trực tuyến, nhập khóa của bạn trong Cài đặt WeMap. Không đưa khóa cá nhân vào mã nguồn công khai.

Để mở dữ liệu GIS, sử dụng QGIS và tệp GIS/Quang_Ninh_FIXED.qgz.

## Cấu trúc

| Tệp/thư mục | Mục đích |
|---|---|
| index.html | Trang vào của website |
| data/runtime/ | JavaScript, CSS và dữ liệu triển khai theo từng lớp |
| assets/, vendor/, data/buildings_v17/ | Tài nguyên, SDK và ô dữ liệu công trình |
| wemap-key.js | Cấu hình khóa để trống mặc định |
| src/, build.py | Mã nguồn và công cụ xây dựng |
| GIS/ | Dự án QGIS, dữ liệu không gian gốc và phân tích |
| quality/ | Nguồn, dữ liệu nguyên trạng, đối chiếu và kiểm định |
| tests/, tools/ | Kiểm thử và công cụ xử lý |
| docs/, QA/ | Tài liệu kỹ thuật và hồ sơ kiểm thử |

Khi triển khai GitHub Pages cần giữ index.html, data/, assets/, vendor/, wemap-key.js và .nojekyll. Không chỉ thay riêng index.html vì mã nguồn và dữ liệu runtime được tải từ tệp riêng. Không cần đưa ZIP lên repository; có thể đưa đầy đủ thư mục mã nguồn để phục vụ chấm bài nếu được phép công khai dữ liệu.

## Xây dựng và kiểm thử

Python 3, Node.js và QGIS Python (Shapely, pyproj) cho kiểm định hình học.

    python build.py
    python tests/verify-v21_1.py
    python tests/verify-geometry.py
    node tests/test-logic.cjs
    node tests/test-routing20.cjs
    node tests/test-free-end.cjs
    node tests/test-table-layout.cjs
    node tests/test-panels.cjs
    node tests/test-browser.cjs

Với môi trường PyQGIS, chạy python tests/verify-v21_1.py --qgis để tải và kiểm tra trực tiếp sáu lớp trong QGIS. Kiểm thử Chrome tùy chọn khóa qua biến môi trường WEMAP_TEST_TOKEN, không lưu khóa vào dự án.

## Phương pháp và giới hạn

- Dữ liệu địa giới hiển thị sử dụng bộ polygon cộng đồng; ranh tỉnh là hợp hình học của 54 đơn vị. Không phải bản đồ địa giới pháp lý.
- Mật độ và MCDA sử dụng diện tích thuộc tính nguồn; diện tích hình học WGS84 lưu riêng để so sánh. Hồng Gai (5 km²) và Hạ Long (6,08 km²) đã đối chiếu [Cổng thông tin Quảng Ninh](https://quangninh.gov.vn/Trang/ChiTietBVGioiThieu.aspx?bvid=526). Các đơn vị còn lại chưa được đối chiếu riêng với bản đồ pháp lý. Xem quality/area_comparison.csv và quality/geometry_audit.json.
- Dân số là số liệu sơ bộ, không phải lượng khách; POI và cơ sở kinh doanh có thể giao nhau, không cộng cơ học. Dữ liệu kinh doanh không phải tổng điều tra.
- Khoảng cách bán kính dùng Haversine; không phải thời gian đi lại. Chiều cao mô hình công trình chủ yếu minh họa.
- MCDA và các chỉ số cạnh tranh là công cụ sàng lọc tương đối, không dự báo thành công. Chi phí và hòa vốn phụ thuộc giả định người dùng.
- OSRM cần Internet, không có SLA hay giao thông thời gian thực; tọa độ định tuyến gửi tới routing.openstreetmap.de. Nếu không tạo được tuyến thật, hệ thống báo lỗi, không vẽ tuyến giả.

Nguồn và hồ sơ kiểm định gốc trong quality/; tài liệu cũ và ảnh QA lịch sử không thay thế kết quả kiểm thử hiện hành. Xem docs/TECHNICAL_VALIDATION.md.

## Học phần

Hệ thống thương mại điện tử — Trường Đại học Công nghệ, Đại học Quốc gia Hà Nội (VNU-UET).
