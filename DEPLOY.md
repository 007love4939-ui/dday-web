# Máy chủ V50

Dùng Node.js 24 và một tiến trình ghi vào ổ đĩa bền vững. Đọc [cấu hình xếp hạng V50](VINH_DANH_V50.md) trước khi phát hành. Cần sao lưu cả tài khoản lẫn cơ sở dữ liệu xếp hạng.

# Tự chạy máy chủ DDay Judgement

Máy chủ dùng Node.js 24 và thư viện `ws`. Cần `rank50.mjs`, `rankProof50.mjs`, `voice32.mjs`, `server.mjs`, `net19.mjs`, `net19lan.mjs`, `package.json`, thư mục `public` và thư viện đã cài. Máy chủ quản lý phòng, quyền điều khiển, Bot và diễn biến trận. Mỗi phiên có một kết nối điều khiển. Trạng thái trận được cập nhật 20 bước và gửi khoảng 10 lần mỗi giây. Phòng và trận lưu trong bộ nhớ, khởi động lại máy chủ sẽ kết thúc phiên.

## Chơi cùng mạng LAN

Trên Windows, chạy [CHOI_LAN_V50.cmd](../CHOI_LAN_V50.cmd) trên từng PC cùng mạng và giữ cửa sổ mở. Trình khởi chạy mở thẳng thẻ LAN, ưu tiên cổng 2024, tiếp theo là 2034 hoặc cổng trống. Chủ phòng bấm **Tạo phòng**. Khách chọn **Tham gia** theo tên chủ phòng. Phòng thường tự xếp phe còn chỗ. Với phòng có khóa, nhập mật khẩu khi được hỏi. Khách bấm **Sẵn sàng** sau khi chọn tướng, chủ phòng bấm **Bắt đầu**.

Bản chạy trên PC dùng mDNS (UDP 5353) để thông báo các phòng LAN trên mạng nội bộ. Thông báo công bố mã phòng, tên chủ phòng, luật, quy mô, số người, sức chứa và trạng thái khóa hoặc đang đấu. Không kèm mật khẩu hoặc mã phiên. Chỉ dùng trên mạng tin cậy. Danh sách thường cập nhật sau vài giây. Khi nhiều máy có cùng tên, nên đổi tên người chơi trước khi tạo phòng.

Trên điện thoại, máy chưa cài game hoặc mạng chặn mDNS, mở **Mời · QR** trong phòng chờ rồi quét mã hoặc mở liên kết và bấm **Tham gia**. Nếu máy chủ có nhiều card mạng, chọn đúng địa chỉ Wi-Fi trong bảng mời. Trình duyệt truy cập trực tiếp máy chủ chỉ liệt kê các phòng tại máy đó. Vẫn có thể nhập IP và cổng trong **Kết nối nâng cao**.

