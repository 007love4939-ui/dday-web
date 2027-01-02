# V19 · Các đợt lính và Ngày phán xét

Bản đối chiếu dùng tệp ../Judgement/source/map.j đã trích từ JDay199b.w3x của người chơi. Các dòng 7407–7951 mô tả phần lớn hành động theo thời gian, 9984–10880 mô tả lính từng đường, 13700–13914 khai báo thời điểm và các sự kiện phá doanh trại. Mốc dưới đây tính theo giây trong trận Cổ điển. Trận kết thúc ngay khi một nhà chính bị phá, nên một trận ngắn có thể kết thúc trước khi Judge xuất hiện.

| Giây | Sự kiện |
| --- | --- |
| 15, 70, 120 | Ba đợt lính đặc biệt mở màn |
| Từ 60, mỗi 20 giây | Lính thường luân phiên theo bảy nhịp. Nhịp bốn có viện binh sau ba giây. Nhịp bảy nghỉ |
| 200, 400 | Hai đợt đại bác |
| 350, 500, 700 | Ba đợt viện binh |
| 855, 860 | Nâng cấp ba bậc vũ khí cho quân có Rhme hoặc Rume, chuyển dần sang lính tinh nhuệ, hai chỉ huy ra đường giữa |
| 900, 1100, 1300 | Lính mạnh hơn, Cenarius và Magtheridon (Cổ điển), viện binh cuối chặng đầu |
| 1500, 1515 | Cảnh báo rồi xuất hiện 30 quân trung lập chia làm sáu nhóm tấn công hai phe |
| 1725, 1755 | Báo trước, sau đó có Long điện và lính rồng theo chu kỳ |
| 1800, 1805, 1815 | Cảnh báo, tăng 30% máu cho lính và công trình hai phe, 18 người đá tấn công |
| 2150, 2172, 2177 | Báo trước, chấn động, Judge xuất hiện tại cầu giữa |
| 2300, 2500 | Quân tinh nhuệ ba đường và phó tướng đường giữa |
| 2355 | Nhân đôi thưởng hạ tướng và gỡ lá chắn bốn trại lính. Mất trại sẽ mất lính thường ở đường đó |
| 2600 | Sky Tear xuất hiện. Trong Cổ điển, mưa sao băng gây 500 sát thương phép mỗi 10 giây trong phạm vi 10.000, công trình nhận một nửa trước khi tính giảm sát thương |
| 2700, 3000 | Viện binh trên không |

## Quân và công trình trong Cổ điển

Mỗi phe có 59 trụ phòng thủ, hai trại lính và một nhà chính. Cửa hàng bất tử và chòi trống được loại khỏi danh sách trụ. Một số trụ ở trên vách đá. Quân cận chiến tự chọn mục tiêu khác khi không thể áp sát. Dùng quân đánh xa hoặc đại bác để phá các trụ này.

| Đơn vị | Máu gốc | Giáp | Tầm đánh | Khoảng cách giữa hai đòn |
| --- | ---: | ---: | ---: | ---: |
| Trụ hgtw và owtw | 600 | 5 | 700 | 0,9 giây |
| Nhà chính | 15.000 | 40 | 800 | 0,8 giây |
| Judge | 40.000 | 80 | 300 | 1,2 giây |

Mỗi cờ và lần tăng máu ở giây 1805 cộng thêm 30% máu gốc của lính phe và công trình. Quân đang sống giữ tỷ lệ máu hiện tại. Ví dụ, nhà chính còn 7.500 trên 15.000 máu sẽ còn 9.750 trên 19.500 sau cờ đầu tiên. Quân do tướng thuê và quân trung lập nằm ngoài cơ chế này.

Sát thương phụ thuộc loại đòn đánh và loại giáp. Trước khi trừ giáp, đòn tướng gây 50% sát thương lên công trình, đòn công thành gây 150%. Judge miễn sát thương phép, có địa chấn, sét dây chuyền và trói lính. Judge biến mất sau sáu phút nếu vẫn sống.

### Nguồn dữ liệu và giới hạn

Tệp `public/classicUnits19.js` chứa chỉ số chiến đấu, vị trí trụ và hệ số sát thương. Công cụ `tools/classic_units19.py` đọc dữ liệu TFT Custom_V1, áp dụng thay đổi từ JDay199b và đối chiếu mã kịch bản với bản đã trích xuất. Có thể chạy lại trên Windows với Python, thư mục Warcraft chứa War3x.mpq và đường dẫn StormLib.dll. Máy chơi game chỉ cần tệp JavaScript đã tạo.

