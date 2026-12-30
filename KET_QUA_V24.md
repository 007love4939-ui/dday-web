# Kết quả kiểm tra DDay Judgement V20–V24

Mở **CHOI_V24.cmd** để chơi bản tích hợp. Dùng **CHOI_LAN_V24.cmd** trên máy chủ để mời các máy cùng mạng. Hướng dẫn và điểm mới từng phiên bản nằm trong [BAT_DAU.md](BAT_DAU.md).

## Kiểm thử theo phiên bản

| Bản | Đạt / tổng |
| --- | ---: |
| V20 | 186/186 |
| V21 | 191/191 |
| V22 | 202/202 |
| V23 | 210/210 |
| V24 | 219/219 |

Tổng cộng 1008 lượt kiểm thử. Các bộ kiểm thử có phần trùng nhau do kế thừa qua từng bản. V24 có ba bài bổ sung về chia người phòng thủ, dừng công khi nhà gặp nguy hiểm và chọn trụ trước nhà chính.

## Đo nhịp trận Cổ điển ở V24

Bot Huyền thoại ở mọi vị trí, bật sương mù. Mỗi dòng là một trận độc lập. Thời lượng tính theo đồng hồ trong game, bỏ phần lẻ giây. Tỉ số ghi số mạng của Ánh Sáng rồi đến Bóng Tối. Phá nhà chính quyết định thắng thua.

| Đội hình | Mã khởi tạo | Phút và giây | Mạng | Phe thắng |
| --- | ---: | ---: | ---: | --- |
| [1v1](qa/results/pace24-1v1-189.json) | 189 | 50:08 | 8–0 | Ánh Sáng |
| [2v2](qa/results/pace24-2v2-205.json) | 205 | 80:49 | 19–15 | Bóng Tối |
| [3v3](qa/results/pace24-3v3-103.json) | 103 | 44:20 | 35–4 | Ánh Sáng |
| [5v5](qa/results/pace24-5v5-124.json) | 124 | 46:33 | 17–47 | Bóng Tối |

Mốc thử nghiệm ban đầu là 25–45 phút cho 1v1, 30–55 cho 2v2, 35–65 cho 3v3 và 40–75 cho 5v5. Một trận mỗi cỡ đội chưa đủ để kết luận về cân bằng. V24 điều chỉnh cách bot 2v2 phân công giữ nhà và công trụ sau khi các đường mở. Trước thay đổi này, trận 2v2 mã 205 còn tiếp diễn ở phút 135 với tỉ số 46–13. Bot vẫn phải vượt qua sát thương trụ và nhà chính.

Để chạy lại trong thư mục Judgement-V24, dùng `runtime\node.exe qa/pace24.mjs 2 205 8100` trong Command Prompt. Ba tham số lần lượt là số người mỗi đội, mã khởi tạo và giới hạn giây mô phỏng. Kết quả ghi vào qa/results. Với bản mã nguồn có thể dùng lệnh node của hệ thống.

## Phạm vi kiểm tra

- Chromium trên máy tính và khung nhìn ngang 844 × 390 đã chạy ván Solo, hồ sơ, lưu trận và tua bản xem lại. Kiểm tra riêng cảm ứng đã thử sáu kích thước. [Ảnh trận](qa/results/play24-battle.png) · [Xem lại](qa/results/phone24-replay.png) · [Lịch sử](qa/results/history24.png).
- Hai trình duyệt đã vào trận 3v3, xem điểm và kết nối lại trong phòng LAN và Online trên cùng máy chủ thử nghiệm. [Nhật ký phòng](qa/results/room-browser.json).
- Hồ sơ, điểm hạng và lịch sử nằm trong bộ nhớ trình duyệt theo địa chỉ máy chủ. Lưu tối đa 50 kết quả và 5 bản ghi Solo. Đổi máy, cổng hay trình duyệt có thể làm danh sách trống.
- Chưa đo trên điện thoại thật, nhiều thiết bị trong cùng mạng hoặc máy chủ Internet công cộng. Việc khởi tạo 78 tướng và thử dùng kỹ năng chưa xác nhận mọi hiệu ứng và trị số trùng với Warcraft III.
