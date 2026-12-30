# Âm thanh Warcraft III trong V19

Mở `CHOI_V19.cmd`, bấm biểu tượng loa nếu đang tắt tiếng, rồi mở danh sách tướng. Chọn Muradin và bấm vào biểu tượng Storm Bolt để thử tiếng ném và tiếng trúng đích. Trong trận, lệnh di chuyển và tấn công có giọng xác nhận. Trên trình duyệt, âm thanh bắt đầu sau thao tác chạm, bấm chuột hoặc phím.

[Nghe thử 13 giây](qa/results/Nghe-thu-V19.wav) gồm tiếng chọn Muradin, nhận lệnh, Storm Bolt, Thunder Clap và Frost Nova. Đoạn này ghép từ các WAV của game.

## Nguồn và quy tắc chọn tiếng

- Trình tạo đọc các tệp WAV từ `War3 - Copy.zip`, `War3x.zip` và bản đồ `JDay199b.w3x`. Bản dựng hiện dùng 751 tệp WAV giữ nguyên nội dung. Có thể đối chiếu đường dẫn, SHA-256 và thời lượng trong [bảng nguồn](tools/classic-audio.json).
- 78 tướng đều có tiếng chọn, đi và tấn công. 57 tướng khai báo trường usnd trong bản đồ. Trình tạo đối chiếu tên bộ giọng, tên tệp, mô hình và tướng gốc. Một số tướng dùng chung bộ giọng hoặc tiếng nhận lệnh. Có 30 tướng có thêm tệp Death khớp bộ giọng. Các trường hợp còn lại dùng tiếng hạ gục chung.
- Trong 263 mã kỹ năng, 2 mã dùng tên âm thanh chỉ định trong W3A, 22 mã dùng bảng chọn riêng và 239 mã dùng tiếng theo nhóm chiêu. Các tiếng tự ghép theo hiệu ứng có thể khác map chạy trên Warcraft III. Hào quang thường trực không phát lặp theo khung hình.
- Nuke dùng `war3mapImported/Nuke2.wav` theo lệnh trong script của bản đồ. Hai gói âm thanh giao diện và trận đấu ban đầu vẫn phục vụ những sự kiện như nhấp chuột, mua đồ và kết quả trận. Không kèm nhạc nền.
- Trình phát nạp WAV theo nhu cầu, giới hạn 10 âm đồng thời, giữ tối đa 24 MiB dữ liệu PCM trong bộ nhớ đệm và dừng tiếng khi đổi tab hoặc tắt loa.

## Chạy lại

Dùng Python có thể chạy được trình đọc bản đồ trong `../Judgement/tools`, StormLib và các kho gốc trong thư mục cha. Từ thư mục V19, chạy `python -B tools/classic-audio.py`, sau đó `python -B tools/audio-preview.py`. Thư mục `../Judgement/source` và danh sách tướng cần khớp với bản đồ.

Chạy `node --test tests/*.test.mjs`, `node qa/audio-library19.mjs` và `node qa/audio19.mjs`. Bài kiểm tra thư viện giải mã và đo tín hiệu từng tệp bằng Chromium. Bài kiểm tra giao diện đo tín hiệu sau bộ nén, khoảng cách hai tiếng Storm Bolt, tắt tiếng và phát Thunder Clap trong trận tập. Nuke được thử riêng qua mô phỏng vật phẩm và qua sự kiện gửi vào trình phát.
