[Cách bot di chuyển và kết quả V31](BOT_V31.md)

[Kết quả kiểm tra hiệu ứng V25](KET_QUA_V25.md)

# DDay Judgement 19.9b · V31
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

## Phạm vi

Đây là bản chuyển thể từ dữ liệu có trong dự án. Một số kỹ năng, hiệu ứng, mô hình và chỉ số vẫn được mô phỏng. Những trường không có giá trị ghi đè trong dữ liệu có thể dùng giá trị dự phòng, ví dụ giá sror. Tài liệu về V19 bên dưới dùng để đối chiếu. Các lệnh mở phiên bản này nằm ở phần đầu.

## Kiểm tra lại

Chạy CHOI_V31.cmd --check để kiểm tra HTTP. Trong thư mục Judgement-V31, chạy node --test --test-concurrency=1 tests/*.test.mjs với Node.js 22 trở lên. Kiểm thử trình duyệt trong qa cần Playwright, Chromium và pngjs.

---

# DDay Judgement 19.9b · V19

## Cổ điển 19.9b

Mở **CHOI_V19.cmd** ở thư mục cha, chọn **Solo → Cổ điển** và bắt đầu trận mới. Có thể chọn cùng bộ luật khi tạo phòng LAN. Trận cũ giữ các đơn vị và tài nguyên đã lưu, nên bố trí trụ và chỉ số của trận cũ có thể khác.

- Khởi đầu với **800 vàng, 0 gỗ**. Đứng yên không tự nhận tiền hoặc kinh nghiệm. Người kết liễu nhận vàng và gỗ. Tướng đồng minh đủ điều kiện trong phạm vi 1.200 chia kinh nghiệm.
- Chờ qua thời điểm ra đòn rồi mới di chuyển. Đi quá sớm sẽ hủy cú đánh. Đạn đã phóng vẫn bay. Dùng nút lính để ưu tiên kết liễu.
- Nhấn **B** hoặc chạm ví gần nhà chính để mua trang bị, sách hoặc viện quân. Vào **Đổi & gửi** để đổi tài nguyên hoặc gửi cho đồng đội. Có thể gửi khi đang ở xa. Sách tăng chỉ số vĩnh viễn trong trận và không chiếm ô hành trang.
- Thời gian hồi sinh thông thường là **7,5 giây mỗi cấp**, tối đa 150 giây. Từ 39:15, tiền thưởng hạ tướng tăng từ 500 vàng và 5 gỗ lên 1.000 vàng và 10 gỗ.

Các thông số đến từ map JDay199b, script trong `Judgement/source/map.j` và bảng kế thừa Warcraft III. V19 vẫn dùng điều khiển, tìm đường, AI và cách hiển thị riêng. Một số kỹ năng thiếu dữ liệu kế thừa còn dùng thông số dự phòng. Các loại trụ có chỉ số riêng nhưng dùng chung mẫu hình theo phe.

### Chơi một trận Cổ điển

- **Zolt** có thể trói chân địch bằng Ensnare trong 3, 4, 5 hoặc 6 giây tùy cấp. Ở cấp 4, chiêu tốn 65 năng lượng và hồi trong 11 giây. Địch vẫn đánh và dùng phép tại chỗ được.
- **Sammy** cần đợi mìn kích hoạt sau 3 giây. Kaboom khiến người dùng bất động trong 3 giây. **Muradin** cần thời gian ra tay và thời gian búa bay tới mục tiêu.
- **Cuộn dịch chuyển** giá 400 vàng. Mỗi tướng mang tối đa 1 cuộn. Niệm 1 giây để về nhà, không hồi đầy ngay. Người chơi và Bot phải đi bộ về nếu không có cuộn hoặc kỹ năng dịch chuyển riêng.
- **Cửa hàng → Viện quân → Thợ sửa nhà** cho phép thuê thợ hoặc dừng sửa. Ô đầu mỗi phe có thể cấm sửa cho cả hai bên trong 15 giây đầu. Xem [hướng dẫn giao dịch và sửa nhà](CUA_HANG_CO_DIEN.md).
- Khi chơi với bot, hãy để ý lính sắp bị kết liễu và các đợt đẩy có lính che chắn. Bot cấp cao có thể nhường đòn cuối, gửi tài nguyên, hỗ trợ công thành và tập hợp đánh Judge.

## HUD người chơi

Bảng thông tin tướng nằm giữa cạnh dưới, thẳng hàng với đồng hồ. Thanh tím là kinh nghiệm. Chạm chân dung để camera theo tướng. Ba nút bên trái là Sổ kỹ năng, Dừng và Tự đánh. Chạm ô trống để vào cửa hàng, chạm trang bị viền xanh lam để kích hoạt.

Hiệu ứng có lợi hiện màu xanh, hiệu ứng bất lợi hiện màu đỏ kèm số giây còn lại. Khi có hơn ba hiệu ứng, hai hiệu ứng ưu tiên được giữ lại và số còn lại hiện dưới dạng **+N**. Khi xoay dọc, cần di chuyển và cụm chiêu nằm cao hơn bảng để chừa chỗ cho trang bị.

## Điều khiển MOBA

Trong trận mở **Menu → Điều khiển → MOBA**. Có thể chỉnh kích thước, lề và độ rõ của cụm phím. Chế độ **Chạm để đi** vẫn có QWER nằm ngang.

- **Nửa trái** — Chạm vùng trống để hiện cần ngay dưới ngón tay. Kéo để di chuyển, thả để dừng và ẩn cần.
- **Nửa phải** — Đặt hai ngón trên vùng trống, tách ra để phóng to hoặc chụm lại để thu nhỏ. Có thể vừa giữ cần bên trái vừa thu phóng bên phải.
- Bản đồ nhỏ và các nút vẫn nhận thao tác riêng. Khi đã giữ cần, bạn có thể kéo qua giữa màn hình mà vẫn điều khiển tướng.

- Chạm **kiếm** để ưu tiên tướng, sau đó đến lính và công trình. Kéo kiếm về phía địch, thả khi thấy vòng đỏ để khóa. Nhấn **Dừng** để bỏ khóa.
- **Mũ lính** phía dưới bên phải chỉ đánh lính, ưu tiên lính có thể hạ với một đòn. Viền xanh là ước tính có tính giáp và khiên, chưa tính chí mạng và hiệu ứng đặc biệt.
- **Tháp** phía trên bên phải chỉ đánh trụ hoặc công trình địch. Giữ nút đánh để liên tục tìm mục tiêu cùng loại.
- Q, W, E, R xếp vòng cung từ dưới lên. Giữ yên để xem, kéo ngay để ngắm, kéo về điểm đầu hoặc ô hủy để hủy chiêu.

## Xem và học kỹ năng trong trận

Chạm **＋** vàng ở mép biểu tượng chiêu để học ngay một bậc với 1 điểm. Dấu ＋ chỉ hiện khi đủ cấp và còn điểm. Chấm vàng bên dưới là bậc đã học. Dấu ＋ bên chân dung tăng cả ba chỉ số. Số trên quyển sách là điểm còn lại.

Rê chuột, chạm chiêu chưa học hoặc giữ yên 0,4 giây để xem nhanh ngay trong trận. Thả tay sau khi bảng hiện sẽ không tung chiêu. Trong chế độ MOBA, chạm nhanh để dùng chiêu hoặc kéo ngay để ngắm.

Nhấn **K** hoặc chạm **quyển sách** để xem mọi bậc và thử hiệu ứng miễn phí. **Shift + Q/W/E/R** mở đúng chiêu trong sách. Nhấn **5** khi sách mở để xem Cộng chỉ số. Bấm **Giữ điểm** hoặc **Esc** để đóng. Mở sách sẽ tạm dừng Solo. Trận mạng vẫn tiếp diễn.

- Chiêu thường có 4 bậc ở cấp 1, 3, 5 và 7. Riêng Serenity Aura của Califax học ở cấp 1, 4, 7 và 10.
- Chiêu cuối có 1 đến 4 bậc tùy tướng, bắt đầu ở cấp 6 và cách nhau 5 cấp. Với Cairne, E là War Stomp và R là Reincarnation.
- Cộng chỉ số mở ở cấp 4, thêm một bậc mỗi 2 cấp đến cấp 22. Mỗi bậc cộng 3 vào cả ba chỉ số.
- Bảng dùng công thức V19 theo chỉ số hiện tại của tướng. Sát thương hiển thị trước giáp và khiên. Điểm tích trữ dừng khi đã đủ học mọi bậc.
- Bản lưu Solo cũ được chuyển khi mở lại. Nếu các bậc tặng sẵn vượt số điểm theo cấp tướng, game thu hồi bậc tặng để bạn tự chọn. Bấm **Lưu trận** để lưu lại lựa chọn mới.

## Chơi ngay

Trên máy Windows của dự án, mở [CHOI_V19.cmd](../CHOI_V19.cmd) để chơi Solo. Mở [CHOI_LAN_V19.cmd](../CHOI_LAN_V19.cmd) trên từng PC muốn chơi cùng mạng nội bộ. Giữ cửa sổ máy chủ mở suốt trận. Nếu trình duyệt không tự mở, dùng địa chỉ in trong cửa sổ. Bản V8 và bản đồ gốc vẫn giữ riêng.

Để thử nhanh, chọn **Solo → Đấu nhanh → Ánh Sáng → 1v1 → Bắt đầu**. Chọn **3v3** để đánh cùng hai Bot. Mục tiêu là phá nhà chính của phe kia. Nhấp đất để di chuyển, nhấp địch để tấn công. Nhấn **Q W E R** để chọn chiêu, **B** để mở cửa hàng và **Esc** để mở menu. Khi lưu và tiếp tục trận Solo, hãy dùng cùng trình duyệt, địa chỉ và cổng.

Trình khởi chạy dùng Node.js đi kèm thư mục V8 nếu có. Khi tách thư mục V19 khỏi dự án, cần có Node.js 22 trở lên và thư viện ws trong node_modules. Cổng ưu tiên là 2019, sau đó 2029 hoặc một cổng còn trống.

- **Solo.** Chọn phe, số lượng mỗi đội, tướng và độ khó. Bạn điều khiển một tướng. Bot lấp các ô còn lại. Chọn **Bot đấu Bot** nếu muốn xem cả hai đội tự đánh.
- **LAN trên PC** — Mở **CHOI_LAN_V19.cmd** trên các máy cùng mạng. Một người bấm **Tạo phòng**. Trên các máy còn lại, bấm **Tham gia** cạnh tên chủ phòng. Máy chủ tự xếp đội. Có thể đổi phe hoặc tướng rồi bấm **Sẵn sàng** để chủ phòng bắt đầu.
- **Điện thoại hoặc PC chưa có game** — Chọn **Mời · QR** trong phòng chờ. Thiết bị cùng Wi-Fi quét mã hoặc mở liên kết rồi bấm **Tham gia** ở phòng được mời. Chỉ nhập mật khẩu nếu phòng có khóa.
- **Tùy chỉnh phòng** cho phép đổi luật, số người, Bot và mật khẩu trước khi tạo. Nếu không thấy phòng, thử **Làm mới** hoặc dùng liên kết QR. Mục **Kết nối nâng cao** vẫn cho phép nhập địa chỉ và mã phòng. Khi Windows hỏi quyền mạng, chọn mạng riêng tin cậy.
- **Online.** Dùng địa chỉ máy chủ HTTPS/WSS của bạn. Có hướng dẫn tự triển khai, tên miền và cổng mạng trong [DEPLOY.md](DEPLOY.md). Dự án chưa cung cấp máy chủ Internet công cộng.
- **Cảm ứng.** Có cần di chuyển, nút đánh, khóa tướng/lính/công trình và kéo ngắm chiêu. Có thể chỉnh vị trí và kích thước nút. Có lựa chọn đồ họa và hiển thị FPS trong trận.

## Nội dung

| Giai đoạn | Thay đổi |
|---|---|
| V9 | Cầu, nước, vách đá, cờ hai phe, camera, bóng động và mức chi tiết theo khoảng cách |
| V10 | 78 tướng có 312 ô kỹ năng, chỉ số STR/AGI/INT và tăng trưởng theo cấp |
| V11 | 83 vật phẩm, 13 công thức ghép, mua bán và dùng vật phẩm trong trận |
| V12 | 5 cấp Bot, phối hợp giao tranh, thủ nhà, mua và dùng trang bị |
| V13 | Các đợt lính, quân trung lập, Judge, trại lính và Sinh tồn |
| V14 | Joystick, khóa mục tiêu, ngắm và hủy chiêu bằng cảm ứng |
| V15–V16 | Quản lý phòng, chat, đánh dấu bản đồ, kết nối lại, tài khoản, bạn bè, lời mời và mã QR |
| V17 | Xoay tướng 3D, lọc vai trò, thử chiêu và bảng kết quả có MVP |
| V18 | 8 chế độ Solo, 6 chế độ phòng mạng. Tùy chỉnh vàng, cấp đầu, nhịp lính, hồi chiêu và tốc độ trận |
| V19 | Đo cân bằng, điều chỉnh thứ tự xử lý Bot và sức phòng thủ công trình, tùy chọn chất lượng và công cụ đo hiệu năng |

## Nguồn và giới hạn

Tướng, trang bị, công trình và một phần địa hình dùng dữ liệu từ JDay199b và kho tài nguyên đã cung cấp. Cơ chế được chuyển sang mô phỏng web. Trong 546 trường chỉ số tướng, 315 trường đọc trực tiếp và 231 trường kế thừa được ước tính. Xem [kỹ năng](abilities.md), [sự kiện](EVENTS.md) và [đối chiếu bản đồ](README_MAP.md). Chưa xác minh quyền phát hành thương mại đối với tài nguyên map và Warcraft III.

[Báo cáo cân bằng](qa/CAN_BANG_V19.md) · [Ảnh và kiểm thử trình duyệt](QA19.md) · [Phương pháp đo cân bằng và Android](qa/stress19.md). Các phép đo cảm ứng trên Chromium chưa thay thế kiểm tra trên điện thoại thật.

![Giao tranh ở đường giữa](qa/results/render19-high.png)
