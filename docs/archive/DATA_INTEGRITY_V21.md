# Đối chiếu dữ liệu

| Chỉ tiêu | V19 Multi | V20 | V21 trong ứng dụng |
|---|---:|---:|---:|
| Đơn vị hành chính |54|54|54|
| Dân số sơ bộ 2025 |1.411.579|1.411.579|1.411.579|
| Cơ sở |5.044|5.044|5.039|
| POI |2.002|2.002|2.002|
| Đối tượng đường |43.351|43.351|43.351|
| Công trình |635.560|635.560|635.560|
| Tile |1.265|1.265|1.265|

Các tệp GIS, dữ liệu, thư viện và hồ sơ chất lượng giống nhau giữa hai bản. Giữ nguyên GeoJSON, GeoPackage, QGIS và nguồn kiểm chứng. Đã đọc từng tile, kiểm đếm theo manifest và xác nhận 635.560 ID công trình riêng biệt. 2.002 POI có cặp tên và hình học riêng biệt.

## Quy tắc tính điểm kinh doanh

5.044 ID nguồn riêng biệt, trong đó có năm cặp Overture mức C cùng tên, mã địa bàn, ngành và hình học điểm. Giữ bản ghi có độ tin cậy cao hơn, khi bằng nhau giữ dòng đầu. Khác biệt về địa chỉ và thuộc tính nguồn vẫn còn trong dữ liệu gốc. Đây là quy tắc gộp phục vụ phân tích, chưa được đối chứng thực địa. Xem V21_aliases.json theo thứ tự tên, ID giữ lại, ID gộp.

Dữ liệu nhúng và tổng Atlas được tính lại. Mẫu hoạt động có 3 điểm mức A, 45 mức B và 4.991 mức C trên 53/54 đơn vị. Không suy diễn thiếu mẫu thành thiếu cạnh tranh. Dữ liệu GIS và báo cáo QA gốc vẫn có 5.044 dòng. Không cộng cơ học số cơ sở với số POI vì có thể cùng đối tượng.

## SHA-256 của hai ZIP dùng để build

- Quang_Ninh_Atlas_v19_Multi.zip  810f4343dcb777c5fe453f645a93a85e067e8cab24962df828a0d99c926cdc68
- Quang_Ninh_Atlas_v20.zip  2416358db229b7a8c6ae8b851dd6f1fd4aa6fef1e1af8255f242c0308e80b78f