[Kết quả kiểm tra hiệu ứng V25](KET_QUA_V25.md)

# DDay Judgement 19.9b · V50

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

[Lính và chỉ huy trong V36](QUAN_V36.md) · [Hướng dẫn mở game](BAT_DAU.md)

[Cách bot di chuyển và kết quả so sánh với V30](BOT_V31.md)

Trên Windows 64 bit, giải nén toàn bộ gói rồi mở **CHOI_V50.cmd** ở cạnh thư mục Judgement-V50. Chọn Solo → Cổ điển → Bắt đầu. Giữ cửa sổ máy chủ mở khi chơi và nhấn Ctrl+C khi muốn dừng.

Để chơi cùng mạng, mở **CHOI_LAN_V50.cmd** trên một máy. Các máy khác dùng địa chỉ LAN mà cửa sổ đó in ra. Vào cùng phòng, chọn phe, nhấn Sẵn sàng rồi để chủ phòng bắt đầu. Dùng cùng phiên bản. Nút Online cần máy chủ có thể truy cập từ các máy cùng chơi. Gói này không triển khai máy chủ Internet.

Mỗi bản tích hợp các thay đổi của những bản trước. Trình duyệt phân biệt bản lưu theo địa chỉ và cổng. Dùng lại đúng địa chỉ để tiếp tục trận. Cổng mặc định của trình mở là 2024.

[V47–V50 · Vinh danh, điểm mùa và tài khoản](VINH_DANH_V50.md)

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

## Phạm vi

Đây là bản chuyển thể từ dữ liệu có trong dự án. Một số kỹ năng, hiệu ứng, mô hình và chỉ số vẫn được mô phỏng. Những trường không có giá trị ghi đè trong dữ liệu có thể dùng giá trị dự phòng, ví dụ giá sror. Tài liệu về V19 bên dưới dùng để đối chiếu. Các lệnh mở phiên bản này nằm ở phần đầu.

## Kiểm tra lại

Chạy CHOI_V50.cmd --check để kiểm tra HTTP. Trong thư mục Judgement-V50, chạy node --test --test-concurrency=2 tests/*.test.mjs với Node.js 24. Kiểm thử trình duyệt trong qa cần Playwright, Chromium và pngjs.

---

# DDay Judgement 19.9b · V19

## Cổ điển 19.9b

Mở **CHOI_V50.cmd** ở thư mục cha, chọn **Solo → Cổ điển** và bắt đầu trận mới. Có thể chọn cùng bộ luật khi tạo phòng LAN. Trận cũ giữ các đơn vị và tài nguyên đã lưu, nên bố trí trụ và chỉ số của trận cũ có thể khác.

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

Trên máy Windows của dự án, mở [CHOI_V50.cmd](../CHOI_V50.cmd) để chơi Solo. Mở [CHOI_LAN_V50.cmd](../CHOI_LAN_V50.cmd) trên từng PC muốn chơi cùng mạng nội bộ. Giữ cửa sổ máy chủ mở suốt trận. Nếu trình duyệt không tự mở, dùng địa chỉ in trong cửa sổ. Bản V8 và bản đồ gốc vẫn giữ riêng.

Để thử nhanh, chọn **Solo → Đấu nhanh → Ánh Sáng → 1v1 → Bắt đầu**. Chọn **3v3** để đánh cùng hai Bot. Mục tiêu là phá nhà chính của phe kia. Nhấp đất để di chuyển, nhấp địch để tấn công. Nhấn **Q W E R** để chọn chiêu, **B** để mở cửa hàng và **Esc** để mở menu. Khi lưu và tiếp tục trận Solo, hãy dùng cùng trình duyệt, địa chỉ và cổng.

Trình khởi chạy dùng Node.js đi kèm thư mục V8 nếu có. Khi tách thư mục V19 khỏi dự án, cần có Node.js 24 và thư viện ws trong node_modules. Cổng ưu tiên là 2024, sau đó 2034 hoặc một cổng còn trống.

- **Solo.** Chọn phe, số lượng mỗi đội, tướng và độ khó. Bạn điều khiển một tướng. Bot lấp các ô còn lại. Chọn **Bot đấu Bot** nếu muốn xem cả hai đội tự đánh.
- **LAN trên PC** — Mở **CHOI_LAN_V50.cmd** trên các máy cùng mạng. Một người bấm **Tạo phòng**. Trên các máy còn lại, bấm **Tham gia** cạnh tên chủ phòng. Máy chủ tự xếp đội. Có thể đổi phe hoặc tướng rồi bấm **Sẵn sàng** để chủ phòng bắt đầu.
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

![Cảnh báo khi đã đủ 14 quân](qa/results/limit46-after-14.png)
