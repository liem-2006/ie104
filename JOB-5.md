# Job 5 — Trợ lý UIT Discovery

Nhánh `job5-chatbot` (đã đồng bộ làm `main`) tích hợp và nâng cấp trợ lý Gemini vào toàn bộ 7 trang của UIT Discovery. Mục tiêu của thành viên là chạy được chatbot trên máy mình, kiểm tra các luồng hội thoại bám sát dữ liệu thật, xếp hạng toàn site và đề xuất cải tiến nếu phát sinh vấn đề.

## 1. Lấy đúng phiên bản

Nếu chưa có repo, mở PowerShell và chạy:

```powershell
git clone https://github.com/liem-2006/ie104.git
cd ie104
```

Nếu đã clone **repo của nhóm**, mở terminal tại thư mục repo có cây làm việc sạch rồi chạy `git fetch origin`, `git switch main` (hoặc `git switch job5-chatbot`) và `git pull --ff-only`.

## 2. Cài khóa Gemini và chạy local

1. Kiểm tra `node --version`. Nếu máy chưa có Node, cài Node.js 22 trở lên rồi mở lại PowerShell. Server dùng các module tích hợp sẵn.
2. Mỗi thành viên tạo khóa riêng cho project có quyền dùng Gemini. Quota và chi phí, nếu có, thuộc project của khóa đó. [Quản lý khóa Google AI Studio](https://aistudio.google.com/apikey)
3. Tại thư mục gốc repo chứa `demo/`, chạy đoạn sau. Dán khóa khi PowerShell hỏi. Khóa chỉ được truyền qua biến môi trường (hoặc lưu ở biến môi trường User của Windows). Giữ khóa ngoài mã nguồn, `.env` không commit, ảnh minh chứng và PR.

```powershell
$geminiSecret = Read-Host 'Nhap Gemini API key cua ban' -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $geminiSecret).Password
Remove-Variable geminiSecret
node demo/server.mjs
```

4. Giữ terminal đang chạy và mở **http://127.0.0.1:4173/** (hoặc `/topics/`). Bấm **Hỏi trợ lý**. Giao diện tĩnh cần server Node ở bước 3 để gọi `/api/chat`.
5. Dừng bằng `Ctrl+C`. Chạy `Remove-Item Env:GEMINI_API_KEY` nếu muốn xóa khóa khỏi phiên PowerShell hiện tại.

**Nếu chat chưa trả lời:** mở **http://127.0.0.1:4173/api/chat**. Kiểm tra `available: true` và trường `rateLimit` (`remaining`/`limit`/`resetSeconds`). Nếu `available: false`, nhập khóa ở đúng terminal rồi khởi động lại. Có thể đặt `$env:GEMINI_MODEL` nếu project dùng model khác, hoặc `$env:DEMO_PORT = '4180'` nếu cổng 4173 đang bận.

## 3. Những thay đổi hiện tại sau nâng cấp

| Phần | Hành vi hiện tại | Nơi đọc code |
|---|---|---|
| Hội thoại & UI/UX | Trợ lý dùng chung trên cả 7 trang, giữ lịch sử, bản nháp và trạng thái mở trong tab; gắn sớm trạng thái dock từ `<head>` (`>= 1200px`) để tránh giật bố cục. Hỗ trợ dock `360px` (`1200–1439px`) / `400px` (`>= 1440px`) tách thanh cuộn riêng, modal drawer (`768–1199px`), fullscreen bám `visualViewport` (`<= 767px`, `input` `16px` chống auto-zoom iOS). Hỗ trợ Dark mode (`data-theme="dark"` và `prefers-color-scheme: dark`). | [Widget chat](assets/js/chat.js) · [CSS chat](assets/css/chat.css) · [Pre-paint theme](assets/js/theme.js) |
| Tiện ích & kiểm soát luồng | Thẻ chào phạm vi hỗ trợ, chip nguồn đối chiếu `44px` (`Sơ đồ`, `Đề tài`, `GV`, `Môn`, `Trang`), thẻ **Hỏi tiếp gợi ý** (`followUps`), nút **Dừng** khi đang chờ (hoàn trả câu hỏi nếu hủy hoặc chuyển trang), nút ghost **Sao chép** / **Sửa**, nút nổi **↓ Mới nhất**, hiển thị hạn mức `Còn X/10 lượt` và đếm ngược `Retry-After` khi gặp `429`. | [Widget chat](assets/js/chat.js) · [CSS chung](assets/css/style.css) |
| Ngữ cảnh & liên kết trang | Hiển thị nhãn tự nhiên theo trang (`Trang chủ · UIT Discovery`, `Khám phá · ...`, tên môn học, giảng viên, đề tài) và dải phân tách khi chuyển trang giữa chừng. Bấm chip **Sơ đồ** sẽ thu gọn chat modal/mobile, bung nhánh cha, tô sáng và focus đúng node; bật/tắt dock tự căn lại kích thước sơ đồ. | [Chi tiết đề tài](assets/js/topic-detail.js) · [Môn học](assets/js/courses.js) · [Khám phá](assets/js/topics.js) |
| Dữ liệu toàn site & Prompt | Luôn gửi kèm `siteCatalog` (đủ 3 nhóm, 16 giảng viên kèm `hIndex`/`citations`/`publications`, 37 đề tài, 78 môn học và thông tin `/about/`). Nhận diện câu hỏi xếp hạng để nạp đủ `16/16` giảng viên vào `sources`; tách stop words có dấu để giữ nguyên `AI`, `Học máy`, `Bảo mật`, `Cơ sở dữ liệu`, `Đa phương tiện`; đọc thêm `profile.bio`, `researchAreas`, `labs`. System Prompt làm rõ chiều học `prerequisites (nhánh con) → node → ancestors (nhánh cha)` và trả thêm `followUps`. | [Tra cứu & Catalog](demo/grounding.mjs) · [API & System Prompt](demo/server.mjs) |

## 4. Tự kiểm tra và gửi cải tiến

1. Ở **Trang chủ** hoặc **Giảng viên**, hỏi *"Giảng viên nào có thành tích nghiên cứu đồ sộ nhất?"*. Kiểm tra câu trả lời đối chiếu đầy đủ số liệu (`PGS. TS. Nguyễn Lưu Thùy Ngân`, `PGS. TS. Phạm Văn Hậu`, `TS. Nguyễn Văn Kiệt`, …) kèm thẻ nguồn và 2 gợi ý hỏi tiếp.
2. Ở **Khám phá**, hỏi *"Em đã học CS114. Có đề tài nào phù hợp?"*. Bấm chip **Đề tài** hoặc **Sơ đồ** để chuyển trang và đối chiếu node được bung + tô sáng trên roadmap; kiểm tra nút **Dừng** khi hủy yêu cầu và nút **Sửa** / **Sao chép**.
3. Ở **Môn học**, mở chat rồi chuyển qua các môn khác nhau, kiểm tra thanh `Đang xem:` tự cập nhật theo mã & tên môn.
4. Nếu đề xuất sửa code, tạo nhánh riêng từ `main` (hoặc `job5-chatbot`) mới nhất, tuân thủ 100% HTML5/CSS3/Vanilla JS theo quy chuẩn IE104 và mở PR để nhóm trưởng duyệt.
