# Job 5 — Trợ lý UIT Discovery

Nhánh `job5-chatbot` (đã đồng bộ làm `main`) tích hợp và nâng cấp trợ lý Gemini vào toàn bộ 7 trang của UIT Discovery. Mục tiêu của thành viên là chạy được chatbot trên máy mình, kiểm tra các luồng hội thoại bám sát dữ liệu thật, xếp hạng toàn site và đề xuất cải tiến nếu phát sinh vấn đề.

## 1. Lấy đúng phiên bản

Nếu chưa có repo, mở PowerShell và chạy:

```powershell
git clone https://github.com/liem-2006/ie104.git
cd ie104
```

Nếu đã clone **repo của nhóm**, mở terminal tại thư mục repo có cây làm việc sạch rồi chạy `git fetch origin`, `git switch main` (hoặc `git switch job5-chatbot`) và `git pull --ff-only`.

## 2. Gắn API key Gemini và chạy local

1. Kiểm tra `node --version` (cần Node.js `20+`, khuyến nghị `22+`). Server chạy hoàn toàn bằng các module tích hợp sẵn của Node, không cần `npm install`.
2. Tạo hoặc lấy Gemini API key cá nhân tại [Google AI Studio](https://aistudio.google.com/apikey). Quota và chi phí (nếu có) thuộc project chứa khóa đó.
3. **Gắn khóa qua biến môi trường `GEMINI_API_KEY`** (server tự động đọc biến này khi khởi động — tuyệt đối không dán khóa trực tiếp vào code, ảnh minh chứng hay PR):
   - **Cách A — Gắn tạm trong terminal hiện tại** (tự xóa khi đóng terminal):
     - *PowerShell (Windows):* `$env:GEMINI_API_KEY = "<khóa_của_bạn>"`
     - *Bash / Zsh (macOS, Linux, Git Bash):* `export GEMINI_API_KEY="<khóa_của_bạn>"`
   - **Cách B — Lưu sẵn ở biến môi trường người dùng** (dùng cho nhiều lần chạy):
     - *Windows:* Thêm biến `GEMINI_API_KEY` vào **User Environment Variables** của hệ điều hành (hoặc chạy `[Environment]::SetEnvironmentVariable("GEMINI_API_KEY", "<khóa_của_bạn>", "User")`), sau đó mở lại terminal.
     - *macOS / Linux:* Thêm `export GEMINI_API_KEY="<khóa_của_bạn>"` vào file cấu hình shell cá nhân (`~/.zshrc` hoặc `~/.bashrc`).
4. Mở terminal tại **thư mục gốc repo** (nơi chứa `demo/`) và chạy:

```bash
node demo/server.mjs
```

5. Mở đúng **địa chỉ local được in ra trong terminal** (mặc định là `http://127.0.0.1:4173`, thay đổi được qua biến `DEMO_PORT`; model đổi qua `GEMINI_MODEL`) trên trình duyệt rồi bấm **Hỏi trợ lý**. Nhấn `Ctrl+C` khi muốn tắt server.

**Kiểm tra nhanh khi chat chưa trả lời:** truy cập `<địa_chỉ_server>/api/chat`. Nếu `available: false`, nghĩa là tiến trình chạy server chưa nhận được biến `GEMINI_API_KEY` — hãy gắn biến ở đúng terminal rồi khởi động lại server. Trường `rateLimit` cho biết số lượt còn lại trong cửa sổ 10 phút; mã `429` báo hết lượt tạm thời hoặc hết quota trên Google AI Studio.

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
