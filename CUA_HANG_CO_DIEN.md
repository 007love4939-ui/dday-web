# Cửa hàng Cổ điển

Nhấn **B** khi chơi. Để mua, bán hoặc ghép đồ, tướng cần đứng trong bán kính 1.250 của nhà chính phe mình. Có thể giao dịch khi đang chờ hồi sinh, trừ việc đọc sách. Dùng đồ trong hành trang và gửi tài nguyên cho đồng đội được phép từ mọi nơi.

## Sách

Chọn sách rồi nhấn **Mua và đọc**. Chỉ số được cộng vĩnh viễn cho trận hiện tại, không cần ô đồ trống. Bảng **Đã đọc** cộng dồn phần thuộc tính và máu tăng thêm. Sách của mỗi phe dùng chung một kho, tự bổ sung theo thời gian trận đấu.

| Sách | Trước 29:15 | Từ 29:15 tại Long điện | Tác dụng |
|---|---|---|---|
| Sức mạnh | 350 vàng | 400 vàng và 4 gỗ | +2 sức mạnh |
| Nhanh nhẹn | 450 vàng | 550 vàng và 4 gỗ | +2 nhanh nhẹn |
| Trí tuệ | 300 vàng | 350 vàng và 3 gỗ | +2 trí tuệ |
| Tri thức | 400 vàng | 550 vàng và 5 gỗ | +1 mỗi thuộc tính |
| Sinh lực | 150 vàng | Hết bán | +50 máu tối đa |
| Kinh nghiệm | 800 vàng | Hết bán | 500 kinh nghiệm trước hệ số |
| Trưởng lão | 1.200 vàng và 1 gỗ | 1.500 vàng và 5 gỗ | +2 mỗi thuộc tính và 500 kinh nghiệm trước hệ số |

Kinh nghiệm từ sách dùng cùng hệ số với kinh nghiệm chiến đấu. Bạn nhận 300 điểm trước 14:15, 400 từ 14:15 đến trước 29:15 và 500 từ 29:15.

## Đổi & gửi

- Đổi 800 vàng lấy 6 gỗ hoặc đổi 10 gỗ lấy 800 vàng.
- Chọn **Gửi đồng đội**, chọn người nhận rồi nhập số vàng và gỗ. Có thể để trống một ô. Bot cùng đội cũng nhận được tài nguyên.
- **Hồi sinh toàn trận** mở từ 01:00, giá 1.000 vàng và 10 gỗ. Phép rút thời gian chờ của tướng đã chết ở **cả hai phe** xuống 1 giây. Xem số tướng mỗi bên sắp hồi sinh trước khi dùng.

## Viện quân

- Pháo công thành giá 800 vàng. Chỉ huy mở từ 03:20 với giá 2.000 vàng và 20 gỗ. Cả hai tự tiến đường giữa, người mua được tính công hạ địch.
- Ba loại phép gọi quái có giá lần lượt 300 vàng và 3 gỗ, 500 vàng và 5 gỗ, 800 vàng và 5 gỗ. Mỗi lần gọi 3 quái **trung lập** trên đường giữa gần phía đối phương. Quái có thể đánh cả người mua.
- Từ 29:15, mỗi cờ giá 1.000 vàng và 20 gỗ tăng thêm 30% máu gốc của quân phe và công trình. Tướng, quái trung lập và quân thuộc sở hữu của tướng không nhận hiệu ứng. Mốc 30:05 tự cộng một lần cho cả hai phe, kể cả khi đã mua đủ 5 cờ. Không mua thêm được khi tổng số lần cộng đã đạt 5. Nếu lần mua làm tổng tăng từ 4 lên 5, người mua được hoàn lại 20 gỗ.

## Sửa nhà và dịch chuyển

Mở **Viện quân → Thợ sửa nhà**. Mỗi thợ giá 400 vàng, có 1.000 máu và 10 giáp. Kho phe chứa tối đa 3 thợ và bổ sung 1 thợ mỗi 30 giây. Thợ chạy đến sửa nhà chính trước, sau đó chọn trụ hoặc trại gần nhất còn sống, bị hư hại và có thể tiếp cận. Phe địch có thể giết thợ.

Thợ trừ dần vàng và gỗ của người thuê theo phần máu đã sửa. Thiếu tiền hoặc gỗ thì thợ chờ. Nút **Dừng sửa** và **Sửa tiếp** điều khiển toàn bộ thợ do bạn thuê, kể cả khi bạn ở xa. Trong 15 giây đầu, người ở ô đầu của mỗi phe có thể chọn **Cấm sửa hai phe (-nr)** tại đây. Luật áp dụng đến hết trận, dừng cả thợ đã thuê và chặn thuê thêm.

**Cuộn dịch chuyển** giá 400 vàng, giới hạn 1 cuộn mỗi tướng. Cuộn được tiêu hao khi bắt đầu niệm. Sau 1 giây bạn về gần nhà chính, giữ lượng máu hiện có. Ra lệnh di chuyển, dừng, bị trói, choáng hoặc nhận sát thương trong lúc niệm sẽ hủy phép. Người chơi và Bot đều cần cuộn hoặc kỹ năng riêng để dịch chuyển. Bot có thể mua cuộn tại căn cứ. Khi hết cuộn, Bot đi bộ về nếu không dùng được kỹ năng dịch chuyển.

Dữ liệu sửa nhà dựa trên bảng UnitBalance và hệ số của Ahrp. V19 tự chọn mục tiêu, tính phí từng giây và dùng mẫu lính sẵn có để hiển thị thợ. Tự chọn nơi dịch chuyển và các luật ngắt phép là cách triển khai trên bản web.

## Đối chiếu và khác biệt

Dữ liệu lấy từ JDay199b do người dùng cung cấp. Danh sách cửa hàng và đơn vị nằm trong war3map.w3u, giá và chu kỳ nhập hàng trong war3map.w3t. Các thuộc tính không ghi đè như giá sách trí tuệ và giá cờ lấy từ ItemData của Warcraft III. Giá trị của AImh, AIxm, AInm, AIgm, AItm, AIe2 lấy từ AbilityData. Các hàm DdayWarning2, BuyFlag, Tithe, Exchange, Spell_Of_Revival_2 và Summon trong map.j quy định đổi cửa hàng, tài nguyên và triệu hồi. Mô tả cờ ghi tối đa 3 nhưng điều kiện thực thi kiểm tra 5.

Bản web gộp các quầy trong căn cứ vào một cửa hàng. Phạm vi giao dịch, giao dịch khi chết, hệ số kinh nghiệm áp dụng cho sách, lệnh tự đi đường giữa và cách tái tạo hàng theo thời gian là quyết định triển khai. Sáu loại quái trung lập dùng mô hình sẵn có gần tương ứng và chỉ số theo mã đơn vị gốc. Phép hồi sinh chỉ tác động khi có tướng còn chờ hơn 1 giây. Các tab trang bị trước đây vẫn dùng bảng giá và hiệu ứng riêng.

## Kiểm tra

Chạy `node --test tests/classicShop19.test.mjs` để kiểm tra giao dịch và mô phỏng. Chạy `node qa/classicShop19.mjs` khi có Playwright và Chromium để kiểm tra thao tác chuột, cảm ứng và ảnh ở ba kích thước màn hình.
