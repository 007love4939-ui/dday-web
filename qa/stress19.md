# Kiểm tra cân bằng và hiệu năng V19

Các lệnh dưới đây chạy từ thư mục Judgement-V19 với Node.js 22 trở lên.

## Mô phỏng Bot

```powershell
node qa/stress19.mjs --matches 1000 --workers 5 --seconds 3600 --tag balance
```

Mỗi lượt dùng đúng các mô-đun trận đấu trong public. Trò chơi chia một giây thành 20 bước. Mô phỏng không dựng đồ họa. Thông số thời gian trong kết quả là giây của trận đấu. Một nghìn trận chia đều cho hai luật, bốn cỡ đội và năm độ khó, mỗi tổ hợp có 25 đội hình. Hai bên có cùng độ khó. Tướng chọn ngẫu nhiên không trùng trong mỗi phe, dùng hạt giống cố định 199019 mặc định. Đổi `--seed` để thử bộ đội hình mới. Nên chọn tổng số trận là bội số của 40.

- Kết quả ghi vào `qa/results/stress19-balance.json`. Dùng `--tag` riêng cho các lượt độc lập. Tệp được cập nhật định kỳ khi có trận hoàn tất. Thêm `--resume` vào lệnh cũ để dùng lại các trận đã ghi nếu mã mô phỏng, tham số và phiên bản Node.js còn khớp.
- `complete` cho biết đã nhận đủ kết quả. Xem thêm `summary.total.errors` và `summary.total.timeout`. Trận hết 3.600 giây chưa có bên thắng được ghi riêng. Trận lỗi có chỉ mục, hạt giống và thông tin lỗi trong `results`. Mã thoát khác 0 nếu có lỗi khi chạy. Tỷ lệ thắng, trung vị và phân vị 95% thời lượng chỉ tính trận phân thắng bại. Số lượng đơn vị là giá trị quan sát mỗi giây.
- `summary.teams` chia theo luật và cỡ đội. `summary.combinations` chia thêm theo độ khó. `heroAppearances` đếm số lần tướng xuất hiện và số lần đội của tướng chiến thắng. Các con số phụ thuộc đồng đội và đối thủ, chưa đủ để suy ra sức mạnh riêng của mỗi tướng.
- Hai tệp `stress19-baseline*.json` được tạo trước khi tích hợp V19, dùng để kiểm tra tính tái lập với một và hai luồng. Chúng chỉ chứa tám trận mẫu thuộc bốn độ khó cũ.

## Đọc số liệu từ điện thoại Android

Cần ADB trên PC và một thiết bị đã cho phép gỡ lỗi. Mở trận trên điện thoại trước, giữ trò chơi ở tiền cảnh. Chọn đúng mã thiết bị và tên gói đang hiển thị. Ví dụ dưới đây dùng Chrome cho Android. Có thể thêm `--adb` và đường dẫn tuyệt đối tới adb.exe.

```powershell
adb devices
node tools/stress19-android.mjs --serial MA_THIET_BI --package com.android.chrome --seconds 120 --interval 5
node --test qa/stress19-android.test.mjs
```

Công cụ chỉ đọc dữ liệu, không khởi chạy ứng dụng, đặt lại bộ đếm hay đổi cài đặt. Báo cáo `qa/results/stress19-android-*.json` ghi tên máy, phiên bản Android, phiên bản ứng dụng và từng mẫu. Không lưu số sê-ri thiết bị. Kiểm tra phiên bản ứng dụng và trang đang chạy để tránh đo nhầm bản V8.

Bộ đếm gfxinfo phản ánh khung hình giao diện Android của tiến trình. WebView và WebGL có thể kết xuất trên bề mặt khác. Đối chiếu FPS trong trò chơi nếu có. Khi đo trình duyệt, bộ nhớ PSS có thể tính cả thẻ khác và bỏ sót tiến trình con. Mẫu thiếu hoặc bộ đếm khởi động lại được ghi riêng. Nhiệt độ pin, CPU, GPU, vỏ máy và mức cảnh báo nhiệt phụ thuộc cảm biến mà hệ điều hành cho phép đọc. Không dùng chênh lệch mức pin để kết luận mức tiêu hao khi điện thoại đang sạc.

Các bài kiểm tra Node chỉ xác minh bộ đọc số liệu bằng dữ liệu mẫu. Chỉ báo cáo FPS, bộ nhớ và nhiệt độ thực khi có tệp đo từ thiết bị.
