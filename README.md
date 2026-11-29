# IE104 — UIT Discovery

**Job 5.** Thành viên đọc [hướng dẫn chạy chatbot Gemini và gửi đề xuất nâng cấp](JOB-5.md) để bắt đầu trên nhánh `job5-chatbot`.

Trên nhánh `job4-base`, đọc [các thay đổi Job 4](JOB-4.md) để biết phần tích hợp từ PR của Hải và các cập nhật sau đó.

## Bắt đầu Job 3 — ôn vấn đáp đồ án

Đọc bản tổng quan **job-history/job-3.md** do nhóm trưởng gửi riêng (chỉ local) trước: context ngắn, thứ tự đọc, phân công và đầu ra ôn tập. Task trong repo: [TV1](topics/detail/JOB-3.md), [TV2](lecturers/JOB-3.md), [TV3](topics/JOB-3.md). Sau đó đọc [kỹ thuật theo từng trang](idea/phan-tich-ky-thuat-theo-trang.md). Job 3 không yêu cầu thêm tính năng hoặc PR code. Bản học Job 3 được công bố trên `integration/job-3` và `main`; xem commit của nhánh trên GitHub để xác định phiên bản. Các hướng dẫn Job 2 dưới đây được giữ làm lịch sử quy trình phát triển, không phải lệnh bắt đầu sửa giao diện cho Job 3.

## Job 2 — kiểm tra chéo và nâng cấp giao diện

PR #4 đã merge. Nhánh [integration/job-2](https://github.com/liem-2006/ie104/tree/integration/job-2) là nền và nơi nhận PR Job 2; thành viên có thể bắt đầu từ nhánh này. Đọc bản ghi sửa chữa phần mình nhận trước khi sửa.

- **TV1:** [Chi tiết/roadmap](topics/detail/JOB-2.md), phần gốc TV2.
- **TV2:** [Danh bạ/hồ sơ](lecturers/JOB-2.md), phần gốc TV3.
- **TV3:** [Khám phá](topics/JOB-2.md), phần gốc TV1.
- Nhóm trưởng quản lý nền chung và tích hợp; một PR/người từ fork theo [CONTRIBUTING](CONTRIBUTING.md).
- IE104 quy định code/cấu trúc; IE106 định hướng thiết kế dễ dùng. Giữ style học thuật hiện tại, dữ liệu và logic.

Website giúp sinh viên khám phá chủ đề nghiên cứu, xem cây kiến thức nền và tìm giảng viên hướng dẫn. Phiên bản tích hợp dùng HTML5, CSS3, JavaScript thuần và JSON cục bộ; không có backend hoặc bước build.

Clone fork cá nhân, lấy upstream/integration/job-2 làm nền cho nhánh task riêng, push về fork và chọn base integration/job-2 khi mở PR. Xem hướng dẫn từng bước cho repo mới/có sẵn trong [CONTRIBUTING.md](CONTRIBUTING.md).

## Chạy website

1. Mở root repo bằng VS Code và chạy Live Server (hoặc HTTP static server tương đương).
2. Mở index.html để vào Khám phá hoặc Giảng viên.
3. Không mở bằng file:// vì ES module và fetch cần HTTP. Không cần npm install để chạy website.

### Demo chatbot Gemini trên máy

Dùng Node.js 20 trở lên. Sau khi thu hồi khóa cũ, nhập khóa mới trong PowerShell từ thư mục repo rồi chạy server.

```powershell
$geminiSecret = Read-Host 'Khóa Gemini mới' -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $geminiSecret).Password
Remove-Variable geminiSecret
node demo/server.mjs
```

