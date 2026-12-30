# Kết quả chơi thử Cổ điển 19.9b trên V19

Mở **CHOI_V19.cmd** ở thư mục cha và chọn **Solo → Cổ điển → Bắt đầu**. Dùng trận mới để nhận đầy đủ bố trí trụ và luật khởi đầu.

## Bot đấu bot

Mỗi đội hình có một trận với bot độ khó cao nhất. Số bên trái dành cho Ánh Sáng, bên phải cho Bóng Tối. Đồng hồ tính theo thời gian trong game, làm tròn đến giây. Cột trụ còn lại không tính doanh trại. Mỗi trận dừng khi có nhà chính bị phá hoặc mô phỏng chạm 135 phút. Đây là giới hạn của bài thử. Trận thật không tự dừng ở mốc đó.

| Trận | Seed | Mạng sau 10 phút | Phút và giây | Mạng cuối | Phe thắng | Trụ còn |
|---|---:|---:|---:|---:|---|---:|
| [1v1](qa/results/classic19-1v1-189.json) | 189 | 0–0 | 105:47 | 0–0 | Ánh Sáng | 14–6 |
| [2v2](qa/results/classic19-2v2-205.json) | 205 | 1–0 | 131:12 | 18–9 | Bóng Tối | 8–11 |
| [3v3](qa/results/classic19-3v3-103.json) | 103 | 2–1 | 100:53 | 33–36 | Ánh Sáng | 9–9 |

- **1v1** gồm Califax gặp Cairne Bloodhoof. [Nhật ký mỗi 5 phút](qa/results/classic19-solo-f.log)
- **2v2** gồm Cyrax, Medic gặp Shaka-Zahn, Raptor. [Nhật ký mỗi 5 phút](qa/results/classic19-duo-f.log)
- **3v3** gồm Kabal, Lulu, Hulk gặp Takada, Archimonde, Mal'Ganis. [Nhật ký mỗi 5 phút](qa/results/classic19-match-f.log)

Mẫu thử nhỏ và thời lượng chênh lệch theo đội hình. Chỉ tính kết quả khi phá nhà chính. Số mạng không quyết định thắng thua. Các lượt mô phỏng này kiểm tra kinh tế, giao tranh và đẩy đường. Cơ chế thợ sửa và quyền cấm sửa được kiểm tra riêng sau đó.

## Kiểm tra trên trình duyệt và máy chủ

- [Bộ kiểm thử tự động](qa/results/classic19-check-h.log) đạt 165/165 khi chạy lần lượt. Một lượt chạy song song với mô phỏng và trình duyệt bị quá thời gian chờ kết nối 3v3. Chạy lại không tăng thời gian chờ đã đạt.
- [Trận Solo trên Chromium](qa/results/classic19-play-g.log) đã thử mua sách, chuyển 50 vàng, lưu và chơi tiếp ở 1366×768 và 844×390. Muradin giữ 400 vàng, 27 sức mạnh và 775 máu tối đa.
- [Thử cửa hàng](qa/results/classic19-shop-g.log) đã kiểm tra sách, trao đổi, thuê quân, dừng sửa, cấm sửa và cuộn dịch chuyển ở ba độ rộng 1280, 844 và 360. [Thử bảng kỹ năng](qa/results/classic19-skills-g.log) đã kiểm tra 78 tướng.
- Hai máy khách WebSocket trên cùng máy kiểm tra mua sách, chuyển tài nguyên, thuê thợ và quyền cấm sửa. Chưa thử trên điện thoại thật hoặc hai máy riêng qua Wi-Fi.

![Giao diện điều khiển khi chơi](qa/results/classic19-phone-field.png)

![Mua sách tăng sức mạnh](qa/results/classic19-phone-shop.png)

![Thuê thợ và chọn luật cấm sửa](qa/results/cs-844-repair.png)

## Những khác biệt còn lại

V19 giữ joystick, tự đánh, nút về nhà miễn phí, tìm đường và cửa hàng chung. Một số trang bị và kỹ năng vẫn dùng giá trị dự phòng. Thợ tự chọn công trình và chỉ làm nhiệm vụ sửa chữa. Mẫu hiển thị của trụ và một số quân được dùng chung. Thử dùng thành công 272 kỹ năng chủ động không xác nhận mọi hiệu ứng trùng với Warcraft III. Chưa có trận người chơi thật cùng đội hình và điều kiện để kết luận nhịp trận đã khớp video.

## Chạy lại

Tại thư mục Judgement-V19, dùng Node.js và các phụ thuộc có sẵn. Các bài trình duyệt dùng Playwright và Chromium.

```powershell
node --test --test-concurrency=1 tests/*.test.mjs
node qa/classic19-play.mjs
node qa/classicShop19.mjs
node qa/skillHud19.mjs
node qa/classic19-match.mjs 1 189 8100
node qa/classic19-match.mjs 2 205 8100
node qa/classic19-match.mjs 3 103 8100
```
