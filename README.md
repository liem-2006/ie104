# UIT Discovery — Đồ án IE104

UIT Discovery hỗ trợ sinh viên tìm hướng nghiên cứu khoa học, xem kiến thức nền cần chuẩn bị và tìm hiểu giảng viên hướng dẫn. Website kết nối chủ đề nghiên cứu, cây kiến thức, học phần gợi ý và hồ sơ giảng viên để sinh viên có cơ sở lựa chọn trước khi bắt đầu.

Đồ án thuộc môn **IE104 — Internet và Công nghệ Web**, Trường Đại học Công nghệ Thông tin, ĐHQG-HCM. Giảng viên phụ trách là **ThS. Võ Tấn Khoa**.

| Thành viên | MSSV |
|---|---|
| Lê Sỹ Liêm | 24520951 |
| Vũ Đình Hải | 24520444 |
| Quách Tuấn Kiệt | 24520911 |
| Huỳnh Châu Kiệt | 24520899 |

Mã nguồn được lưu tại [GitHub của đồ án](https://github.com/liem-2006/ie104).

## 1. Chạy thử website

Tải mã nguồn và mở terminal tại thư mục chứa `index.html`. Các chức năng tra cứu đọc dữ liệu JSON qua HTTP và hoạt động độc lập với việc cấu hình chatbot.

Nếu máy đã cài Python 3, chạy

```sh
python -m http.server 8000
```

Mở [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Trên Windows, có thể dùng `py -3 -m http.server 8000` nếu Python được cài qua Python Launcher.

Cũng có thể mở thư mục bằng VS Code và chạy Live Server. Nếu đã có Node.js 22 trở lên, dùng `node demo/server.mjs` rồi mở [http://127.0.0.1:4173/](http://127.0.0.1:4173/).

Dùng trình duyệt hiện đại và bật JavaScript. Website cần HTTP để tải ES modules và JSON. Mở trực tiếp tệp bằng `file://` sẽ làm các chức năng tải dữ liệu thất bại.

## 2. Luồng trải nghiệm gợi ý

1. Từ trang chủ, chọn **Khám phá chủ đề**. Tìm theo tên đề tài hoặc giảng viên, thử bộ lọc nhóm và phân trang. Có thể mở lộ trình ngay trong thẻ chủ đề để xem tổng quan.
2. Chọn **Chi tiết** của một chủ đề. Mở/thu các nhánh, kéo, phóng to và căn vừa sơ đồ. Chọn một nút kiến thức để xem đầu ra kỳ vọng và môn học gợi ý khi có dữ liệu. Chuyển sang **Danh sách** để đọc nội dung theo từng nhánh. Keyword con biểu diễn kiến thức cần chuẩn bị trước keyword cha.
3. Chọn tên giảng viên để mở **Hồ sơ**. Xem thông tin nghiên cứu, phòng thí nghiệm và các chủ đề liên quan khi có dữ liệu. Trang **Giảng viên** hỗ trợ tìm kiếm và lọc danh bạ.
4. Vào **Môn học** để tra cứu học phần theo mã/tên và xem thông tin bổ trợ. Trang **Giới thiệu** trình bày mục tiêu đồ án và nhóm thực hiện.
5. Thử giao diện sáng/tối và thu nhỏ cửa sổ để xem bố cục responsive. Sau khi cấu hình Gemini theo mục 3, mở **Hỏi trợ lý** để hỏi về chủ đề, giảng viên hoặc môn học. Hội thoại được giữ khi chuyển trang trong cùng phiên tab trình duyệt.

Dữ liệu hiện có gồm **3 nhóm, 37 chủ đề, 234 nút kiến thức, 78 học phần và 16 hồ sơ giảng viên**. Các trường bổ sung được hiển thị theo nội dung có trong JSON.

## 3. Chạy thêm trợ lý Gemini

Máy chủ Node.js phục vụ website và chuyển tiếp câu hỏi tới Gemini. Phần này cần **Node.js 22 trở lên**, kết nối Internet và API key Gemini hợp lệ. Server sử dụng các module có sẵn của Node.js và chạy trực tiếp bằng lệnh dưới đây.

Tạo khóa trong [Google AI Studio](https://aistudio.google.com/apikey), thay giá trị giữ chỗ và chạy trong cùng terminal tại thư mục gốc.

**PowerShell**

```powershell
$env:GEMINI_API_KEY = "<API_KEY_CUA_BAN>"
node demo/server.mjs
```

**Bash hoặc Zsh**

```sh
export GEMINI_API_KEY="<API_KEY_CUA_BAN>"
node demo/server.mjs
```

Mở [http://127.0.0.1:4173/](http://127.0.0.1:4173/) và chọn **Hỏi trợ lý**. Khóa được đọc từ biến môi trường của tiến trình server. Mỗi máy chạy local cấu hình khóa trong terminal của mình.

| Trường hợp | Cách kiểm tra |
|---|---|
| Chatbot chưa sẵn sàng | Mở `/api/chat` trên địa chỉ server Node.js. `available: true` cho biết server đã nhận khóa. Sau khi đặt hoặc đổi khóa, khởi động lại server. |
| Server có khóa nhưng gửi câu hỏi thất bại | Xem thông báo của chatbot và terminal để kiểm tra kết nối, quyền sử dụng model hoặc hạn mức API. Gửi một câu hỏi và nhận câu trả lời là bước kiểm tra kết nối Gemini thực tế. |
| Cổng mặc định đang được sử dụng | Đặt `DEMO_PORT` trước khi khởi động, ví dụ `$env:DEMO_PORT = "4174"` trong PowerShell, rồi mở địa chỉ mới được in trong terminal. |

## 4. Kỹ thuật triển khai

| Kỹ thuật | Phần áp dụng |
|---|---|
| HTML5 ngữ nghĩa | Cấu trúc trang, điều hướng, tiêu đề, biểu mẫu và nội dung tra cứu |
| CSS3, Flexbox, Grid, Media Queries | Bố cục responsive, thẻ nội dung và giao diện sáng/tối. Class theo BEM, CSS riêng được scope theo trang |
| Vanilla JavaScript và ES modules | Tìm kiếm, lọc, phân trang, hộp thoại, panel kiến thức và thao tác sơ đồ |
| Fetch API và JSON cục bộ | Tải chủ đề, học phần, hồ sơ và nối dữ liệu giảng viên bằng email |
| DOM API và SVG | Dựng nội dung động, nút kiến thức và đường nối của cây đệ quy |
| `localStorage` và `sessionStorage` | Lưu lựa chọn theme, trạng thái tra cứu và hội thoại theo phạm vi sử dụng |
| Node.js và Gemini API | Máy chủ local tùy chọn cho trợ lý hỏi đáp dựa trên dữ liệu website |

Giao diện sử dụng HTML/CSS/JavaScript thuần. Các module trình duyệt được tải trực tiếp, các tương tác được tự triển khai trong mã nguồn.

## 5. Cấu trúc mã nguồn

| Đường dẫn | Nội dung |
|---|---|
| [`index.html`](index.html) | Trang chủ, điểm bắt đầu trải nghiệm |
| [`topics/`](topics/) | Danh sách chủ đề, cùng `detail/index.html` hiển thị chi tiết và cây kiến thức |
| [`lecturers/`](lecturers/) | Danh bạ giảng viên, cùng `detail/index.html` hiển thị hồ sơ |
| [`courses/`](courses/) | Tra cứu học phần |
| [`about.html`](about.html) | Giới thiệu đồ án và nhóm thực hiện. `about/index.html` chuyển tiếp URL cũ |
| [`css/`](css/) | Reset, màu sắc/thành phần chung và stylesheet theo trang |
| [`js/`](js/) | Logic trình duyệt. `data.js` xử lý dữ liệu/liên kết chung, các file còn lại phụ trách từng trang hoặc tương tác |
| [`images/`](images/) | Logo và tài nguyên hình ảnh |
| [`data/`](data/) | `research-data.json`, `lecturers.json`, `courses.json` phục vụ các trang tra cứu |
| [`demo/`](demo/) | `server.mjs` phục vụ HTTP và API chat, `grounding.mjs` chọn dữ liệu tham chiếu cho trợ lý |
| [`.gitignore`](.gitignore) | Quy tắc bỏ qua cấu hình local, tệp tạm và tài liệu quản lý nội bộ |
