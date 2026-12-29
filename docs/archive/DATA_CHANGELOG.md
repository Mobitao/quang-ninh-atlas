# Dữ liệu V18
- Tích hợp bộ điểm kinh doanh V8 vào ứng dụng V17. Bản xuất GIS và bảng chuẩn đối chiếu theo site_id / record_id khi build. Xem quality/DATA_QUALITY_REPORT.md, DATA_SOURCES.md, enterprises.csv và các tệp kiểm tra trong quality.
- 5.044 địa điểm thuộc 53/54 địa bàn. Mức A có 3 địa điểm gắn pháp nhân, B có 45 địa điểm đã đối chiếu, C có 4.996 điểm từ bản đồ. 10 bản ghi có mã số thuế. Thiếu dữ liệu không đồng nghĩa không có kinh doanh.
- Cả 5.044 điểm đạt kiểm tra ranh giới của bộ phát hành. Không dịch tọa độ để xử lý 6 trường hợp cũ. Kết quả này không xác nhận địa chỉ ngoài thực địa.
- 54 địa bàn kèm dân số, đường bao tỉnh, 43.351 đoạn đường và 2.002 POI. 412 cặp POI theo cùng đối tượng OSM được dùng để nhận diện trùng khi đếm đối thủ. 30 cặp gần tên/vị trí chưa tự gộp. Tổng số hai lớp vẫn tính riêng.
- Bộ công trình V17 giữ nguyên 635.560 đường bao. Chỉ 20 bản ghi có chiều cao và 21 có số tầng. 635.519 còn lại dùng 6 m minh họa.
- Mã loại hình từ các nguồn khác nhau có thể khác nhau. Ví dụ nhóm lưu trú có 699 điểm mang nhãn Lưu trú và 9 điểm tourism:hotel. Phân nhóm chi tiết theo nhãn nguồn có thể bỏ sót đối thủ. Chưa xác minh tình trạng hoạt động của toàn bộ mẫu.
