
# QUẢNG NINH ATLAS — MARKET RESEARCH WEBGIS

## 1. Giới thiệu

Quảng Ninh Atlas là hệ thống WebGIS hỗ trợ nghiên cứu thị trường, phân tích không gian địa lý, đánh giá tiềm năng kinh doanh và lựa chọn địa điểm đầu tư trên địa bàn tỉnh Quảng Ninh.

Hệ thống tích hợp dữ liệu hành chính, dân số, giao thông, địa điểm quan tâm (POI) và cơ sở kinh doanh trên nền tảng bản đồ số WeMap SDK, cung cấp các công cụ hỗ trợ ra quyết định và lập kế hoạch khảo sát thực địa.

## 2. Mục tiêu

- Xây dựng hệ thống bản đồ số phục vụ nghiên cứu thị trường tỉnh Quảng Ninh.
- Tích hợp và trực quan hóa các lớp dữ liệu kinh tế, dân cư và địa lý.
- Đánh giá tiềm năng kinh doanh theo từng đơn vị hành chính.
- Phân tích môi trường cạnh tranh và khả năng tiếp cận khách hàng.
- Hỗ trợ lựa chọn địa điểm kinh doanh dựa trên phân tích đa tiêu chí.
- Hỗ trợ lập kế hoạch và tối ưu lộ trình khảo sát thực địa.

## 3. Truy cập hệ thống

- Website: https://mobitao.github.io/quang-ninh-atlas/
- Mã nguồn: https://github.com/Mobitao/quang-ninh-atlas

## 4. Dữ liệu hệ thống

### 4.1. Các lớp dữ liệu chính

| STT | Lớp dữ liệu | Quy mô |
|---|---|---:|
| 1 | Địa giới hành chính tỉnh | 1 |
| 2 | Đơn vị hành chính cấp xã | 54 |
| 3 | Hệ thống đường giao thông và lối đi | 43.351 đoạn |
| 4 | Địa điểm quan tâm (POI) | 2.002 điểm |
| 5 | Dân số theo đơn vị hành chính | 1.411.579 người |
| 6 | Cơ sở kinh doanh | 5.039 điểm |

Đơn vị hành chính bao gồm 30 phường, 22 xã và 2 đặc khu. Dữ liệu dân số sử dụng số liệu dân số trung bình sơ bộ năm 2025.

### 4.2. Dữ liệu bổ sung

| Dữ liệu | Quy mô |
|---|---:|
| Công trình xây dựng theo metadata | 635.560 |
| Tệp dữ liệu ô công trình | 1.265 |
| Bản ghi cơ sở kinh doanh ban đầu | 5.044 |
| Cơ sở kinh doanh sau hợp nhất | 5.039 |

Dữ liệu được tổ chức, chuẩn hóa và kiểm tra nhằm bảo đảm tính nhất quán giữa hệ thống WebGIS và dự án QGIS.

### 4.3. Nguồn và chất lượng dữ liệu

Thông tin về nguồn dữ liệu, phương pháp xử lý, phạm vi sử dụng và kết quả kiểm định được lưu trữ trong thư mục `quality/`.

## 5. Chức năng chính

### 5.1. Tổng quan thị trường

- Thống kê các chỉ tiêu kinh tế, dân số và địa lý toàn tỉnh.
- Tổng hợp thông tin theo từng đơn vị hành chính.
- Trực quan hóa dữ liệu bằng biểu đồ, bảng thống kê và bản đồ.

### 5.2. Bản đồ và dữ liệu

- Hiển thị các lớp dữ liệu trên nền bản đồ WeMap.
- Bật, tắt và tương tác với từng lớp dữ liệu.
- Tìm kiếm, lọc và truy xuất thông tin đối tượng địa lý.
- Hiển thị bản đồ 2D và 3D.
- Trực quan hóa mật độ, phân bố và đặc điểm không gian.

### 5.3. Tìm kiếm địa bàn kinh doanh

- Đánh giá và xếp hạng địa bàn bằng phương pháp phân tích đa tiêu chí (MCDA).
- Tùy chỉnh trọng số theo mục tiêu nghiên cứu.
- Phân tích theo từng ngành và loại hình kinh doanh.
- Đánh giá mật độ cơ sở kinh doanh trên 1.000 dân.
- Nhận diện các nhóm cơ sở cùng loại và có khả năng thay thế.
- So sánh kết quả với bộ trọng số mặc định.

### 5.4. Phân tích và khảo sát vị trí

- Khảo sát một vị trí hoặc so sánh hai vị trí tiềm năng.
- Phân tích các đối tượng trong bán kính khảo sát.
- Thống kê cơ sở kinh doanh, đối thủ tiềm năng và POI.
- Đánh giá các nguồn khách hàng và tiện ích hỗ trợ.
- Phân tích phân bố đối tượng theo từng khoảng cách.

### 5.5. Phân tích chi phí và hòa vốn

- Thiết lập các giả định về chi phí đầu tư và vận hành.
- Ước tính doanh thu và kết quả kinh doanh theo kịch bản.
- Tính toán điểm hòa vốn.
- Hỗ trợ đánh giá tính khả thi về mặt tài chính của địa điểm kinh doanh.

### 5.6. So sánh và báo cáo

- So sánh các địa bàn theo nhiều nhóm chỉ tiêu.
- Tổng hợp kết quả phân tích thị trường.
- Lưu danh sách địa bàn quan tâm.
- Xuất dữ liệu dưới định dạng CSV.
- In báo cáo phục vụ nghiên cứu và trình bày kết quả.

### 5.7. Lập kế hoạch khảo sát thực địa

