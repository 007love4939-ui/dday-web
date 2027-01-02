# DDay Judgement 19.9b · V50

[V47–V50 · Tài khoản, thành tích, xếp hạng và thưởng mùa](VINH_DANH_V50.md)

[Thay đổi đến V46](../Kiem-tra-V46/bao-cao.md) · [Chiến thuật bot V40](BOT_V40.md)

- V41 · Garan và Sobe dừng thời gian
- V42 · Quân triệu hồi và lính đi đường
- V43 · Kho cửa hàng chung cho từng phe
- V44 · Chọn nhóm quân và vận chuyển bằng Zeppelin
- V45 · Tầm nhìn ngày đêm, quân bay và đạn bắn lên dốc
- V46 · Khi đủ 14 quân, kỹ năng chỉ gọi quân hiện **Đầy**. Bấm chiêu sẽ giữ nguyên mana và không kích hoạt hồi chiêu. Nếu chỉ còn một chỗ cho hai quân, nút hiện **1/2**. Dùng chiêu sẽ gọi một quân và tính đủ mana, thời gian hồi. Quân trên Zeppelin vẫn chiếm chỗ.

Trong Cổ điển, nhấn **G** hoặc bấm nút ô vuông cạnh camera để điều quân.

[Kỹ năng quái V39](KY_NANG_QUAI_V39.md) · [Thông báo hạ gục và giọng đọc V38](THONG_BAO_V38.md)

[Tỷ lệ 78 tướng và ảnh trong trận](TUONG_V37.md)

[Xem hình và thông tin về lính và chỉ huy](QUAN_V36.md)

[Cách bot di chuyển và kết quả so sánh với V30](BOT_V31.md)

Chạm hoặc nhấn phím để bắt đầu phát nhạc. Dùng nút nốt nhạc ở sảnh hoặc trong Menu của trận để chỉnh riêng nhạc nền và hiệu ứng. Xem [Nhạc nền](NHAC_V24.md) để biết danh sách bài và thời điểm đổi nhạc.

Trên Windows 64 bit, giải nén toàn bộ gói rồi mở **CHOI_V50.cmd** ở cạnh thư mục Judgement-V50. Chọn Solo → Cổ điển → Bắt đầu. Giữ cửa sổ máy chủ mở khi chơi và nhấn Ctrl+C khi muốn dừng.

Để chơi cùng mạng, mở **CHOI_LAN_V50.cmd** trên một máy. Các máy khác dùng địa chỉ LAN mà cửa sổ đó in ra. Vào cùng phòng, chọn phe, nhấn Sẵn sàng rồi để chủ phòng bắt đầu. Dùng cùng phiên bản. Nút Online cần máy chủ có thể truy cập từ các máy cùng chơi. Gói này không triển khai máy chủ Internet.

Mỗi bản tích hợp các thay đổi của những bản trước. Trình duyệt phân biệt bản lưu theo địa chỉ và cổng. Dùng lại đúng địa chỉ để tiếp tục trận. Cổng mặc định của trình mở là 2024.

## V29 · Chọn tướng sau phòng chờ

Trong Online hoặc LAN, chọn phe và vị trí trong phòng chờ. Ô người chơi và Bot hiện dấu hỏi. Khách bấm **Sẵn sàng** rồi chủ phòng bấm **Bắt đầu**. Từ đó phòng chỉ cho phép người đã tham gia kết nối lại. Solo và Bot đấu Bot giữ cách vào trận cũ.

- **Tự do** cho cả hai phe 60 giây chọn cùng lúc. Tìm theo tên tướng hoặc kỹ năng, lọc vai trò, kéo để xoay mô hình và bấm Q, W, E, R hoặc chạm biểu tượng để thử chiêu. Bấm ảnh tướng hoặc **Ngẫu nhiên** để báo lựa chọn cho đồng đội. **Khóa tướng** xác nhận không thể đổi lại.
- **Cấm chọn** cho mỗi đội trưởng 20 giây cấm một tướng đối phương trước 60 giây chọn. Biểu tượng vương miện đánh dấu đội trưởng. Máy chủ tự cấm khi hết giờ hoặc khi phe chỉ có Bot.
- **Ngẫu nhiên** bốc tướng hợp lệ cho mọi người và hiện hai đội hình trong 5 giây.

Trong lúc chọn, chỉ đồng đội thấy lựa chọn và tin nhắn của nhau. Nếu hai người cùng chọn một tướng, ai khóa trước sẽ giữ tướng. Khi hết giờ máy chủ khóa lựa chọn còn hợp lệ hoặc bốc tướng còn trống. Bot tự khóa trong 10 giây cuối hoặc khi tất cả người chơi đã khóa.

