# Job 5 — Trợ lý UIT Discovery

Nhánh `job5-chatbot` bổ sung trợ lý Gemini vào bảy trang của bản Job 4. Mục tiêu của thành viên là chạy được chatbot trên máy mình, kiểm tra một hội thoại có dùng dữ liệu thật và đề xuất cải tiến khi thấy vấn đề cụ thể.

## 1. Lấy đúng phiên bản

Nếu chưa có repo, mở PowerShell và chạy:

```powershell
git clone --branch job5-chatbot https://github.com/liem-2006/ie104.git
cd ie104
```

Nếu đã clone **repo của nhóm**, mở terminal tại thư mục repo có cây làm việc sạch rồi chạy `git fetch origin`, `git switch job5-chatbot` và `git pull --ff-only`.

## 2. Cài khóa Gemini và chạy local

1. Kiểm tra `node --version`. Nếu máy chưa có Node, cài Node.js 22 trở lên rồi mở lại PowerShell. Server dùng các module tích hợp sẵn.
2. Mỗi thành viên tạo khóa riêng cho project có quyền dùng Gemini. Quota và chi phí, nếu có, thuộc project của khóa đó. [Quản lý khóa Google AI Studio](https://aistudio.google.com/apikey)
3. Tại thư mục chứa `demo/`, chạy đoạn sau. Dán khóa khi PowerShell hỏi. Khóa chỉ được truyền cho tiến trình qua biến môi trường. Giữ khóa ngoài mã nguồn, ảnh minh chứng và PR.

```powershell
$geminiSecret = Read-Host 'Nhap Gemini API key cua ban' -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', $geminiSecret).Password
Remove-Variable geminiSecret
node demo/server.mjs
```

4. Giữ terminal đang chạy và mở **http://127.0.0.1:4173/topics/**. Bấm **Hỏi trợ lý**. Live Server phục vụ giao diện tĩnh, còn thao tác gửi câu hỏi cần server Node ở bước 3.
5. Dừng bằng Ctrl+C. Chạy `Remove-Item Env:GEMINI_API_KEY` để xóa khóa khỏi phiên PowerShell.

**Nếu chat chưa trả lời:** mở **http://127.0.0.1:4173/api/chat**. Nếu thấy `available: false`, dừng server, nhập khóa ở đúng terminal và khởi động lại. Giá trị `true` xác nhận server đã đọc khóa. Gửi một câu hỏi để kiểm tra model và quota thật. Nếu model mặc định không khả dụng, đặt `$env:GEMINI_MODEL` thành mã model văn bản mà project được dùng rồi khởi động lại. Lỗi 429 liên quan đến giới hạn lượt gọi. Nếu cổng 4173 đang bận, đặt `$env:DEMO_PORT = '4180'` trước khi chạy và mở cổng 4180.

## 3. Những thay đổi cần biết

| Phần | Hành vi hiện tại | Nơi đọc code |
|---|---|---|
| Hội thoại | Một trợ lý dùng chung toàn site. Chat giữ lịch sử, bản nháp và trạng thái mở khi chuyển trang, Back hoặc tải lại trong cùng tab. Desktop có thể mở rộng, mobile dùng toàn màn hình. | [Widget và trạng thái phiên](assets/js/chat.js) · [CSS responsive](assets/css/chat.css) |
| Trả lời theo dữ liệu | Server tìm bản ghi phù hợp trong JSON đề tài, giảng viên và môn học, gửi ngữ cảnh tới Gemini rồi đối chiếu tham chiếu trả về. Khi gặp lỗi, giao diện giữ câu hỏi để thử lại. | [Tra cứu dữ liệu](demo/grounding.mjs) · [API và system prompt](demo/server.mjs) |
| Liên kết roadmap | Nút **Xem trên sơ đồ** thu gọn chat, mở các nhánh cha và đưa focus tới đúng mục kiến thức. | [Trang chi tiết](assets/js/topic-detail.js) |

## 4. Tự kiểm tra và gửi cải tiến

1. Ở **Khám phá**, hỏi “Em đã học CS114. Có đề tài nào phù hợp?”. Mở một đề tài được gợi ý và đối chiếu căn cứ với roadmap.
2. Hỏi tiếp “Với môn em vừa nói, em nên bắt đầu từ đâu trong đề tài này?”. Kiểm tra bot dùng đúng môn và đúng đề tài đang xem. Nếu có liên kết tới node, thử **Xem trên sơ đồ** rồi mở lại hội thoại.
3. Khi đề xuất nâng cấp, ghi rõ trang, câu hỏi hoặc thao tác tái hiện, kết quả hiện tại và điều muốn cải thiện. Với lỗi giao diện, kèm ảnh cùng kích thước màn hình và theme.
4. Nếu sửa code, tạo nhánh riêng trên fork từ bản `liem-2006/ie104:job5-chatbot` mới nhất. Dùng HTML/CSS/JS thuần theo quy chuẩn IE104. Mở PR từ nhánh cá nhân vào **`liem-2006/ie104` → `job5-chatbot`**, ghi cách đã kiểm tra để nhóm trưởng duyệt.
