# IE104 - Internet và Công nghệ Web (UIT) - Workspace Rules

## Ngữ cảnh repo

- Dữ liệu website nằm trong `data/`. Giữ schema và nội dung khi sửa giao diện, trừ khi nhiệm vụ yêu cầu đổi dữ liệu.
- Đọc [README](README.md) để biết cấu trúc thư mục và cách chạy. Gửi thay đổi qua fork và pull request theo [hướng dẫn đóng góp](CONTRIBUTING.md). Nhóm trưởng rà soát và quyết định merge.

## BẮT BUỘC TUÂN THỦ KHI VIẾT CODE ĐỒ ÁN:
1. **100% Vanilla Code:** Chỉ dùng HTML5, CSS3, JavaScript thuần.
2. **CẤM THƯ VIỆN & FRAMEWORK:** Không dùng Bootstrap, Tailwind, jQuery, React, Vue,... Mọi component (Slider, Modal, Filter, LiveSearch, Form validation) phải tự code bằng Vanilla JS.
3. **CẤM TEMPLATE CÓ SẴN:** Tự dựng giao diện từ file trống dựa trên wireframe/mockup.
4. **CSS Convention:** Tuân thủ BEM (`block__element--modifier`). Viết Flexbox, CSS Grid. Responsive đa thiết bị bằng Media Queries thuần. Scoping CSS theo ID của từng trang để tránh xung đột.
5. **JS Convention:** Đặt tên `camelCase`. Tư duy component-based. Xử lý DOM qua `DOMContentLoaded`. Sử dụng `localStorage`/`sessionStorage` và file JSON cục bộ (`fetch API`) làm mock data. Không để phát sinh runtime error trong console.
6. **TÁCH HÀM & CHÚ THÍCH (COMMENT) BẮT BUỘC:** Mỗi hàm chỉ làm đúng 1 nhiệm vụ duy nhất (Single Responsibility). Mọi hàm JS đều phải có block comment (chuẩn JSDoc: giải thích chức năng hàm, `@param`, `@returns`) và inline comment cho các đoạn logic xử lý để phục vụ tiêu chí chấm điểm **Chất lượng code (30%)** của giảng viên.
7. **SEO & Performance:** Thẻ ngữ nghĩa HTML5, duy nhất 1 thẻ `<h1>` mỗi trang, ảnh có `alt` và `loading="lazy"`, tối ưu điểm Google Lighthouse và pass W3C Validator.