Máy chủ chờ tối đa 35 giây cho các máy tải trận, rồi đếm ngược 3 giây. Đồng hồ trận và đợt lính đầu tiên bắt đầu sau đếm ngược. Nếu mất mạng, mở lại đúng địa chỉ và bấm **Vào lại** trong thời hạn giữ chỗ (mặc định 90 giây).

## V28 · Đài hồi phục

Đài Máu của Ánh Sáng ở (-5760, -1728). Đài Sự Sống Ô Uế của Bóng Tối ở (6528, -2112). Dấu cộng xanh trên bản đồ nhỏ chỉ vị trí hai đài. Khi cần hồi phục, hãy đưa tướng về phía sau nhà chính, gần điểm xuất hiện. Vòng tròn hiện khi tướng của bạn đang hồi hoặc khi trỏ chuột vào đài.

Mỗi giây, tướng và lính đồng minh còn sống trong phạm vi 700 được hồi thêm 2% máu tối đa và 2% mana tối đa nếu có mana. Tướng vẫn hồi tự nhiên theo chỉ số. Đứng cạnh nhà chính ngoài vòng chỉ hồi tự nhiên. Hai đài bất tử. Bot bị thương biết đi từ nhà chính tới đài. Sinh tồn chỉ có đài Ánh Sáng. Tập luyện giữ sân giữa và không có đài.

## V27 · Vị trí xuất hiện và hồi sinh

Sau khi chọn tướng, mỗi phe tập trung sau nhà chính. Tâm vùng theo JDay 19.9b là (-5280, -1792) cho Ánh Sáng và (6128, -2176) cho Bóng Tối. Tướng đầu tiên đứng ở tâm, các đồng đội đứng xung quanh. Nếu vị trí cũ có người đứng, tướng hồi sinh sẽ tìm chỗ trống trong vùng.

Có thể mua đồ và hồi phục ngay tại đây. Nhà chính, đường lính và đích của cuộn dịch chuyển giữ nguyên. Chế độ Tập luyện vẫn bắt đầu ở đường giữa. Trong Cổ điển, kỹ năng Tái sinh của Cairne vẫn đưa tướng trở lại tại chỗ.

Hãy bắt đầu trận mới để xem đội hình. Trận đã lưu giữ vị trí hiện tại và áp dụng vùng mới từ lần hồi sinh thông thường tiếp theo.

## V26 · Bấm một lần để tung chiêu

Sau khi học, nhấn phím tương ứng hoặc chạm nút chiêu một lần. Không cần chọn mục tiêu hay kéo hướng. Giữ nút 0,4 giây vẫn cho phép xem mô tả.

| Phím | Tướng và kỹ năng |
|---|---|
| Q | Muradin dùng Thunder Clap, Maiev dùng Fan of Knives |
| W | Takada dùng Fan of Knives, Wolverine dùng RegenX |
| E | Cairne dùng War Stomp, Mur Slimemouth dùng Cannibalize, Hell'nar dùng Rest In Hell |
| R | Stoner dùng Ravage, Blake dùng Blackstorm |

Các chiêu này vẫn cần đủ mana và hết thời gian hồi. Shockwave, Impale và các chiêu định hướng khác vẫn cho ngắm. Rejuvenation của Medivh vẫn chọn được đồng minh.

## V25 · Hiệu ứng trong chế độ Cổ điển

Hào quang tự hoạt động sau khi học. Với Frost Armor, Spirit Link và Cloaking, chọn đồng minh hoặc dùng lên bản thân. Mana Shield có thể bật và tắt. Thời gian khống chế phụ thuộc loại mục tiêu. Xem chi tiết trong [báo cáo V25](KET_QUA_V25.md).

## V24 · Hồ sơ và xem lại

Trong V50, nút hình người mở hồ sơ cá nhân, lịch sử đấu và thống kê tướng trên trình duyệt. Điểm cá nhân cũ vẫn theo luật V24. Nút cúp mở [Vinh danh và xếp hạng Online](VINH_DANH_V50.md). Solo, LAN, Online và dự đoán Bot đấu Bot được tính điểm mùa. Chơi thử, luyện tập, tùy chỉnh, xem Bot Cổ điển và xem lại không nhận điểm, XP hay thành tích. Nút mũi tên tròn ở sảnh mở 5 bản ghi Solo gần nhất. Trong trận, mở menu và lưu hoặc chơi đến cuối để có bản ghi. Khi xem có thể đổi tướng, tua hoặc tạm dừng. Xem lại không cộng điểm và không thay bản lưu.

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

Chạy CHOI_V50.cmd --check để kiểm tra HTTP. Trong thư mục Judgement-V50, chạy node --test --test-concurrency=2 tests/*.test.mjs với Node.js 24. Kiểm thử trình duyệt trong qa cần Playwright, Chromium và pngjs.
