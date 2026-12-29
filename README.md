# QUẢNG NINH ATLAS

**Hệ thống WebGIS hỗ trợ nghiên cứu thị trường tại tỉnh Quảng Ninh**

Bài tập lớn học phần Hệ thống thương mại điện tử — Trường Đại học Công nghệ, Đại học Quốc gia Hà Nội (VNU-UET).

- [Truy cập website](https://mobitao.github.io/quang-ninh-atlas/)
- [Mã nguồn dự án](https://github.com/Mobitao/quang-ninh-atlas)

## 1. Tổng quan dự án

Quảng Ninh Atlas là hệ thống nghiên cứu thị trường (Market Research) ứng dụng công nghệ GIS và bản đồ số WeMap SDK, hỗ trợ người dùng tìm hiểu đặc điểm dân cư, giao thông, tiện ích và hoạt động kinh doanh tại tỉnh Quảng Ninh.

Hệ thống tích hợp dữ liệu không gian với các công cụ phân tích nhằm hỗ trợ đánh giá tiềm năng thị trường, nhận diện mức độ cạnh tranh, lựa chọn địa bàn kinh doanh và lập kế hoạch khảo sát thực tế.

## 2. Hệ thống dữ liệu

Dự án xây dựng sáu lớp dữ liệu chính theo phạm vi nghiên cứu:

| Lớp dữ liệu | Quy mô và nội dung |
| --- | --- |
| Địa giới hành chính | Ranh giới tỉnh Quảng Ninh |
| Đơn vị hành chính cấp xã | 54 đơn vị: 30 phường, 22 xã và 2 đặc khu |
| Giao thông | 43.351 đoạn đường và lối đi |
| Điểm quan tâm (POI) | 2.002 địa điểm tiện ích và dịch vụ |
| Dân số | 1.411.579 người, phân bố theo đơn vị cấp xã (số liệu sơ bộ năm 2025) |
| Cơ sở kinh doanh | 5.038 địa điểm kinh doanh có tọa độ địa lý trong tập dữ liệu phân tích |

Ngoài sáu lớp chính, hệ thống tích hợp dữ liệu đường bao công trình để trực quan hóa không gian đô thị trên bản đồ 2D và 3D.

Dữ liệu được tổng hợp từ niên giám thống kê Quảng Ninh, OpenStreetMap, các nguồn dữ liệu mở và nguồn thu thập của dự án. Thông tin nguồn chi tiết được lưu tại [hồ sơ dữ liệu](quality/DATA_SOURCES.md).

## 3. Chức năng chính

| Chức năng | Nội dung |
| --- | --- |
| **Tổng quan thị trường** | Thống kê dân số, giao thông, địa điểm kinh doanh và tiện ích trên toàn tỉnh. |
| **Tìm địa bàn** | Xếp hạng các xã, phường và đặc khu theo tiêu chí thị trường; hỗ trợ điều chỉnh trọng số và phân tích theo ngành kinh doanh. |
| **Khảo sát vị trí** | Đánh giá khu vực xung quanh một vị trí, phân tích đối thủ cạnh tranh tiềm năng, tiện ích, nguồn khách và so sánh hai vị trí A/B. |
| **So sánh** | Đối chiếu các địa bàn và các chỉ tiêu quan trọng để hỗ trợ lựa chọn khu vực kinh doanh. |
| **Chi phí và hòa vốn** | Ước tính chi phí, doanh thu và điểm hòa vốn theo các giả định do người dùng thiết lập. |
| **Lập kế hoạch khảo sát** | Lựa chọn điểm xuất phát, các điểm cần ghé, tính lộ trình ô tô và tối ưu thứ tự khảo sát. |
| **Báo cáo** | Tổng hợp kết quả nghiên cứu, lưu hồ sơ và xuất dữ liệu phục vụ phân tích. |
| **Bản đồ và dữ liệu** | Trực quan hóa sáu lớp dữ liệu, tìm kiếm đối tượng, lọc thông tin và hiển thị bản đồ 2D/3D. |

## 4. Phương pháp và công nghệ

- **WeMap SDK:** Hiển thị bản đồ số và các lớp dữ liệu không gian.
- **QGIS và GeoJSON:** Xử lý, tổ chức và trực quan hóa dữ liệu địa lý.
- **MCDA:** Đánh giá và xếp hạng địa bàn dựa trên nhiều tiêu chí thông qua chuẩn hóa Min-Max và mô hình tổng trọng số WSM.
- **Haversine:** Tính khoảng cách địa lý phục vụ phân tích bán kính khảo sát.
- **OSRM:** Tính lộ trình theo mạng lưới đường bộ và hỗ trợ tối ưu thứ tự điểm ghé với điểm kết thúc tự do.
- **HTML, CSS, JavaScript và Python:** Xây dựng giao diện, xử lý dữ liệu và phát triển hệ thống; website được triển khai trên GitHub Pages.

## 5. Giá trị ứng dụng

Quảng Ninh Atlas kết nối dữ liệu, bản đồ và công cụ phân tích trong một quy trình nghiên cứu thị trường thống nhất, từ khảo sát tổng quan đến lựa chọn địa bàn, đánh giá vị trí, dự kiến chi phí và lập kế hoạch khảo sát thực tế.

Hệ thống hướng đến việc hỗ trợ ra quyết định kinh doanh có căn cứ, tiết kiệm thời gian thu thập thông tin và nâng cao hiệu quả khảo sát thị trường.

*Phạm vi sử dụng: Kết quả phân tích mang tính hỗ trợ sàng lọc và tham khảo. Dữ liệu kinh doanh là tập địa điểm ghi nhận, không phải danh sách toàn bộ doanh nghiệp đã đăng ký; ranh giới hiển thị không thay thế bản đồ địa giới pháp lý.*
