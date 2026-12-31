# DDay Judgement V33

Mở [DDay trên Render](https://dday-web.onrender.com/) bằng trình duyệt thường. Bấm **Cài đặt game** hoặc vào **⚙ Tùy chọn → Cài đặt game**. Trong trận, chọn **Menu → Cài đặt game**. Nếu đóng lời mời, bạn có thể dùng nút trong Tùy chọn hoặc mở lại trang.

- Trên Chrome và Edge, xác nhận khi trình duyệt hiện hộp thoại. Nếu chưa có hộp thoại, làm theo hướng dẫn trong game.
- Trên iPhone hoặc iPad, mở Safari, chọn **Chia sẻ → Thêm vào MH chính → Thêm**. Bật tùy chọn mở dưới dạng ứng dụng web nếu có.
- Mở game từ biểu tượng DDay đã cài sẽ bỏ qua lời mời. Một số trình duyệt không báo trạng thái cài khi bạn quay lại bằng thẻ web.
- Game cần mạng để mở. Bản cài dùng chung địa chỉ với bản web. Sau khi cập nhật, đóng rồi mở lại ứng dụng để tải bản mới.
- Ứng dụng không tự cài. Người dùng phải xác nhận với trình duyệt. Chế độ riêng tư, trình duyệt nhúng và địa chỉ HTTP trong LAN có thể không cho cài đặt.

## Kiểm tra

- Chạy `node tools/play19.mjs --check` và `node tools/play19.mjs --lan --check` để kiểm tra tài nguyên.
- Chạy `npm test` cho bộ kiểm thử game.
- `node qa/install33.mjs` kiểm tra giao diện, nút trong trận, các tình huống mô phỏng và thông tin cài đặt. `node qa/normal33.mjs` dùng một hồ sơ Chrome tạm để kiểm tra tín hiệu cho phép cài. Có thể thêm `--render` để kiểm tra bản trực tuyến. Cần Playwright và Chrome. Đặt PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH nếu cần chỉ định đường dẫn Chrome.
- Ảnh biểu tượng đã có sẵn. Khi sửa `tools/app33.svg`, chạy `node tools/app33.mjs` với Sharp để xuất lại PNG.