Mở [UIT Discovery local](http://127.0.0.1:4173/) và chọn **Hỏi trợ lý**. Có thể đặt `GEMINI_MODEL` nếu dự án dùng model khác và `DEMO_PORT` nếu cổng 4173 đang bận. Sau khi dừng server bằng Ctrl+C, dùng `Remove-Item Env:GEMINI_API_KEY` để gỡ khóa khỏi phiên PowerShell.

- Thử hỏi “Em đã học CS114. Có đề tài nào phù hợp?” trên Khám phá. Mở một đề tài, hỏi tiếp “Em nên học nhánh nào trước?” rồi dùng **Xem trên sơ đồ**. Hội thoại, bản nháp và trạng thái mở được lưu trong tab. Nút hình bút **Hội thoại mới** dùng để xóa cuộc trò chuyện sau khi xác nhận.
- API demo chạy ở loopback. Trình duyệt gửi câu hỏi và ngữ cảnh tới server local. Server gửi các bản ghi liên quan và tối đa sáu lượt hội thoại gần nhất tới Gemini. Khóa được lấy từ môi trường của server.
- Máy chủ tĩnh phục vụ giao diện tra cứu từ JSON. Để gửi câu hỏi tới Gemini, mở địa chỉ của server Node ở trên.

Kiểm tra nhanh API khi server đang chạy bằng `Invoke-RestMethod http://127.0.0.1:4173/api/chat`. Trường `available` cho biết đã cấu hình khóa trong tiến trình. Để xác minh model và quota, gửi một câu hỏi thật trong giao diện.

**Trạng thái bàn giao local.** Nhánh `feature/chatbot-local` bắt đầu từ `f8a41f0`. Đã kiểm tra khởi tạo chat ở bảy trang, bố cục Edge tại mười chiều rộng từ 320 đến 1440px, khôi phục hội thoại khi chuyển trang và mở đúng node trên mobile với API mô phỏng. Axe không báo lỗi trong khung chat ở 375 và 1440px với hai theme. HTML kiểm tra bằng html-validate với quy tắc dấu tự đóng theo định dạng hiện có của repo. Các bước còn lại là thử hai lượt Gemini bằng khóa mới, kiểm tra bàn phím ảo trên điện thoại thật và rà lại zoom 200% cùng Lighthouse.

**Nâng cấp giao diện chat.** Mốc trước khi nâng cấp là `3fb6d24`. Header dùng biểu tượng có nhãn, các câu hỏi gợi ý nằm dưới header và nút Gửi gọi trực tiếp API. Chat phục hồi kích cỡ, hội thoại và bản nháp khi chuyển trang, tải lại hoặc dùng Back. Khi bấm **Xem trên sơ đồ**, chat thu gọn để đưa mục kiến thức vào tầm nhìn.

Đã kiểm tra trên Edge ở 320, 375, 820, 1280 và 1440px trong hai theme. Axe không báo lỗi trong khung chat ở các kích cỡ này. Đã thử lỗi thiếu khóa với server local và lỗi `429`, `504` cùng thao tác Thử lại bằng API mô phỏng. Ảnh trước và sau nằm trong thư mục `job-history/chatbot-preview` của workspace. Việc kiểm tra hai lượt Gemini thật cần khóa mới và quota khả dụng.

Có đủ 37 chủ đề thuộc 3 nhóm và 16 hồ sơ giảng viên. Giao diện tra cứu học thuật, sáng/tối. Tìm/lọc/sắp xếp hoạt động trên toàn bộ JSON rồi phân trang 12 chủ đề; đổi bộ lọc về trang 1. Khi mở một chủ đề, Roadmap hiển thị Sơ đồ và tự căn vừa phần cây đang hiển thị vào khung nhìn ở mọi kích thước màn hình. Khi chuyển sang Danh sách lần đầu sau khi tải chủ đề, tất cả nhánh đều thu gọn. Nút sáng/tối nằm trên header của mọi trang; lựa chọn được lưu bằng localStorage và đồng bộ giữa các tab. Khi chưa chọn, JavaScript mặc định giao diện sáng; CSS dự phòng khi tắt JavaScript theo hệ điều hành/trình duyệt. Email hiển thị dạng văn bản để đọc và sao chép; tên giảng viên và nút hồ sơ vẫn dẫn tới hồ sơ.

## Đọc trước khi nhận việc

- [Quyết định hiện hành](idea/README.md), [quy chuẩn code](AGENTS.md), [đóng góp](CONTRIBUTING.md).
- [Kế hoạch tích hợp và kết quả nghiệm thu](idea/ke-hoach-tich-hop-sua-loi.md): nguồn PR, hợp đồng URL, kiểm thử và giới hạn.
- Ghi nhận sửa chữa [TV1](topics/SUA-CHUA-TV1.md), [TV2](topics/detail/SUA-CHUA-TV2.md), [TV3](lecturers/SUA-CHUA-TV3.md).

Các JOB-1.md tại thư mục đích có phần Yêu cầu giao diện hiện hành ở đầu. Bản giao việc ban đầu được giữ trong phần Lịch sử để đối chiếu; giới hạn chỉ HTML/CSS, disabled filter và một trang mẫu đã được thay thế.

## Cấu trúc đang chạy

| Thành phần | Vai trò |
|---|---|
| index.html | Điểm vào tối giản |
| topics/ và topics/detail/ | Khám phá và chi tiết/roadmap |
| lecturers/ và lecturers/detail/ | Danh bạ và hồ sơ |
| assets/css/ | Reset, token/thành phần chung và CSS scoped từng trang |
| assets/js/data.js | JSON, URL, email và DOM dùng chung |
| assets/js/*.js | Logic từng trang |
| data/research-data.json | 3 nhóm, 37 chủ đề, cây keyword đệ quy |
| data/lecturers.json | 16 giảng viên và thông tin mở rộng tùy chọn |
| idea/ | Hợp đồng, kế hoạch, bối cảnh |
| saved/, about/ | Thư mục dự phòng, chưa có tính năng runtime |

Giữ data/ ở root, không chuyển sang assets/data/. Không thêm ID vào JSON. Link chủ đề dùng group/topic/email, link hồ sơ dùng email; tạo bằng module chung để chạy được cả dưới /ie104/.

## Kiểm thử và quyền quản lý

Giao diện ngày 12/11/2026 đã kiểm tra 37 chủ đề/16 hồ sơ, 50 tổ hợp responsive/theme và phân trang 12/12/12/1. HTML-Validate và axe không lỗi/vi phạm phát hiện trong phạm vi đã thử. Lighthouse mobile trung vị: Performance 94–100, ba nhóm còn lại 100. [Kết quả, ảnh và giới hạn W3C/Firefox/hosting](idea/ke-hoach-tich-hop-sua-loi.md#giao-dien-hoc-thuat). Kết quả tối ưu trước đó giữ làm lịch sử.

Nhánh bàn giao: integration/job-1-fixes. PR #1–#3 được giữ để đối chiếu; không merge chồng các PR gốc lên bản tích hợp. Chủ repo @liem-2006 duyệt và merge. Thành viên đóng góp qua fork/PR, không push vào repo chính. Không tự thay đổi bảo vệ main hoặc CODEOWNERS.
