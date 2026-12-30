# Đối chiếu JDay199b với bản chơi độc lập

Các mốc dưới đây được đọc trực tiếp từ tệp người dùng cung cấp. Đây là tài liệu đối chiếu khi thử game. Mỗi mục mô tả bản Warcraft III gốc, trừ phần ghi rõ về bản độc lập.

## Nguồn

- `../JDay199b.w3x` có dung lượng 3.598.329 byte và SHA-256 `88B71DA0CC838449268BCF1BFB930461D6A0A526BAB2ED432B67DC22A8202F15`.
- Tên trong map là **DDay: Judgement 19.9b**, tác giả Dh-Neo. Nhóm DDay được ghi nhận gồm Dh-Neo, Dh-Marshall, Jncool, Freddd, Viper, S43nti và Markone. Xem thêm `source/war3map.wts`, mục 3889, 3891 và 3893.
- `tools/extract.py` dùng StormLib để đọc map. `source/war3map.j` là script gốc 811.667 byte. Số dòng dưới đây tính từ 1 theo `source/map.j`, bản đã chuẩn hóa xuống dòng.
- `war3map.w3i` lưu cấu hình, `.w3e` lưu địa hình, `.wpm` lưu vùng di chuyển, `.doo` lưu vật thể trang trí. Các tệp `.w3u`, `.w3a` và `.w3t` chứa thay đổi về đơn vị, kỹ năng và vật phẩm. Một số thuộc tính vẫn kế thừa dữ liệu chuẩn của Warcraft III. Số bản ghi đơn vị không tương đương số tướng có thể chọn.

## Hai phe và điều kiện thắng

| Phe | Ô tướng JASS | Ô máy điều khiển quân | Ô tướng bản độc lập | Nhà chính và tọa độ (x, y) |
|---|---|---|---|---|
| Ánh sáng, bên trái | 0–4 | 5 | 0–4 | Castle `hcas` (−4288, −1920) |
| Bóng tối, bên phải | 6–10 | 11 | 5–9 | Citadel `unp2` (4736, −2112) |

Các ô được đánh số từ 0. Script gán phe tại dòng 11677–11759 và quyền điều khiển tại 14705–14762. Hai ô máy phụ trách quân của phe. Khi một ô tướng được đặt thành máy, `Trig_ComputerPlayer` chia sẻ quyền điều khiển với đồng đội. Bản độc lập bổ sung AI riêng cho từng tướng Bot.

Hai nhà chính được đặt tại dòng 12356 và 12434. Khi Citadel bị phá, Ánh sáng thắng. Khi Castle bị phá, Bóng tối thắng. Script khóa điều kiện thắng còn lại rồi chờ tổng cộng 15 giây trước khi hiện kết quả (dòng 8031–8060, 13904–13907).

## Địa hình và điểm ra lính

Lưới địa hình có 129 × 97 đỉnh, tạo thành 128 × 96 ô, mỗi ô rộng 128 đơn vị. Gốc lưới ở (−8192, −6144). Lưới di chuyển có 512 × 384 ô. Trên cảnh 3D, trục X nhận x, trục Z nhận −y, trục Y biểu diễn độ cao. Phạm vi trận đấu có thể hẹp hơn toàn bộ lưới vì map còn có khu chọn tướng phía bắc.

| Đường | Tâm vùng Ánh sáng | Tâm vùng Bóng tối |
|---|---|---|
| Trên | (−3648, −448) | (3952, −624) |
| Giữa | (−3376, −1952) | (3664, −2112) |
| Dưới | (−3584, −3456) | (3888, −3664) |

Tâm vùng được tính từ các hình chữ nhật ở dòng 12009–12020. Đây là điểm tạo lính. Đường đi thực tế còn phụ thuộc địa hình và vật cản.

## Nhịp trận gốc

| Thời gian trận | Sự kiện |
|---|---|
| 15, 70, 120, 350, 500, 700, 900, 1100, 1300 giây | Chín đợt quân đặc biệt của mỗi phe. Mỗi đường lần lượt nhận 2, 2, 2, 1, 1, 2, 1, 1, 2 đơn vị. |
| 01:00, sau đó mỗi 20 giây | Đợt lính thường. Biến `udg_startCreeps` bật ở giây 55. Bộ đếm 20 giây lần đầu thỏa điều kiện ở giây 60. Phá doanh trại hoặc hầm mộ đường bên sẽ dừng lính thường tương ứng. |
| 25:00 và 30:00 | Báo hai đợt Judgement Day, sau mỗi thông báo 15 giây quân trung lập xuất hiện ở sáu vùng. |
| 35:50 | Bắt đầu sự kiện Judge. Sau khoảng 27 giây, đơn vị `N010` xuất hiện ở (272, −1984), thời gian tồn tại tối đa 360 giây. |
| 39:15 | Thưởng hạ tướng tăng từ 500 vàng và 5 gỗ lên 1.000 vàng và 10 gỗ. Bốn công trình sinh lính đường bên mất trạng thái bất tử. |

Đối chiếu các dòng 1548–1550, 7407–7557, 7736–7772, 7841–7851, 7913–7945, 12812, 13701–13843 và 13908–13915. `war3mapMisc.txt` đặt cấp tướng tối đa 100, tốc độ di chuyển tối đa 470 và thời gian hồi sinh tối đa 120 giây.

## Phạm vi chuyển đổi

Bản độc lập dùng mô phỏng JavaScript. Số liệu, đường đi, thời điểm, hành vi sử dụng kỹ năng, công thức ghép đồ, giới hạn cấp và các sự kiện đặc biệt cần được kiểm tra riêng khi so với Warcraft III. Chế độ Đấu nhanh, AI tướng, cơ chế phòng và kết nối lại là các tính năng của bản độc lập. Bảy lệnh gốc `-rg`, `-rs`, `-nr`, `-nf`, `-tr`, `-ob` và `-na` được mô tả tại mục 4391 của `war3map.wts`. Tài liệu này không xác nhận bản độc lập hỗ trợ các lệnh đó.

Map và các gói hình ảnh, mô hình, hiệu ứng do người dùng cung cấp. Chưa xác minh quyền phân phối lại map hoặc tài nguyên Warcraft III dưới dạng trò chơi độc lập. Trước khi phát hành hay đưa lên máy chủ công cộng, cần kiểm tra quyền sử dụng từng nguồn và thay thế những tài nguyên chưa có quyền phù hợp.
