[Cách bot di chuyển và kết quả V31](BOT_V31.md)

# DDay Judgement 19.9b · V31

Chạm hoặc nhấn phím để bắt đầu phát nhạc. Dùng nút nốt nhạc ở sảnh hoặc trong Menu của trận để chỉnh riêng nhạc nền và hiệu ứng. Xem [Nhạc nền](NHAC_V24.md) để biết danh sách bài và thời điểm đổi nhạc.

Trên Windows 64 bit, giải nén toàn bộ gói rồi mở **CHOI_V31.cmd** ở cạnh thư mục Judgement-V31. Chọn Solo → Cổ điển → Bắt đầu. Giữ cửa sổ máy chủ mở khi chơi và nhấn Ctrl+C khi muốn dừng.

Để chơi cùng mạng, mở **CHOI_LAN_V31.cmd** trên một máy. Các máy khác dùng địa chỉ LAN mà cửa sổ đó in ra. Vào cùng phòng, chọn phe, nhấn Sẵn sàng rồi để chủ phòng bắt đầu. Dùng cùng phiên bản. Nút Online cần máy chủ có thể truy cập từ các máy cùng chơi. Gói này không triển khai máy chủ Internet.

Mỗi bản tích hợp các thay đổi của những bản trước. Trình duyệt phân biệt bản lưu theo địa chỉ và cổng. Dùng lại đúng địa chỉ để tiếp tục trận. Cổng mặc định của trình mở là 2024.

## V25 · Hiệu ứng trong chế độ Cổ điển

Hào quang tự hoạt động sau khi học. Với Frost Armor, Spirit Link và Cloaking, chọn đồng minh hoặc dùng lên bản thân. Mana Shield có thể bật và tắt. Thời gian khống chế phụ thuộc loại mục tiêu. Xem chi tiết trong [báo cáo V25](KET_QUA_V25.md).

## V24 · Hồ sơ và xem lại

Nút cúp mở hồ sơ, lịch sử đấu và thống kê theo tướng. Điểm xếp hạng lưu trên trình duyệt này. Thắng cộng 20, thua trừ tối đa 12, điểm thấp nhất là 0. Tùy chỉnh không đổi điểm. Luyện tập và Bot đấu Bot không ghi thành tích. Nút mũi tên tròn ở sảnh mở 5 bản ghi Solo gần nhất. Trong trận, mở menu và lưu hoặc chơi đến cuối để có bản ghi. Khi xem có thể đổi tướng, tua hoặc tạm dừng. Xem lại không cộng điểm và không thay bản lưu.

## V23 · Đồ họa và kết nối

Chọn chất lượng Tự động để game điều chỉnh độ phân giải và bóng theo tốc độ khung hình. Giao diện giữ độ nét riêng. Danh sách Online phản ánh chỗ còn trống. Khi kết nối gián đoạn, máy chủ cho bot tạm điều khiển và trình duyệt thử kết nối lại. Khi mở lại trang, chọn trở lại phòng trước khi hết hạn giữ chỗ.

## V22 · Tầm nhìn và điều khiển

Tùy chọn Sương mù chiến trường mặc định bật. Đồng đội chia sẻ tầm nhìn. Cây và chênh lệch độ cao ảnh hưởng tới việc thấy địch. Vị trí công trình luôn hiện. Mặt nạ sáng tối minh họa bán kính, phần tính mục tiêu dùng địa hình. Luyện tập và Bot đấu Bot mở toàn bản đồ. Có thêm tùy chọn điều khiển cảm ứng và dấu hiệu nhận biết chiêu.

## V21 · Trang bị

Mở cửa hàng tại căn cứ bằng B hoặc chạm ví. Ghim tối đa ba món rồi đóng cửa hàng. Nút mua nhanh hiện bước mua tiếp theo. Có 13 công thức ghép, 6 chuỗi nâng cấp và gợi ý khắc chế. Đấu nhanh giữ bảng giá riêng.

## V20 · Tướng và bot

Bot dự đoán sát thương, phối hợp khống chế, hỗ trợ đồng đội, chọn hướng dùng chiêu và tìm cơ hội công thành. Các phép Cổ điển có bổ sung cách tính theo cấp và hiệu ứng riêng. Thử trận 1v1 ở độ khó Huyền thoại để theo dõi cách bot đi đường.

## Mô phỏng trận đấu

Bot 2v2 biết phân công một người phòng thủ trước đợt lính nhỏ và tập trung phá trụ ở hướng tiến công. Xem [thời lượng, tỉ số và giới hạn kiểm tra](KET_QUA_V25.md).

## Phạm vi

Đây là bản chuyển thể từ dữ liệu có trong dự án. Một số kỹ năng, hiệu ứng, mô hình và chỉ số vẫn được mô phỏng. Những trường không có giá trị ghi đè trong dữ liệu có thể dùng giá trị dự phòng, ví dụ giá sror. Tài liệu về V19 bên dưới dùng để đối chiếu. Các lệnh mở phiên bản này nằm ở phần đầu.

## Kiểm tra lại

Chạy CHOI_V31.cmd --check để kiểm tra HTTP. Trong thư mục Judgement-V31, chạy node --test --test-concurrency=1 tests/*.test.mjs với Node.js 22 trở lên. Kiểm thử trình duyệt trong qa cần Playwright, Chromium và pngjs.
