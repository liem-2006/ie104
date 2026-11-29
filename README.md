# IE104 — UIT Discovery

Website giúp sinh viên UIT khám phá `37` chủ đề nghiên cứu (`3` nhóm), xem lộ trình kiến thức nền (`234` node), tra cứu `78` học phần gợi ý, `16` hồ sơ giảng viên hướng dẫn và hỏi đáp trực tiếp với **Trợ lý UIT Discovery** trên toàn bộ 7 trang. Toàn bộ giao diện viết bằng HTML5, CSS3 và Vanilla JavaScript thuần theo quy chuẩn IE104.

## Chạy website & Chatbot local

Clone repo và mở terminal tại thư mục gốc.

1. **Chạy website tĩnh.** Mở thư mục gốc bằng Live Server rồi truy cập `index.html`, hoặc chạy `python -m http.server 8000` và mở `http://127.0.0.1:8000/`. ES modules và dữ liệu JSON cần được tải qua HTTP.
2. **Chạy website kèm Gemini.** Dùng Node.js 22 trở lên và tạo khóa cá nhân trong [Google AI Studio](https://aistudio.google.com/apikey). Đặt khóa cho phiên terminal hiện tại rồi khởi động server.

   ```powershell
   # PowerShell
   $env:GEMINI_API_KEY = "<khóa_của_bạn>"
   node demo/server.mjs
   ```

   ```bash
   # Bash hoặc Zsh
   export GEMINI_API_KEY="<khóa_của_bạn>"
   node demo/server.mjs
   ```

   Mở `http://127.0.0.1:4173/` hoặc địa chỉ được in trong terminal, sau đó bấm **Hỏi trợ lý**. Nếu `/api/chat` trả `available: false`, kiểm tra biến môi trường trong terminal chạy server rồi khởi động lại.

## Cấu trúc đang chạy

| Thành phần | Vai trò |
|---|---|
| `index.html` | Trang chủ UIT Discovery |
| `topics/` và `topics/detail/` | Khám phá 37 chủ đề và sơ đồ kiến thức nền |
| `courses/` | Tra cứu 78 môn học theo 3 tầng kiến thức |
| `lecturers/` và `lecturers/detail/` | Danh bạ và 16 hồ sơ giảng viên hướng dẫn |
| `about.html` | Giới thiệu đồ án, giảng viên hướng dẫn và nhóm thực hiện. URL cũ `about/` tự chuyển tiếp. |
| `css/` | Reset, token sáng/tối, CSS từng trang và chatbot |
| `js/` | Module dùng chung và JavaScript phía trình duyệt của từng trang |
| `images/` | Logo và tài nguyên hình ảnh của website |
| `data/` | `research-data.json`, `lecturers.json`, `courses.json` |
| `demo/` | Máy chủ relay cục bộ (`server.mjs`) và lập chỉ mục/catalog (`grounding.mjs`) |
| `idea/` | Hợp đồng dữ liệu, kế hoạch tích hợp và quy chuẩn dự án |
| `.gitignore` | Mẫu bỏ qua cấu hình môi trường, log, tệp tạm và thư mục phụ thuộc cục bộ |

## Đọc thêm

- [Quy chuẩn code IE104](AGENTS.md) · [Hướng dẫn đóng góp](CONTRIBUTING.md) · [Quyết định hiện hành](idea/README.md)