Để chạy thủ công từ thư mục Judgement-V19, dùng `node server.mjs` khi đã có `node_modules/ws`. Nếu cài mới, dùng `npm install --omit=dev --ignore-scripts` trước. Mở [trò chơi trên máy chủ](http://127.0.0.1:1999/). Trên thiết bị cùng mạng, mở địa chỉ LAN mà cửa sổ máy chủ in ra, ví dụ `http://192.168.1.20:1999/`. Các máy cùng kết nối tới một máy chủ để thấy danh sách phòng của nhau.

Nếu máy khác không vào được, kiểm tra Wi-Fi có bật chế độ cô lập thiết bị hay không. Khi cần, chỉ mở cổng TCP hiện trên cửa sổ máy chủ cho mạng riêng trong Windows Firewall. Không chuyển tiếp cổng LAN trực tiếp ra Internet. Bản mặc định dùng `HOST=0.0.0.0`, `PORT=1999`, `GAME_MODE=both` để thử cả phòng LAN và Online trên cùng máy chủ. Chỉ thử trên một máy bằng PowerShell có thể dùng lệnh sau.

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '2999'
node server.mjs
```

## Chơi trong phòng

- Chủ phòng có thể chỉnh độ khó từng Bot từ 0 tới 4. Chạm chân dung Bot để chọn tướng hoặc chọn Xóa Bot để nhường chỗ. Khóa ô trống bằng biểu tượng ổ khóa, mở lại bằng dấu cộng. Để bắt đầu, số ô mở phải bằng nhau ở hai phe và mỗi bên có 1, 2, 3 hoặc 5 vị trí. Tùy chọn tự thêm Bot chỉ áp dụng cho ô đang mở.
- Chạm Vào ô để chuyển chỗ hoặc ⇄ để đề nghị đổi với người khác. Người được mời có 20 giây để đồng ý. Khi chuyển phe, mỗi người dùng tướng hợp lệ của phe mới. Chủ phòng có thể đổi với Bot ngay. Người đã đổi chỗ cần bấm Sẵn sàng lại.
- Với Cấm chọn, người có vị trí đầu tiên còn kết nối ở mỗi phe được cấm một tướng đối phương. Chủ phòng chọn thay nếu phe kia toàn Bot. Cấm trúng tướng đã chọn sẽ tự đổi tướng đó. Với Bốc thăm, máy chủ chọn tướng ngẫu nhiên lúc bắt đầu. Trong mỗi trận, mỗi tướng chỉ xuất hiện một lần.
- Kênh Chung gửi tới cả phòng. Kênh Đội chỉ gửi tới đồng minh. Dùng Enter hoặc nút chat trong trận. Chạm nút tâm ngắm cạnh độ trễ rồi chạm bản đồ nhỏ để đánh dấu cho đội. Trên PC có thể giữ Alt và nhấp bản đồ nhỏ. Nhấp thông báo Tới đây để xem vị trí.
- Bot đấu Bot có tối đa 16 khán giả. Khán giả vào được khi trận đang chạy bằng mã phòng và mật khẩu nếu có, xem trận và chat chung, không điều khiển nhân vật. Trận có người chơi trực tiếp chỉ nhận người mới trước lúc bắt đầu.
- Dùng Mời · QR để chia sẻ mã và địa chỉ. Bạn bè hỗ trợ tạo tài khoản tùy chọn riêng theo máy chủ, kết bạn và gửi lời mời. Máy dùng mạng khách có thể bị Wi-Fi chặn kết nối ngang hàng hoặc mDNS. Khi không tìm thấy tự động, nhập IP trực tiếp. Tắt mDNS bằng `JUDGEMENT_MDNS=0` hoặc `GAME_MODE=online`.

## Internet trên máy chủ riêng

1. Dùng tên miền trỏ về máy chủ. Kiểm tra quyền phát hành nội dung trong `public` trước khi chia sẻ ra ngoài.
2. Đặt `GAME_MODE=online`. Nếu dùng Node.js trực tiếp trên VPS Linux, chạy `HOST=127.0.0.1 PORT=1999 GAME_MODE=online node server.mjs` sau khi cài phụ thuộc. Với Docker, chạy hai lệnh dưới đây từ thư mục Judgement. Không chạy đồng thời hai cách trên cùng một cổng.
3. Cài Caddy trên máy chủ, thay `game.example.com` trong [cấu hình mẫu](./Caddyfile.example) bằng tên miền thực. Dùng cấu hình này trong Caddy. Chỉ mở cổng công cộng HTTP 80 và HTTPS 443 cho web. Caddy tự chuyển tiếp WebSocket. Dùng proxy khác cần giữ tiêu đề Host, Upgrade và Connection trên đường dẫn `/ws`.
4. Kiểm tra `https://game.example.com/health` trả về `ok: true`. Mở trang HTTPS từ hai mạng khác nhau, tạo phòng Online và tham gia bằng cùng mã. Kết nối trò chơi sử dụng `wss://game.example.com/ws`.

```sh
docker build -t judgement:0.50 .
docker run -d --name judgement --restart unless-stopped -p 127.0.0.1:1999:1999 -v judgement-data:/game/data judgement:0.50
```

Khi chạy trang trò chơi từ một tên miền khác, đặt `ALLOWED_ORIGINS` thành danh sách nguồn chính xác, ngăn cách bằng dấu phẩy, ví dụ `https://play.example.com,https://games.example.com`. Tránh cho phép nguồn công cộng không kiểm soát. Có thể đặt `GAME_MODE=lan` để giới hạn loại phòng LAN. Chế độ này không thay thế cấu hình tường lửa.

### Tài khoản và TLS

Đăng ký và đăng nhập yêu cầu kết nối an toàn hoặc localhost. Với Caddy đặt trên cùng máy, chỉ bật `TRUST_TLS_PROXY=1` khi Node lắng nghe trên địa chỉ loopback và proxy đáng tin cậy ghi đè cả X-Forwarded-Proto và X-Forwarded-For. Không cho máy khách kết nối trực tiếp tới cổng phía sau proxy. Khi proxy trong container không truy cập qua loopback, chỉ dùng chế độ khách. Máy chủ LAN thông thường vẫn chơi được ở chế độ khách.

Mặc định hồ sơ nằm ở `~/.judgement-v19/users.json`. Đặt biến `JUDGEMENT_ACCOUNTS` để chọn tệp riêng ngoài thư mục public. Trong container, cấp cho người dùng node quyền ghi vào thư mục dữ liệu riêng và gắn ổ lưu trữ bền vững. Ví dụ đặt `JUDGEMENT_ACCOUNTS=/game/data/users.json` và `JUDGEMENT_RANK_FILE=/game/data/rank50.sqlite` rồi gắn ổ ghi được vào `/game/data`. Chỉ một tiến trình được ghi vào cùng tệp. Không chia sẻ tệp này với người khác.

## Kiểm tra trước khi cho bạn bè vào

- Chạy `node --test tests/network.test.mjs tests/network19.test.mjs` trong thư mục dự án để kiểm tra qua cổng ngẫu nhiên trên máy.
- Tạo phòng có mật khẩu, thử vào sai mật khẩu, đổi phe, thêm Bot và thử tham gia lại sau khi mất mạng. Tên chủ phòng hiển thị trong danh sách LAN. Mã phòng nằm trong phòng chờ. Mật khẩu giới hạn quyền vào phòng.
- Khi mất mạng, máy chủ giữ quyền trở lại tối đa 90 giây. Bot điều khiển tướng trong khoảng này rồi tiếp tục nếu hết hạn. Chọn rời phòng sẽ nhường chỗ ngay và hủy phiên. Khi chủ phòng mất kết nối, quyền chủ phòng chuyển cho người còn kết nối.
- Dùng một tiến trình duy nhất cho mỗi máy chủ. Chưa có lưu trận liên máy chủ hoặc dịch vụ ghép trận tập trung. Trước khi mở cho số đông, đo băng thông, CPU và giới hạn kết nối từ proxy. Không đưa tệp nguồn dự án, hồ sơ, khóa riêng hay gói tài nguyên gốc vào thư mục `public`.