Một số nhịp có số lượng lính khác bản gốc. Đường đi, cơ chế tìm mục tiêu, thời điểm dùng phép, hồi máu theo giây và thời gian tồn tại của một số đơn vị được mô phỏng trong bộ máy của trò chơi. Một số trụ và lính tinh nhuệ dùng chung mô hình hiển thị dù có chỉ số riêng. Các phép đặc biệt của mọi loại lính và trụ chưa được mô phỏng đầy đủ. Các chế độ khác giữ cách cân bằng riêng. Đấu nhanh rút thời gian sự kiện còn khoảng một phần tư, với lính thường mỗi 12 giây. Chế độ tùy chỉnh chỉ thay khoảng cách giữa các đợt thường. Chế độ luyện tập tắt sự kiện.

**Sinh tồn.** Giữ nhà chính Ánh Sáng trước các đợt tấn công Bóng Tối. Các đợt mở rộng từ một lên ba đường, xuất hiện sau mỗi 12–23 giây. Cứ năm đợt xuất hiện một thủ lĩnh, cứ 15 đợt có Judge. Dọn hết một đợt nhận 120 vàng và hai gỗ cho mỗi tướng đồng đội. Các đợt tiếp tục đến khi nhà chính bị phá.

**Kiểm tra.** Chạy `node --test tests/classicUnits19.test.mjs tests/events19.test.mjs` từ thư mục Judgement-V19. Các bài kiểm tra đối chiếu trụ, quân, hệ số sát thương, cờ, Judge và Sky Tear. Bài kiểm tra lịch sự kiện tua qua từng mốc và loại bỏ lính sau khi kiểm tra. Dùng `node qa/stress19.mjs --help` để xem công cụ chạy trận liên tục. Mô hình bổ sung được dựng bằng `tools/events-assets.py` và công cụ của V8 từ kho tệp WC3 mà người chơi cung cấp.

## Triệu hồi chỉ huy trong chế độ Cổ điển V50

| Đồng hồ trận | Sự kiện |
| --- | --- |
| 14:20 | Cenarius và Magtheridon ra đường giữa. |
| 18:20 | Mỗi phe có thêm một tướng cùng loại ở mỗi đường. |
| 30:00 | Đếm ngược 120 giây. Hai vùng triệu hồi hiện trên mặt đất và bản đồ nhỏ. |
| 32:00 | Camera hướng về vùng triệu hồi của phe mình. Kéo bản đồ để lấy lại quyền điều khiển. |
| 32:02 | Cả hai vùng phát nổ. Mọi đơn vị còn sống có tâm nằm trong vùng, kể cả tướng và trụ của hai phe, đều bị hạ. Uther và Tichondrius cấp 20 xuất hiện sau vụ nổ. |
| 32:12 | Chỉ huy còn sống tiến theo đường giữa về căn cứ địch và giao chiến trên đường đi. |

Hai chỉ huy mới có kích thước gấp ba lần mẫu gốc. Họ tách biệt với hai tướng cấp 25 canh suối. Chỉ huy triệu hồi không mang ngọc phát hiện tàng hình hoặc trang bị của tướng canh suối.

| Mục tiêu | Vàng khi kết liễu | Gỗ | Điểm cá nhân | Kinh nghiệm cơ bản |
| --- | ---: | ---: | ---: | ---: |
| Cenarius hoặc Magtheridon | 2.008–2.024 | 1 | 5 | 800 |
| Uther hoặc Tichondrius triệu hồi | 5.008–5.024 | 1 | 5 | 1.800 |

Người kết liễu hoặc chủ của lính triệu hồi nhận vàng, gỗ và điểm. Kinh nghiệm chia đều cho tướng đồng đội còn sống, chưa đạt cấp tối đa, trong bán kính 1.200. Hệ số kinh nghiệm từng giai đoạn áp dụng sau khi chia. Điểm hiển thị trong bảng điểm của trận. Hạ tướng sự kiện không tăng số mạng PvP, không tính First Blood và không nhận thêm tiền thưởng hạ người chơi.

V50 dùng lại mô hình và hiệu ứng có sẵn trong dự án. Độ sâu hố được giới hạn để mặt biển không che mô hình. Khi bật chế độ giảm chuyển động của hệ thống, camera bỏ qua cảnh chuyển hướng và rung. Bản lưu cũ đã qua 32:02 sẽ bỏ qua sự kiện để tránh phá trụ hồi tố.

Các mốc dựa trên GLaser, DLaser, LightCommander, DarkCommander và DDay_start3 trong bản đồ JDay199b. Chạy `node --test tests/ritual50.test.mjs` để kiểm tra các mốc và tiền thưởng. Hai bài kiểm tra trình duyệt `node qa/ritual50.mjs` và `node qa/ritualHud50.mjs` tạo ảnh trong `qa/results` bằng trạng thái thử nghiệm tua đến sự kiện.
