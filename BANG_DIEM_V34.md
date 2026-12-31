# DDay Judgement V34

Bấm vào tỉ số trên thanh trên cùng hoặc giữ Tab trên máy tính. Mỗi tướng có sáu ô trang bị. Chạm một món để xem tên, chỉ số, công dụng và thời gian hồi nếu có. Chạm lại món đang xem hoặc bấm dấu × ở khung chi tiết để đóng. Có thể cuộn danh sách khi chơi 5v5.

- Bảng điểm luôn hiện đồ của đội mình. Khi bật sương mù, dấu hỏi biểu thị tướng địch chưa xuất hiện trong tầm nhìn của đội.
- Khi địch khuất tầm nhìn, đồ đã thấy chuyển màu nhạt và có mốc thời gian trong trận. Mua, bán và dùng đồ ngoài tầm nhìn sẽ chưa cập nhật cho đến lần gặp tiếp theo.
- Lịch sử nhìn thấy được giữ trong phiên trận trên máy. Khi tải lại trang hoặc kết nối lại bằng phiên mới, những món chưa nhìn thấy lại có thể trở về dấu hỏi.
- Khi tắt sương mù, đang xem lại hoặc ở chế độ khán giả toàn bản đồ, bảng điểm hiện trang bị cả hai bên.

Trận Solo, LAN và Online chạy ở 1×. Thiết lập cũ không thay đổi tốc độ trận khi chơi tiếp. Các chỉ số tốc chạy, tốc đánh và thời gian hồi chiêu vẫn theo luật từng chế độ.

## Kiểm tra

Chạy `npm test` để kiểm tra mô phỏng và mạng. Dùng `node qa/scoreboard34.mjs` để kiểm tra bảng điểm bằng trận lưu mẫu có trang bị cho 10 tướng. Dùng `node qa/room-browser.mjs` cho hai trình duyệt chơi LAN và Online trên máy chủ thử nghiệm. Các bài kiểm tra giao diện cần Chrome và Playwright.
