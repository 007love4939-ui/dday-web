# DDay Judgement V31 · Cách bot giao tranh

Để xem trong game, vào **Solo → Bot đấu Bot**, chọn **Huyền thoại** và bấm **Xem trận**. Đổi tướng ở ô **Theo dõi tướng**. Chọn một tướng bắn xa để dễ thấy nhịp bắn, lùi và quay lại. Khi muốn thử đối đầu có sương mù, chọn **Cổ điển** và bật sương mù.

## Hành vi

- Tướng đánh xa bước lùi khi bị áp sát. Bot có thể đi ngang khi đã đủ khoảng cách và tiến lên nếu đối thủ sơ hở. Mỗi lần hồi đòn chỉ có một lần chọn điểm di chuyển ngắn. Bot ưu tiên rút khẩn cấp, lệnh của đội và tránh trụ.
- Tướng đỡ đòn ưu tiên che cho đồng đội yếu máu. Sát thủ và đấu sĩ có thể đổi góc trong tầm đánh. Bot tính nguy hiểm dựa trên máu, giáp, lá chắn, đồng đội và các đối thủ trong tầm nhìn.
- Mức Dễ giữ cách đánh đơn giản. Mức Thường chỉ lùi theo nhịp khi yếu máu và bị đe dọa. Từ Khó, bot đánh xa chủ động giãn cách. Từ Chuyên gia, bot có thể phản công sau khi thấy đối thủ tung chiêu và dụ địch về phía quân mình. Ở Huyền thoại, hai bot có thể phối hợp đánh lại nếu địch thực sự đuổi theo.
- Khi chơi Cổ điển, bot giữ đòn đang vung nếu chưa gặp nguy hiểm hay nhận lệnh mới. Các chế độ nhanh ưu tiên giữ vị trí nếu có thể hạ lính gần đó trong một hoặc hai đòn. Chỉ số, tốc độ đánh và luật tầm nhìn của các chế độ giữ nguyên.

## So sánh V30 → V31

Mỗi hàng theo cỡ đội cộng ba trận khác đội hình hoặc vị trí, trên cùng dữ liệu đầu vào của hai phiên bản. Tất cả bot ở mức Huyền thoại. Cổ điển chạy 6 phút mỗi trận có sương mù. Bot đấu Bot chạy 4 phút mỗi trận, dùng toàn bản đồ theo luật của chế độ xem trận.

| Chế độ | Đội hình | Lùi rồi đánh tiếp | Lính hạ được | Sát thương | Số lần chết |
| --- | --- | ---: | ---: | ---: | ---: |
| Cổ điển | 1v1 | 27 → 40 | 89 → 112 | 40278 → 53501 | 0 → 0 |
| Cổ điển | 3v3 | 95 → 95 | 197 → 209 | 127229 → 132046 | 1 → 1 |
| Cổ điển | 5v5 | 237 → 288 | 243 → 242 | 160635 → 159033 | 1 → 1 |
| Cổ điển | Tổng | 359 → 423 | 529 → 563 | 328142 → 344580 | 2 → 2 |
| Bot đấu Bot | 1v1 | 13 → 26 | 115 → 116 | 79028 → 80594 | 0 → 1 |
| Bot đấu Bot | 3v3 | 48 → 69 | 332 → 320 | 227414 → 233765 | 0 → 1 |
| Bot đấu Bot | 5v5 | 133 → 215 | 413 → 384 | 291280 → 283123 | 2 → 0 |
| Bot đấu Bot | Tổng | 194 → 310 | 860 → 820 | 597722 → 597482 | 2 → 2 |

Mô phỏng chạy 20 bước mỗi giây. Cứ 0,2 giây, phép đo lấy tướng địch gần nhất trong 780 đơn vị. Một lần lùi được tính khi bot đang hồi đòn và di chuyển ra xa vị trí cũ của địch hơn 22 đơn vị. Nếu bot tung đòn mới trong 2,6 giây và vẫn theo dõi cùng tướng gần nhất, phép đo ghi nhận một lần lùi rồi đánh tiếp. Đòn sau có thể nhắm vào lính hoặc mục tiêu khác. Đây là chỉ báo di chuyển trong giao tranh. Các trận ngắn này chưa đủ để kết luận về tỉ lệ thắng. Trong Bot đấu Bot, V31 vẫn hạ ít lính hơn V30. Tình huống phối hợp phục kích đã qua kiểm thử riêng, chưa xuất hiện trong mẫu trận tự do này.

## Chạy lại

Chạy trong thư mục Judgement-V31 với hai thư mục phiên bản nằm cạnh nhau. Dữ liệu kết quả nằm trong `qa/results`. Hai lệnh cuối cần Playwright và Chromium.

```powershell
npm test
node qa/compare31.mjs ../Judgement-V30 360 classic
node qa/compare31.mjs . 360 classic
node qa/compare31.mjs ../Judgement-V30 240 botbattle
node qa/compare31.mjs . 240 botbattle
node qa/launch.mjs
node qa/botbattle31.mjs
```
