# Nhạc nền V24

Chạm vào màn hình hoặc nhấn một phím để trình duyệt cho phép phát nhạc. Trong sảnh hoặc trong Menu khi đang chơi, chọn nút nốt nhạc để chỉnh **Nhạc nền** và **Hiệu ứng và tiếng tướng**. Biểu tượng loa tắt hoặc bật cả hai kênh. Lần đầu chạy, nhạc ở 35% và hiệu ứng ở 100%. Trình duyệt lưu lựa chọn cho địa chỉ chơi hiện tại.

## Danh sách nhạc

Sảnh phát lặp War3XMainScreen. Trong trận, bốn bản HumanX1, NightElfX1, OrcX1 và UndeadX1 luân phiên. Phe Ánh sáng bắt đầu bằng HumanX1, phe Bóng tối bắt đầu bằng UndeadX1. Thứ tự này là lựa chọn cho V24. Map gốc gọi danh sách Music của Warcraft III.

| Mốc trận thường | Mốc trận nhanh | Bản nhạc V24 | Nguồn trong JDay199b |
| --- | --- | --- | --- |
| 14:20 | 03:35 | PursuitTheme | DDay_start1 dùng Doom, thiếu tệp gốc |
| 30:00 | 07:30 | IllidansTheme | DDay_start3 dùng War2IntroMusic, thiếu tệp gốc |
| 32:03 | 08:01 | PH1 | DDay_start4 dùng PH1 |

Các mốc chạy theo đồng hồ trận, kể cả khi vào lại trận đã lưu hoặc xem lại. Bài sự kiện phát từ đầu khi vào mốc và chuyển về nhạc trận khi kết thúc hoặc hết khoảng sự kiện. Luyện tập và Sinh tồn dùng nhạc trận thông thường. Khi chuyển sang thẻ trình duyệt khác, nhạc tạm ngừng.

Tám bản MP3 lấy nguyên tệp từ thư mục War3x/Sound/Music/mp3Music trong War3x.zip đi kèm dự án. Tất cả đều có trong bản chơi. Khi cần khôi phục từ kho nguồn, đặt War3x.zip cạnh thư mục Judgement-V24 rồi chạy `python tools/music24.py` trong thư mục dự án.

## Kiểm tra

- `node --test tests/music24.test.mjs` kiểm tra mốc nhạc và các trạng thái phát.
- `node qa/music24.mjs` kiểm tra tín hiệu âm thanh trong Chromium, chuyển bài, lưu cài đặt, các mốc sự kiện và tải từng phần qua HTTP.
