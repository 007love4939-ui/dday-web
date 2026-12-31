# V32 · Thoại đồng đội trong phòng Online

## Sử dụng

1. Vào cùng phòng và chọn cùng phe. Mỗi người chủ động bật loa hoặc mic. Bật loa để nghe mà không cần quyền mic. Lần đầu bật mic sẽ bật cả loa nếu chưa tham gia kênh.
2. Chạm mic một lần để nói liên tục. Khi mic tắt, giữ nút trên 0,33 giây rồi thả để ngừng nói. Trên PC giữ V để nói. Lần đầu nên chạm mic và cấp quyền trước.
3. Mở biểu tượng thanh trượt cạnh loa để đổi phím, tăng giảm âm lượng người nói, chặn từng đồng đội hoặc rời kênh. Âm lượng thoại độc lập với âm thanh game. Loa tắt vẫn có thể phát mic. Nhạc giảm xuống 32% mức đã đặt khi nghe đồng đội nói.
4. Nút mic sáng xanh khi bật. Khi có tiếng nói, viền phát sáng và chân dung người nói xuất hiện cạnh nút thoại trong trận. Các nút dùng từ phòng chờ, cấm/chọn tướng tới trận đấu. Mỗi đội có tối đa 5 người. Khán giả, Bot, LAN và chơi đơn không tham gia.
5. Khi ẩn trang, mic dừng. Khi mất kết nối, rời phòng, đổi chỗ, đổi đội hoặc kết thúc trận, kênh đóng. Cần chủ động bật lại sau khi kết nối lại. Phím tắt và âm lượng được lưu trên máy. Quyền mic do trình duyệt quản lý.

Dùng HTTPS hoặc localhost. Nếu bị từ chối quyền, cho phép mic trong cài đặt trang web rồi bật lại. Nếu không nghe, kiểm tra cả hai đã bật thoại, cùng phe, âm lượng thoại và trạng thái kết nối trong bảng Thoại đội. Nên dùng tai nghe.

## Kết nối

Máy chủ chỉ chuyển tín hiệu thiết lập WebRTC giữa các vị trí đã vào kênh cùng phe trong chính phòng đó. Trò chơi không ghi âm, không đưa âm thanh vào replay. Kết nối trực tiếp có thể tiết lộ IP cho đồng đội. Mỗi máy kết nối tối đa bốn đồng đội. Phòng vẫn chơi được nếu đường thoại thất bại.

Mặc định dùng stun:stun.l.google.com:19302 để tìm đường kết nối. Có thể đổi bằng biến VOICE_STUN_URL hoặc để biến rỗng để tắt STUN. Chỉ thiết lập kết nối khi người chơi tham gia thoại.

### TURN dự phòng trên Render

Một số mạng 4G, 5G, NAT hoặc tường lửa cần máy chủ TURN. Nếu dùng coturn hỗ trợ xác thực TURN REST, đặt hai biến môi trường trên dịch vụ game rồi triển khai lại.

- VOICE_TURN_URLS chứa danh sách URI, ví dụ `turn:relay.example.com:3478?transport=udp,turns:relay.example.com:443?transport=tcp`.
- VOICE_TURN_SECRET chứa khóa chung của coturn. Chỉ lưu dưới dạng bí mật trên máy chủ. Không đưa vào public, nhật ký hoặc Git.

Máy chủ cấp thông tin đăng nhập tạm thời hai giờ khi tham gia kênh. Cấu hình giới hạn lưu lượng và số phiên tại TURN vì người dùng Online có thể tự tạo phòng. Khi chưa có hai biến trên, trò chơi chỉ dùng kết nối trực tiếp.

## Kiểm tra

- Chạy `node --test --test-concurrency=2 tests/*.test.mjs` để kiểm tra trò chơi, cách ly hai phe, đổi vị trí, mất kết nối và cấp thông tin TURN tạm thời.
- Chạy `node qa/voice32.mjs` với Chrome, Playwright và pngjs. Bài thử sử dụng mic giả lập, không thu tiếng thật. Bài thử đo gói và năng lượng âm thanh sau khi giải mã ở phía nhận. Kết quả nằm trong qa/results.
- Kiểm tra thêm trên điện thoại thật với hai mạng khác nhau trước khi đánh giá độ trễ, chống vọng và độ ổn định trên mạng di động.
