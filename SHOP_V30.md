# DDay Judgement 19.9b · V30

## Mua tại công trình

Ở chế độ Cổ điển, bấm hoặc chạm vào công trình của phe mình hay bảng tên có biểu tượng túi. Chọn một món để xem giá, số lượng, thời gian chờ và điều kiện mua. Bấm **Mua ngay** hoặc **Thuê quân** để xác nhận. Tướng phải còn sống và đang ở nhà hoặc cách công trình tối đa 1.000 đơn vị. Có thể xem hàng trước khi đến gần.

Mỗi phe có 12 quầy. Khi trận đấu đạt 29 phút 15 giây, quầy Sách mỗi bên nhường chỗ cho quầy Rồng. Dữ liệu hai phe gồm 111 vật phẩm và 45 loại lính thuê. Giao dịch Online và LAN được máy chủ kiểm tra theo phe, vị trí, tiền, danh mục và lượng hàng còn lại.

## Phạm vi bản web

- Phím **B** hoặc nút **Cửa hàng B** mở nhanh cửa hàng cũ. Phần này vẫn dùng quy tắc mua nhanh, gồm thời gian bán thợ và lượng pháo dự trữ riêng. Chọn công trình để dùng danh mục của bản đồ.
- Công trình dùng tư thế đứng tĩnh. Một số quân thuê dùng mô hình gần nhất sẵn có. Lính tự đi đường, tàu trinh sát mở tầm nhìn và chưa có chức năng chở quân.
- Chế độ Sinh tồn có 12 quầy phe Ánh Sáng. Chế độ Luyện tập không đặt các quầy này.

## Chạy và kiểm tra

Trên Windows, mở `CHOI_V30.cmd` hoặc `CHOI_LAN_V30.cmd` ở thư mục cha của Judgement-V30. Với bản máy chủ, cài các gói theo package.json rồi chạy `npm start`. Đường dẫn `/health` trả về phiên bản `0.30.0`.

Chạy `npm test` để kiểm tra mô phỏng và mạng. `node qa/market30.mjs` chạy thử thao tác mua trong Chromium trên màn hình 1280×720, 844×390 và 390×844 khi có Playwright và Chromium.
