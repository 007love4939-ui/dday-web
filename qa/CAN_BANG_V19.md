# Kết quả mô phỏng Bot V19

Hai lượt có cùng 1.000 đội hình và cùng hạt giống cho từng trận. Mỗi lượt gồm 500 trận Cổ điển và 500 trận Đấu nhanh. Mỗi tổ hợp luật chơi, số tướng và độ khó có 25 trận. Thời lượng dùng đồng hồ trong game.

Bản điều chỉnh cho các Bot cùng vị trí ở hai đội bắt đầu suy nghĩ cùng lúc. Trụ và nhà chính giảm sát thương nhận vào lúc đầu trận. Lớp phòng thủ này yếu dần theo thời gian. Nhà chính còn được bảo vệ khi vẫn còn trụ.

| Chỉ số | Trước điều chỉnh | Bản V19 hiện tại |
|---|---:|---:|
| Trận có bên thắng | 1000 | 1000 |
| Trận hết giờ | 0 | 0 |
| Trận lỗi | 0 | 0 |
| Ánh Sáng thắng | 595 | 535 |
| Bóng Tối thắng | 405 | 465 |
| Tỷ lệ thắng Ánh Sáng | 59,5% | 53,5% |
| Tỷ lệ thắng Ánh Sáng trong Cổ điển | 61,2% | 57,8% |
| Tỷ lệ thắng Ánh Sáng trong Đấu nhanh | 57,8% | 49,2% |
| Trung vị Cổ điển | 7 phút 38 giây | 20 phút 26 giây |
| Cổ điển tới đợt quân trung lập lúc 25 phút 15 giây | 40 / 500 | 161 / 500 |
| Cổ điển tới Judge lúc 36 phút 17 giây | 19 / 500 | 55 / 500 |
| Cổ điển tới mốc nhân đôi thưởng ở phút 39 giây 15 | 9 / 500 | 37 / 500 |
| Trung vị Đấu nhanh | 2 phút 06 giây | 5 phút 57 giây |
| Đấu nhanh kết thúc trong 5–15 phút | 57 / 500 | 359 / 500 |
| Đấu nhanh dưới 5 phút | 441 / 500 | 139 / 500 |
| Đấu nhanh quá 15 phút | 2 / 500 | 2 / 500 |

## Kết quả theo đội hình của bản hiện tại

| Chế độ | Ánh Sáng thắng | Bóng Tối thắng | Hết giờ | Trung vị |
|---|---:|---:|---:|---:|
| Cổ điển 1v1 | 69 | 56 | 0 | 29 phút 34 giây |
| Cổ điển 2v2 | 72 | 53 | 0 | 23 phút 20 giây |
| Cổ điển 3v3 | 67 | 58 | 0 | 17 phút 45 giây |
| Cổ điển 5v5 | 81 | 44 | 0 | 14 phút 00 giây |
| Đấu nhanh 1v1 | 60 | 65 | 0 | 5 phút 31 giây |
| Đấu nhanh 2v2 | 63 | 62 | 0 | 5 phút 54 giây |
| Đấu nhanh 3v3 | 57 | 68 | 0 | 6 phút 02 giây |
| Đấu nhanh 5v5 | 66 | 59 | 0 | 6 phút 22 giây |

## Phạm vi đối chiếu

Khi kết thúc lượt đầu, công cụ phát hiện tệp mô phỏng đã thay đổi trên đĩa. Bản lưu mã cũ khớp mã nhận dạng của 1.000 kết quả trước điều chỉnh. Đã nạp lại các kết quả đó bằng `--resume` trên bản mã cũ và kiểm tra từng đội hình, độ khó, chế độ và hạt giống với lượt mới. Bước nạp lại không chạy thêm trận.

Mã mô phỏng trước và sau lần lượt là `4654ec332c5f` và `cf5586ff8c95`. Tỷ lệ thắng chỉ tính các trận có bên thắng.

Mẫu này dùng Bot đấu Bot. Mỗi bên chọn tướng từ đội hình riêng của phe mình. Tỷ lệ thắng phản ánh cả bản đồ lẫn đội hình và cách Bot chơi. Các phép đo này không dự đoán trực tiếp kết quả của người chơi thật.

[Dữ liệu trước điều chỉnh](measure-before/qa/results/stress19-balance.json) · [Dữ liệu hiện tại](results/stress19-tuned.json) · [Cách mô phỏng](stress19.md)
