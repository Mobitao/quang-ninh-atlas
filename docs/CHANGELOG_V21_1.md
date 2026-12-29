# V21.1 — thay đổi so với V21 FreeEnd

- Giữ nguyên sáu lớp bắt buộc, các file nguồn, danh mục và giấy phép. Tạo riêng GeoJSON/CSV/GeoPackage phân tích, dùng 5.039 ID; cập nhật dự án QGIS để nạp GPKG phân tích.
- Duy trì liên kết ID nguồn, ánh xạ 5 alias, xử lý hợp nhất đối tượng POI/cơ sở theo liên kết OSM xác định và không đếm tâm đã chọn như đối thủ.
- Định nghĩa tập ứng viên cùng loại/khả năng thay thế/chưa phân loại bằng bảng quy tắc theo tag ngành nguồn. Không chọn loại cụ thể: cùng ngành, không tách các nhóm sau. Không coi các loại chưa xác định là đối thủ gián tiếp. Quy tắc có tính heuristic, chưa được khảo sát kiểm định.
- Hiển thị mật độ cùng loại/ngành = số điểm / dân số trung bình sơ bộ 2025 cấp xã × 1.000, không trộn vào MCDA. Không sử dụng dân số xã để tính dân số trong bán kính.
- Thêm so sánh độ nhạy tại chi tiết địa bàn: thứ hạng mặc định vs hiện tại, cùng tập ứng viên.
- Thêm bộ chọn loại hình tại các trang chuyên sâu, đồng bộ với chế độ Khám phá nhanh, bảng so sánh và báo cáo. Bảng khoảng cách mở rộng đến các nhóm POI và đối thủ.
- Sửa hướng dẫn rebuild, phân biệt hồ sơ nguồn và phân tích, lưu lịch sử phiên bản dưới docs/archive. 
- Không thu thập bổ sung dữ liệu, không thay đổi trọng số mặc định, không đổi API định tuyến, không thay đổi số liệu gốc.