- Xác định điểm xuất phát và tối đa 25 điểm khảo sát.
- Tính toán lộ trình theo mạng lưới giao thông.
- Tối ưu thứ tự các điểm khảo sát nhằm giảm tổng quãng đường di chuyển.
- Hỗ trợ mô hình điểm xuất phát cố định, điểm kết thúc tự do.
- Quản lý ghi chú và danh sách công việc khảo sát.

## 6. Công nghệ sử dụng

| Công nghệ | Vai trò |
|---|---|
| HTML5 | Xây dựng cấu trúc giao diện |
| CSS3 | Thiết kế và bố cục giao diện |
| JavaScript | Xử lý dữ liệu và logic nghiệp vụ |
| WeMap SDK | Hiển thị và tương tác bản đồ |
| GeoJSON | Biểu diễn dữ liệu không gian |
| QGIS | Xử lý, quản lý và kiểm định dữ liệu GIS |
| Python | Xử lý dữ liệu và xây dựng bản triển khai |
| MCDA | Phân tích đa tiêu chí và xếp hạng địa bàn |
| OSRM | Tính toán và hỗ trợ tối ưu lộ trình |
| GitHub Pages | Triển khai website |

## 7. Cấu trúc dự án

```text
Quang_Ninh_Atlas/
├── assets/          # Tài nguyên giao diện
├── data/            # Dữ liệu sử dụng trong hệ thống
├── docs/            # Tài liệu kỹ thuật
├── GIS/             # Dự án và dữ liệu QGIS
├── QA/              # Hồ sơ kiểm thử
├── quality/         # Nguồn dữ liệu và kiểm định chất lượng
├── src/             # Mã nguồn phát triển
├── tests/           # Các chương trình kiểm thử
├── tools/           # Công cụ hỗ trợ xử lý dữ liệu
├── vendor/          # Thư viện và SDK
├── build.py         # Chương trình xây dựng website
├── index.html       # Website triển khai
├── wemap-key.js     # Cấu hình WeMap
└── README.md        # Tài liệu giới thiệu dự án
```

## 8. Hướng dẫn cài đặt và sử dụng

### 8.1. Chạy website trên máy tính

Yêu cầu: Python 3 và trình duyệt Chrome hoặc Microsoft Edge.

Bước 1: Tải mã nguồn dự án từ GitHub.

```bash
git clone https://github.com/Mobitao/quang-ninh-atlas.git
```

Bước 2: Di chuyển vào thư mục dự án.

```bash
cd quang-ninh-atlas
```

Bước 3: Khởi chạy máy chủ cục bộ.

```bash
python -m http.server 8000
```

Bước 4: Truy cập địa chỉ sau trên trình duyệt.

```text
http://localhost:8000/
```

Có thể mở trực tiếp `index.html`. Tuy nhiên, sử dụng máy chủ cục bộ được khuyến nghị để hạn chế các vấn đề liên quan đến quyền truy cập tệp và dữ liệu trình duyệt.

### 8.2. Cấu hình WeMap

Khóa truy cập WeMap có thể được thiết lập thông qua mục Cài đặt WeMap trong hệ thống để sử dụng nền bản đồ trực tuyến.

Không công khai khóa truy cập riêng trong mã nguồn.

### 8.3. Sử dụng dữ liệu GIS

Mở dự án sau bằng phần mềm QGIS:

```text
GIS/Quang_Ninh_FIXED.qgz
```

Dự án bao gồm sáu lớp dữ liệu chính phục vụ nghiên cứu và phân tích không gian.

## 9. Xây dựng và kiểm thử

Xây dựng lại website từ mã nguồn:

```bash
python build.py
```

Kiểm thử dữ liệu và các chức năng của hệ thống:

```bash
python tests/verify-v21_1.py
node tests/test-logic.cjs
node tests/test-routing20.cjs
node tests/test-free-end.cjs
node tests/test-table-layout.cjs
node tests/test-panels.cjs
```

Các tài liệu kỹ thuật và hồ sơ kiểm định được lưu trong `docs/`, `QA/` và `quality/`.

## 10. Phạm vi và giới hạn

- Dữ liệu cơ sở kinh doanh phản ánh các đối tượng được ghi nhận trong tập dữ liệu nghiên cứu, không đại diện cho toàn bộ doanh nghiệp đăng ký trên địa bàn.
- Dữ liệu địa giới và diện tích có thể tồn tại sai lệch giữa các nguồn, cần được đối chiếu với dữ liệu chính thức trước khi sử dụng cho các quyết định quan trọng.
- Kết quả phân tích MCDA phụ thuộc vào chất lượng dữ liệu đầu vào và trọng số tiêu chí.
- Khoảng cách trong phân tích bán kính được tính theo đường chim bay bằng công thức Haversine.
- Chiều cao công trình trong bản đồ 3D chủ yếu mang tính minh họa.
- Chức năng định tuyến OSRM yêu cầu kết nối Internet và không phản ánh tình trạng giao thông theo thời gian thực.
- Kết quả phân tích chi phí, doanh thu và hòa vốn phụ thuộc vào các giả định do người dùng thiết lập.

Hệ thống đóng vai trò hỗ trợ nghiên cứu thị trường và ra quyết định, không thay thế cho khảo sát thực địa hoặc thẩm định đầu tư chuyên nghiệp.

## 11. Thông tin học phần

- Học phần: Hệ thống thương mại điện tử.
- Đơn vị: Trường Đại học Công nghệ — Đại học Quốc gia Hà Nội (VNU-UET).
- Năm học: 2026–2027.
- Đề tài: Xây dựng hệ thống Market Research cho tỉnh Quảng Ninh trên nền tảng WebGIS.
