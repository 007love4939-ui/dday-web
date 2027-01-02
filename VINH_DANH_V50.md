# Vinh danh trong DDay Judgement V50

Chạy `CHOI_V50.cmd` để chơi một mình hoặc `CHOI_LAN_V50.cmd` để mở phòng cho các máy cùng mạng. Cả hai tệp ở ngay ngoài thư mục Judgement-V50. Dùng biểu tượng **cúp** tại sảnh để mở Vinh danh. Biểu tượng hình người dẫn đến hồ sơ cũ, lưu riêng trên trình duyệt.

## Dùng chung một tài khoản

1. Mở **Vinh danh** và chọn **Tài khoản**. Xem tên máy chủ ở cuối cửa sổ.
2. Tạo tài khoản mới trên máy chủ đang giữ tiến độ khách nếu muốn giữ các trận vừa chơi. Khi chuyển máy, đăng nhập lại đúng tài khoản và máy chủ đó. Tài khoản đã tồn tại có hồ sơ riêng.
3. Trước khi đổi máy hoặc xóa dữ liệu trình duyệt, kiểm tra xem còn trận nào đang chờ đồng bộ. Mở lại cúp khi có mạng. Giữ dữ liệu trình duyệt của khách cho đến khi đăng ký xong. Kết nối từ đầu trận để lấy vé. Vé cần được gửi xác minh trong vòng 7 ngày.

Máy chủ V50 mặc định lưu điểm của những người vào cùng máy chủ. Muốn nhiều máy chủ LAN, bản Solo và bản web cùng góp điểm vào một bảng chung, đặt `JUDGEMENT_RANK_URL` trên từng máy chạy trò chơi, trỏ về cùng địa chỉ HTTPS của dịch vụ V50. Cũng có thể chọn máy chủ trong trang tài khoản Vinh danh. Cấu hình trước khi chơi. Các cơ sở dữ liệu độc lập không tự hợp nhất.

## Trận nào được ghi nhận

| Cách chơi | Điểm mùa | Thông thạo tướng và thống kê |
|---|---|---|
| Solo, LAN, Online, kể cả khi đối đầu Bot | Có | Tính cho tướng người chơi điều khiển |
| Bot đấu Bot | Theo phe đã chọn trước trận | Ghi số trận, thắng và chuỗi thắng. Không nhận XP hay chỉ số chiến đấu của Bot |
| Luyện tập, thử kỹ năng, tùy chỉnh, xem Bot Cổ điển, phát lại | Không | Không cộng XP, huy chương hay thành tích |

Trong Bot đấu Bot, kiểm tra nút **Ánh Sáng** hoặc **Bóng Tối** trước khi bắt đầu. Nếu giữ mặc định, dự đoán là Ánh Sáng. Người vào xem sau khi trận đã bắt đầu không được tính. Khi tự điều khiển tướng, thắng nhận 100 XP, thua nhận 50 XP.

Mỗi trận thắng thường cộng 20 điểm, thua trừ 20, thấp nhất là 0. Khi có hồ sơ hai bên trên cùng máy chủ, chênh lệch điểm điều chỉnh mức cộng hoặc trừ trong khoảng 15–30. Điểm được ghi ngay từ trận đầu. Cần 10 trận để có thứ hạng. Mỗi cỡ đội và mỗi tướng có điều kiện 10 trận riêng.

## Tính năng theo phiên bản

- **V47** có hồ sơ máy chủ, 40 thành tích và các mốc huy chương. Mở Thành tích để xem số liệu, mốc tiếp theo và điều kiện nhận thưởng.
- **V48** có 8 bậc từ Đồng đến Huyền thoại, Top 100 chung, 1v1, 2v2, 3v3, 5v5, hạ gục, huy chương và bạn bè. Ba người dẫn đầu đứng trên bục. Vị trí cá nhân hiển thị cả khi ngoài Top 100.
- **V49** có thông thạo và bảng riêng cho 78 tướng. Các mốc XP lần lượt là 0, 500, 1.500, 3.000, 6.000, 10.000. Danh hiệu và viền chân dung dùng để trang trí.
- **V50** có khung hạng, phần thưởng Top 1, 2, 3, 10 và 100, lịch sử mùa và hiệu ứng xuất trận, hạ gục, hồi sinh. Mỗi mùa kéo dài 60 ngày. Xem hạn chốt mùa ở đầu trang Vinh danh. Khi sang mùa mới, người chơi giữ một nửa điểm, làm tròn xuống. Thông thạo và vật phẩm đã mở khóa được giữ lại.

Máy chủ phòng chỉ tra danh hiệu và viền người chơi từ chính kho xếp hạng của nó. Khi tách máy chủ phòng và nơi lưu điểm, trình duyệt gửi bản ghi trận cho máy chủ xếp hạng để xác minh và tính điểm. Máy chủ phòng khác không nhận khóa đăng nhập xếp hạng.

## Tự chạy máy chủ

Dùng Node.js 24. Trong thư mục Judgement-V50, chạy `npm start`. Nếu chưa có thư viện, chạy `npm install` trước. Kiểm tra `/health` và `/rank50/config`. Đọc thêm [cấu hình máy chủ](DEPLOY.md).

| Cấu hình | Giá trị |
|---|---|
| JUDGEMENT_ACCOUNTS | Đường dẫn tệp tài khoản, mặc định trong thư mục cá nhân ở .judgement-v19/users.json |
| JUDGEMENT_RANK_FILE | Đường dẫn SQLite, mặc định trong thư mục cá nhân ở .judgement-v19/rank50.sqlite |
| JUDGEMENT_RANK_URL | Để trống tại máy chủ xếp hạng chính. Đặt địa chỉ HTTPS của máy chủ chính ở các máy chủ phụ |
| ALLOWED_ORIGINS | Thêm nguồn web cần đăng nhập qua WebSocket nếu chạy giao diện trên tên miền khác |

Docker dùng ổ lưu trữ tại `/game/data`. Chỉ chạy một tiến trình ghi. Đặt cả hai tệp ngoài public, dùng đĩa bền vững và sao lưu cùng nhau khi dừng máy chủ. Khi sao lưu trong lúc chạy, dùng cơ chế sao lưu SQLite có hỗ trợ WAL. Tránh lưu tài khoản hay cơ sở dữ liệu vào Git. Chỉ cho phép đăng nhập bằng HTTPS hoặc trên máy cục bộ. Trên mạng LAN qua HTTP, dùng chế độ khách.

Máy chủ kiểm tra đội hình, lệnh và thời lượng, mô phỏng lại trận và chống ghi trùng bằng vé trận. Bản ghi tối đa 3 giờ, 100.000 thao tác và 8 MiB. Hệ thống không thể chứng minh người thật đã điều khiển mọi lệnh trong một trận chơi trên máy riêng. Trận chưa gửi được kết quả hợp lệ sẽ chưa có điểm.

## Kiểm tra lại

- Chạy `npm test` để kiểm tra luật, API, mô phỏng và giao thức phòng.
- Chạy `node qa/real50.mjs` và `node qa/fame50.mjs --shots` để kiểm tra giao diện. Bảng đông người dùng dữ liệu minh họa tách riêng.
- Chạy `node qa/round50.mjs` để kiểm tra các cờ thử, kết quả Solo, đăng ký và quyền xem huy hiệu giữa ba trình duyệt.
- Chạy `node qa/central50.mjs` để kiểm tra trình duyệt dùng máy chủ LAN và máy chủ điểm ở hai cổng riêng. Các bài kiểm tra tự tạo máy chủ tạm và cần Chromium cùng Playwright.
