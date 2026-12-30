# Bot đi đường đầu trận trong V19

Mở [CHOI_V19.cmd](../CHOI_V19.cmd), chọn **Solo → Bot đấu Bot → 3v3** để quan sát cả ba đường. Bot chờ gần trụ ngoài, đi theo lính và ưu tiên lính gần hết máu. Khi bị dồn sát thương, bot có thể lùi một đoạn, dùng chiêu tự vệ hoặc mua bình máu nếu còn đủ vàng và chỗ trống. Khi gặp nguy hiểm lớn, bot rút về căn cứ.

Bot có thể đánh trả khi có lính hỗ trợ, bảo vệ đồng đội, đánh địch đang bị lính vây hoặc kết liễu địch yếu ở gần. Lệnh tấn công của người chơi và việc thủ căn cứ được ưu tiên. Giai đoạn ưu tiên farm kết thúc khi bot lên cấp 6 hoặc hết 4 phút, tùy điều kiện nào đến trước. Đấu nhanh dùng mốc 2 phút. Luật đi đường này không áp dụng cho Sinh tồn và Luyện tập.

## Đối chiếu 3 phút đầu trận

Mỗi bản chạy 18 trận mô phỏng với bot Huyền thoại ở cả hai phe, cùng đội hình và hạt giống ngẫu nhiên tương ứng. Mỗi chế độ có ba trận 1v1, ba trận 3v3 và ba trận 5v5. Các cột ghi tổng của hai đội trong từng nhóm trận.

| Chế độ | Phiên bản | Hạ lính | Chết | Bắt đầu biến về | Số giây khóa tướng ngoài tầm đánh |
|---|---|---:|---:|---:|---:|
| Cổ điển | Trước | 347 | 40 | 129 | 1.267,75 |
| Cổ điển | Sau | 555 | 1 | 11 | 57,75 |
| Đấu nhanh | Trước | 974 | 97 | 112 | 1.174,25 |
| Đấu nhanh | Sau | 1.226 | 33 | 85 | 395,25 |
| Tổng | Trước | 1.321 | 137 | 241 | 2.442 |
| Tổng | Sau | 1.781 | 34 | 96 | 453 |

Số hạ lính lấy từ bộ đếm farm trong game, có tính lính triệu hồi. Thời gian khóa tướng ngoài tầm là tổng số giây của từng bot đang nhắm tướng còn sống ngoài tầm đánh thường, lấy mẫu mỗi 0,25 giây. Chỉ số này giúp ước lượng việc đuổi tướng và có thể bao gồm thời gian đứng yên hoặc bị choáng. Số lần bắt đầu biến về có thể bao gồm lần bị ngắt và lần về để thủ nhà. Kết quả có thể khác với đội hình khác hoặc khi có người chơi.

## Chạy lại

Từ thư mục Judgement-V19, chạy `node qa/laning19.mjs` để lấy dữ liệu của bản hiện tại và `node --test tests/bot19.test.mjs` để kiểm tra các tình huống ra quyết định.

| Chế độ | Đội | Seed | Hạ lính trước → sau | Chết trước → sau | Biến về trước → sau |
|---|---|---:|---:|---:|---:|
| Cổ điển | 1v1 | 103 | 7 → 31 | 1 → 0 | 10 → 0 |
| Cổ điển | 1v1 | 186 | 3 → 17 | 0 → 0 | 3 → 0 |
| Cổ điển | 1v1 | 269 | 9 → 20 | 0 → 0 | 7 → 2 |
| Cổ điển | 3v3 | 103 | 49 → 83 | 6 → 0 | 13 → 0 |
| Cổ điển | 3v3 | 186 | 50 → 58 | 2 → 0 | 6 → 0 |
| Cổ điển | 3v3 | 269 | 28 → 61 | 0 → 0 | 20 → 0 |
| Cổ điển | 5v5 | 103 | 66 → 94 | 15 → 0 | 24 → 6 |
| Cổ điển | 5v5 | 186 | 76 → 83 | 13 → 0 | 15 → 2 |
| Cổ điển | 5v5 | 269 | 59 → 108 | 3 → 1 | 31 → 1 |
| Đấu nhanh | 1v1 | 103 | 22 → 33 | 5 → 1 | 7 → 3 |
| Đấu nhanh | 1v1 | 186 | 33 → 32 | 0 → 1 | 5 → 0 |
| Đấu nhanh | 1v1 | 269 | 43 → 65 | 4 → 0 | 6 → 6 |
| Đấu nhanh | 3v3 | 103 | 112 → 153 | 14 → 2 | 16 → 9 |
| Đấu nhanh | 3v3 | 186 | 130 → 159 | 10 → 3 | 4 → 7 |
| Đấu nhanh | 3v3 | 269 | 134 → 145 | 4 → 3 | 11 → 6 |
| Đấu nhanh | 5v5 | 103 | 194 → 207 | 26 → 13 | 20 → 20 |
| Đấu nhanh | 5v5 | 186 | 142 → 222 | 16 → 7 | 21 → 15 |
| Đấu nhanh | 5v5 | 269 | 164 → 210 | 18 → 3 | 22 → 19 |
