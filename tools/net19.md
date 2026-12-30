# Kết nối LAN và tài khoản

## Chơi trên cùng Wi-Fi

1. Mở máy chủ PC trên mạng riêng bằng `node server.mjs` từ thư mục Judgement-V19. Mặc định máy chủ dùng cổng 1999.
2. Trên PC, vào LAN và tạo phòng. Chọn **Mời · QR**, chọn đúng địa chỉ Wi-Fi nếu có nhiều card mạng. Mã chỉ chứa địa chỉ, chế độ và mã phòng.
3. Dùng camera điện thoại quét mã rồi mở trang bằng trình duyệt, chọn phe, nhập mật khẩu phòng nếu cần và nhấn **Vào phòng**.
4. Hai máy chủ PC đang chạy có thể tìm thấy nhau trong mục **Bạn bè** qua multicast DNS IPv4. Phòng chờ hiển thị trên máy chủ đang kết nối. Để chuyển máy chủ, chọn địa chỉ tin cậy, sau đó xem danh sách phòng của máy mới.

Mỗi máy chủ trên IP riêng IPv4 quảng bá dịch vụ `_judgement._tcp.local` qua UDP 5353. Mỗi lời quảng bá tồn tại tối đa 65 giây. Trình duyệt nhận địa chỉ từ máy chủ đã kết nối. Điện thoại có thể sử dụng mã QR hoặc nhập IP để kết nối lần đầu. Nếu mạng chặn multicast, dùng mã QR hay IP. Tắt quảng bá bằng `JUDGEMENT_MDNS=0`, `GAME_MODE=online` hoặc `HOST=127.0.0.1`. Việc tìm máy chủ qua mDNS không xác thực danh tính chủ phòng.

## Tài khoản và bạn bè

Khách chơi được ngay. Đăng nhập và đăng ký chỉ hoạt động trên localhost hoặc qua HTTPS. Hai người sử dụng cùng máy chủ có thể kết bạn bằng tên tài khoản. Khi hai bên đã kết bạn và đang trực tuyến, người trong phòng chờ mở **Bạn bè** rồi nhấn **Mời đấu**. Người nhận mở bảng bạn bè, chọn phòng và chọn phe. Mật khẩu phòng cần gửi riêng. Tài khoản gắn với kết nối hiện tại, phải đăng nhập lại khi mất kết nối. Cơ chế vào lại trận hoạt động riêng.

Máy chủ lưu tên, danh sách bạn bè, yêu cầu chờ và kết quả băm scrypt có salt riêng cho từng mật khẩu. Tệp mặc định nằm tại `~/.judgement-v19/users.json` của tài khoản chạy máy chủ. Biến `JUDGEMENT_ACCOUNTS` cho phép đổi đường dẫn tệp. Dùng thư mục riêng ngoài `public`, giới hạn quyền truy cập và sao lưu có bảo vệ. Mỗi tệp do một tiến trình duy nhất sử dụng. Để lưu qua lần tạo lại container, gắn ổ lưu trữ bền vững với quyền ghi cho tài khoản node.

Nếu chạy reverse proxy HTTPS, chỉ đặt `TRUST_TLS_PROXY=1` sau khi ràng buộc `HOST=127.0.0.1`, xác nhận proxy tin cậy chạy trên cùng máy và ghi đè `X-Forwarded-Proto`, `X-Forwarded-For`. Khi không đủ điều kiện trên, chức năng tài khoản trên kết nối từ xa mặc định tắt. Ưu tiên máy chủ riêng cho nhóm bạn. Phiên bản này chưa hỗ trợ khôi phục mật khẩu, liên kết email hay xác thực đa yếu tố.

## Kiểm tra

`node --test tests/net19.test.mjs` kiểm tra đăng ký, lưu tệp, đăng nhập sau khi khởi động lại, kết bạn, lời mời, điều kiện kết nối, gói tin multicast và URL của mã QR.

`node qa/net19.mjs` chạy hai cửa sổ Chromium với máy chủ WebSocket thử nghiệm và tài khoản chỉ tồn tại trong bộ nhớ. Giao diện mạng được thử riêng trên hai kích cỡ màn hình. Ảnh QR sử dụng địa chỉ LAN minh họa khi không có địa chỉ thật. Xác minh giao tiếp giữa hai thiết bị qua Wi-Fi và quét bằng camera điện thoại cần thiết bị thật.

`node tools/net19-qr.mjs` dựng lại thư viện QRCode JS từ bản MIT kèm trong npm trên Windows. Thư viện và giấy phép được đặt trong thư mục public để dùng ngoại tuyến.
