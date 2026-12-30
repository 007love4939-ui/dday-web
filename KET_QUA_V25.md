# DDay Judgement 19.9b · Kết quả V25

Bản này chỉnh hiệu ứng trong **Cổ điển**. Để thử nhanh, chọn Solo → Cổ điển → Jaina Proudmoore, bắt đầu và học E. Brilliance Aura cấp 1 tự hồi thêm 0,75 mana mỗi giây cho đồng minh có mana trong bán kính 900. Không cần nhấn E để kích hoạt.

## Kết quả đối chiếu

| Phạm vi | Kết quả |
|---|---|
| Danh sách tướng | 78 tướng, 312 ô kỹ năng, 263 mã khác nhau |
| Hào quang của tướng | 16 kỹ năng, 64 bậc. Đã kiểm tra mục tiêu, ranh giới bán kính và chặn kích hoạt chủ động |
| Thời gian khống chế | 354/354 lượt đo khớp dữ liệu, gồm 46 mã kỹ năng ở các bậc trên tướng và mục tiêu mô phỏng lính |
| Buff, biến hình và bảo vệ | 127 trường hợp thi triển không báo lỗi. Con số này chỉ xác nhận thi triển được, chưa chứng minh mọi thông số trùng Warcraft III |
| Hào quang trang bị | Kiểm tra 7 món, gồm nhóm Sharp Claws, Iron Skull, Mask of Fury và Dragon Heart |
| Kiểm thử tự động | 277/277 đạt. Có kiểm tra sát thương, hết hiệu lực, lưu và khôi phục trận, bot và mạng |
| Trình duyệt cục bộ | Đã vào trận và học hào quang ở 1280 × 720 và 844 × 390 mô phỏng cảm ứng. Thử tạo, tìm và vào phòng LAN trên cùng máy |

## Các thay đổi có thể kiểm tra trong trận

* Slow Aura giảm tốc chạy 10/15/20/25%. Trong 0,4 giây, mục tiêu tốc độ 300 đi 120 đơn vị khi không bị ảnh hưởng, 108 ở bậc 1 và 90 ở bậc 4.
* Devotion Aura cộng 3/5/7/9 giáp. Darkness Aura trừ 3/4/5/6 giáp. Vampiric Aura và White Aura có thể cùng tác dụng. Ở bậc 4, tỷ lệ hút máu là 35% và phản đòn cận chiến là 37%.
* Hào quang cùng nhóm lấy giá trị mạnh nhất cho từng chỉ số. Khi nguồn mạnh hết hiệu lực, nguồn yếu còn thời hạn tiếp tục hoạt động. Hào quang quét theo nhịp một giây nên có thể còn tác dụng ngắn sau khi ra khỏi vùng.
* Battle Roar kéo dài 30 giây, Ninja Strike tăng tốc trong 60 giây, Strength of Justice kéo dài 40 giây, Voodoo Shield tồn tại 10/15 giây. Frost Armor dùng được lên đồng minh. Spirit Link chia sát thương trong nhóm. Mana Shield tắt được và tự tắt khi hết mana.
* Cả ba biến thể Impale làm choáng 2,5 giây ở bậc 4. Đánh thức mục tiêu đang ngủ vẫn giữ choáng từ nguồn khác. Drunken Haze bậc 4 giảm 50% tốc chạy, gây hụt 55%, kéo dài 5 giây trên tướng và 12 giây trên lính theo HeroDur và Dur.
* Đã bỏ giới hạn 24 giây cho biến hình có thời lượng trong map. Zagg Element tăng 100/200 máu, dùng tốc chạy cơ bản 600 với giới hạn trong trận 470, chu kỳ đánh gốc 1,3 giây và miễn phép trong 25/35 giây.

## Nguồn và giới hạn

Dùng JDay199b.w3x do người chơi cung cấp. Đã kiểm tra dữ liệu giải nén với war3map.w3a, war3map.w3t, war3mapMisc.txt và scripts/war3map.j trong tệp map. Các trường kế thừa đọc từ Units/AbilityData.slk. Trường hợp dùng phép phụ trong script được đối chiếu theo mã phép đó.

Kết quả phản ánh mô phỏng trên web. Chưa chạy đối chứng trong Warcraft III, chưa thử cảm ứng trên điện thoại thật hay đo độ trễ mạng của người chơi. Một số cơ chế riêng như cách trồi lên của Defensive Burrow, thời gian duy trì Robo-Goblin và chỉ số của một số dạng biến hình vẫn dùng mô phỏng của bản web. Cách chọn đồng minh cùng khoảng cách của Spirit Link ưu tiên mã đơn vị nhỏ hơn để bản lưu và các máy cùng cho một kết quả.

## Kiểm tra lại

Trong thư mục Judgement-V25, chạy `node --test tests/*.test.mjs` để chạy toàn bộ kiểm thử và `node qa/audit-status25.mjs` để đối chiếu lại với dữ liệu đi kèm ZIP. Nếu dùng Node đi kèm trên Windows, thay `node` bằng `.\runtime\node.exe`. Muốn trích lại đầu vào bằng `qa/audit-status25.py` cần bộ nguồn map và công cụ đọc map trên máy phát triển. Các kết quả trong ZIP nằm ở `qa/results/audit-status25.json`, `qa/results/tests-v25.log` và `qa/results/effects25.json`.
