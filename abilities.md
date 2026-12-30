# V19 · Chỉ số và kỹ năng

Xem [bảng 78 tướng](CHI_SO_TUONG_V19.md) để tra chỉ số ở cấp 1 và 100. Trong thư mục Judgement-V19, chạy `python -B tools/ability_build.py` để tạo `public/abilityData.js` và `public/heroData19.js` từ bảng gốc tại `../Judgement/source`, bộ đọc tại `../Judgement/tools` và dữ liệu kế thừa trong `tools/heroParents19.json`. Chạy `node tools/hero_report19.mjs` để làm mới bảng tra. Game đã kèm dữ liệu và không cần Python khi chạy.

## Nguồn dữ liệu

- 78 tướng có 312 ô kỹ năng ứng với 263 mã khác nhau. Thứ tự bốn ô theo bản web. Các mã dùng chung cùng trỏ về một bộ thông số.
- `attributes` ghi chỉ số chính, STR/AGI/INT, ba mức tăng mỗi cấp, mặt nạ nguồn và mã tướng gốc. Có 315 trường do map đặt trực tiếp và 231 trường kế thừa từ UnitBalance.slk của Warcraft III 1.29.2, bộ Custom_V1. Mỗi tướng tùy biến lấy dữ liệu từ dòng gốc trước khi áp các chỉnh sửa riêng của map. File `tools/read_hero_parents.py` nhận thư mục Warcraft và đường dẫn StormLib.dll để tái tạo bảng kế thừa. Công cụ kiểm tra các file nguồn đã giải nén với JDay199b.w3x trước khi ghi dữ liệu.
- `spells` giữ mã gốc và các trường số theo cấp trong war3map.w3a. Ô trống là giá trị kế thừa. Game dùng các trường phù hợp như sát thương, số lính, số bóng, diện tích, tỉ lệ chí mạng, thời gian choáng và máu cộng thêm.
- `combat` chứa chỉ số nền và vũ khí từ war3map.w3u, UnitBalance.slk và UnitWeapons.slk. Trong phần hằng số, war3mapMisc.txt được ưu tiên hơn Units/MiscGame.txt. Tướng bắt đầu cấp 1, tối đa 100. Mỗi thuộc tính cộng phần nguyên của (cấp − 1) × mức tăng. Mỗi STR thêm 25 HP, mỗi INT thêm 15 MP. Giáp bằng giáp nền − 2 + 0,12 × AGI. Mỗi AGI thêm 2% tốc đánh và 0,01 tốc chạy. Sát thương đánh thường gồm sát thương nền, chỉ số chính và kết quả gieo xúc xắc theo vũ khí. Mô phỏng dùng sát thương trung bình để ước tính khi chọn mục tiêu.
- Hệ số nhận kinh nghiệm theo giai đoạn dùng cho Cổ điển, Bot đấu Bot và Ngẫu nhiên. XP cần để lên cấp tiếp theo là 200 + 100 × (cấp − 1). Khi chuyển bản lưu Solo cũ, game giữ cấp, tỉ lệ kinh nghiệm, máu và mana, sau đó tính lại trang bị và hiệu ứng biến hình. Nguồn XP định kỳ, XP diệt lính, hồi phục trong căn cứ, trang bị và các hiệu ứng kỹ năng vẫn theo mô phỏng V19.

## Các điều chỉnh cho mô phỏng web

Kỹ năng có mô tả tiếng Việt và cơ chế riêng theo nhóm. Thời gian hồi, năng lượng, tầm ngắm, số cấp nâng, thời lượng, sát thương, các hiệu ứng có điều chỉnh để phù hợp trận web. Các nhóm dùng chung logic đạn, hình quạt, sóng, triệu hồi, dịch chuyển, biến hình, nội tại hoặc hiệu ứng từng nhịp. Mô phỏng không chạy toàn bộ trigger JASS.

- Một số chiêu đổi loại so với V8 theo mô tả map, ví dụ Tái sinh tự kích hoạt, Kiếm khí đánh thẳng và Biến hình nhận máu tạm thời. Sau khi chuẩn hóa có 272 ô chủ động kể cả kích hoạt hào quang và 40 ô nội tại.
- Tối đa 14 quân triệu hồi đang sống cho mỗi tướng. Bóng dùng hình tướng. Linh thú và trụ dùng các mẫu quân có sẵn làm hình thay thế. Chiêu gọi xác có thể tạo linh hồn khi không có xác.
- Ẩn thân giúp tránh đánh thường. Các dạng bay vẫn di chuyển trên phần đất đi được. Trói dùng trạng thái choáng. Tự hủy đổi một phần máu lấy vụ nổ. Liên kết tạo khiên cho hai đồng minh. Hào quang tăng tốc mượn cơ chế cường hóa ngắn của game. Thời gian chờ Tái sinh trong mô phỏng là 75 giây.
- Mọi đợt sát thương, hồi máu, hiệu ứng tạm thời và lượt thử xác suất nằm trong trạng thái JSON và dùng thời gian trận đấu.

Chạy `node --test tests/abilities.test.mjs tests/roster.test.mjs` để kiểm tra dữ liệu, cấp tướng, kỹ năng từng cấp, lưu và nạp hiệu ứng, hoàn chỉ số biến hình, câm lặng, khiên năng lượng và giới hạn bóng. Các bài thử mô phỏng không xác nhận mô hình hay hoạt ảnh trên thiết bị thật.
