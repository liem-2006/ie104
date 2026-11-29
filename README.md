# IE104 — UIT Discovery

**Phiên bản hiện tại trên `main` (`job5-chatbot`).** Thành viên đọc [hướng dẫn chạy và tự kiểm tra Trợ lý UIT Discovery](JOB-5.md) để nắm các nâng cấp chatbot Gemini, giao diện Sáng/Tối và cách tra cứu dữ liệu toàn site.

Website giúp sinh viên UIT khám phá `37` chủ đề nghiên cứu (`3` nhóm), xem lộ trình kiến thức nền (`234` node), tra cứu `78` học phần gợi ý, `16` hồ sơ giảng viên hướng dẫn và hỏi đáp trực tiếp với **Trợ lý UIT Discovery** trên toàn bộ 7 trang. Toàn bộ giao diện viết bằng HTML5, CSS3 và Vanilla JavaScript thuần theo quy chuẩn IE104.

## Chạy website & Chatbot local

1. **Chỉ xem giao diện tĩnh:** Mở thư mục gốc repo bằng Live Server (hoặc HTTP static server tương đương) và truy cập `index.html`. Không mở trực tiếp bằng `file://` vì ES modules và `fetch` JSON cần HTTP.
2. **Chạy kèm Chatbot Gemini:** Gắn biến môi trường `GEMINI_API_KEY` (tạm thời trong phiên terminal hoặc biến môi trường người dùng) rồi chạy `node demo/server.mjs` tại thư mục gốc repo — xem chi tiết từng bước tại [JOB-5.md](JOB-5.md).

## Cấu trúc đang chạy

| Thành phần | Vai trò |
|---|---|
| `index.html` | Trang chủ UIT Discovery |
| `topics/` và `topics/detail/` | Khám phá 37 chủ đề và sơ đồ kiến thức nền |
| `courses/` | Tra cứu 78 môn học theo 3 tầng kiến thức |
| `lecturers/` và `lecturers/detail/` | Danh bạ và 16 hồ sơ giảng viên hướng dẫn |
| `about/` | Giới thiệu đồ án IE104, giảng viên hướng dẫn và nhóm thực hiện |
| `assets/css/` | Reset, token Sáng/Tối dùng chung và CSS scoped từng trang + `chat.css` |
| `assets/js/` | Module JS dùng chung (`data.js`, `theme.js`, `chat.js`) và logic từng trang |
| `data/` | `research-data.json`, `lecturers.json`, `courses.json` |
| `demo/` | Máy chủ relay cục bộ (`server.mjs`) và lập chỉ mục/catalog (`grounding.mjs`) |
| `JOB-5.md` | Hướng dẫn chạy chatbot, tổng hợp thay đổi Job 5 và checklist kiểm tra |
| `idea/` | Hợp đồng dữ liệu, kế hoạch tích hợp và quy chuẩn dự án |

## Đọc thêm

- [Hướng dẫn Job 5 — Trợ lý UIT Discovery](JOB-5.md)
- [Quy chuẩn code IE104](AGENTS.md) · [Hướng dẫn đóng góp](CONTRIBUTING.md) · [Quyết định hiện hành](idea/README.md)
