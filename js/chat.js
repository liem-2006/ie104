/** @file Widget Trợ lý UIT Discovery dùng chung cho toàn bộ các trang. */
import { courseUrl, element, lecturerUrl, readTopicQuery, topicUrl } from "./data.js";

const STORAGE_KEY = "ie104.chat.v1";
const SITE_ROOT = new URL("../", import.meta.url);
const ENDPOINT = new URL("api/chat", SITE_ROOT);
const ALLOWED_PAGES = new Set(["topics/", "courses/", "lecturers/", "about.html"]);
const REF_KIND_LABELS = { node: "Sơ đồ", topic: "Đề tài", lecturer: "GV", course: "Môn", page: "Trang" };
const GROUP_LABELS = { sec: "An toàn thông tin", data: "Dữ liệu & dự báo", nlp: "AI ngôn ngữ" };
const PAGE_CONTEXT_LABELS = {
  "page-home": "Trang chủ · UIT Discovery",
  "page-topics": "Khám phá chủ đề nghiên cứu",
  "page-lecturers": "Danh bạ giảng viên hướng dẫn",
  "page-courses": "Môn học gợi ý",
  "page-about": "Về chúng tôi · Đồ án IE104",
};
const SVG_NS = "http://www.w3.org/2000/svg";
const narrowMedia = matchMedia("(max-width: 1199px)");
const mobileMedia = matchMedia("(max-width: 767px)");

/**
 * Đọc lịch sử hội thoại, bản nháp, chế độ hiển thị và khóa ngữ cảnh cuối từ sessionStorage.
 * @returns {{messages: Array<object>, draft: string, mode: string, lastContextKey: string}} Dữ liệu phiên chat.
 */
function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved?.messages) && typeof saved.draft === "string") {
      const mode = ["open", "expanded"].includes(saved.mode) ? saved.mode : "collapsed";
      const lastContextKey = typeof saved.lastContextKey === "string" ? saved.lastContextKey : "";
      return { messages: saved.messages, draft: saved.draft, mode, lastContextKey };
    }
  } catch {
    // Bỏ qua khi sessionStorage bị khóa hoặc chứa dữ liệu cũ không hợp lệ.
  }
  return { messages: [], draft: "", mode: "collapsed", lastContextKey: "" };
}

/**
 * Lưu trạng thái hội thoại hiện tại vào sessionStorage để giữ nguyên khi chuyển trang.
 * @param {object} session Dữ liệu phiên chat.
 * @returns {void}
 */
function saveSession(session) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Vẫn cho phép dùng widget khi trình duyệt chặn lưu trữ.
  }
}

/**
 * Định dạng giờ:phút hiện tại để hiển thị mốc thời gian trên bong bóng chat.
 * @returns {string} Chuỗi HH:MM.
 */
function formatTime() {
  const now = new Date();
  return String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
}

/**
 * Trích xuất văn bản sạch từ phần tử tiêu đề có thể chứa thẻ xuống dòng `<br>`.
 * @param {HTMLElement|null} el Phần tử cần đọc văn bản.
 * @returns {string} Chuỗi văn bản đã tách khoảng trắng giữa các thẻ `<br>`.
 */
function extractCleanText(el) {
  if (!el) return "";
  const clone = el.cloneNode(true);
  for (const br of clone.querySelectorAll("br")) br.replaceWith(" ");
  return clone.textContent.replace(/\s+/g, " ").trim();
}

/**
 * Thu thập ngữ cảnh trang hiện tại (mã trang, nhóm, đề tài, giảng viên hoặc mã môn học).
 * @returns {object} Đối tượng ngữ cảnh gửi kèm truy vấn.
 */
function pageContext() {
  const page = document.body.id;
  const query = new URLSearchParams(location.search);
  if (page === "page-topic-detail") return { page, ...readTopicQuery() };
  if (page === "page-lecturer-detail") return { page, email: query.get("email") || "" };
  if (page === "page-courses") return { page, course: query.get("code") || "" };
  if (page === "page-topics") return { page, group: query.get("group") || "" };
  return { page };
}

/**
 * Tạo khóa định danh ngữ cảnh để nhận diện khi người dùng chuyển sang trang khác giữa hội thoại.
 * @param {object} current Ngữ cảnh trang hiện tại.
 * @returns {string} Khóa ngữ cảnh chuẩn hóa.
 */
function contextKeyOf(current) {
  return [current.page || "", current.group || "", current.topic || "", current.email || "", current.course || ""].join("|");
}

/**
 * Suy ra nhãn "Đang xem:" tự nhiên nhất cho từng loại trang trong UIT Discovery.
 * @param {object} current Ngữ cảnh trang hiện tại.
 * @returns {string} Chuỗi nhãn hiển thị cho người dùng.
 */
function resolveContextLabel(current) {
  const page = current.page || document.body.id;
  const heading = extractCleanText(document.querySelector("h1"));
  const staticLabel = PAGE_CONTEXT_LABELS[page] || "";

  if (page === "page-topic-detail") return current.topic || heading || document.title;
  if (page === "page-lecturer-detail") return heading || current.email || "Hồ sơ giảng viên";
  if (page === "page-courses") {
    const courseTitle = extractCleanText(document.querySelector("#course-reader .course-reader__title"));
    const courseSummary = current.course && courseTitle ? `${current.course} · ${courseTitle}` : current.course;
    return courseSummary || staticLabel;
  }
  if (page === "page-topics" && current.group) {
    const names = current.group.split(",").map(id => GROUP_LABELS[id.trim()] || id.trim()).filter(Boolean);
    if (names.length) return `Khám phá · ${names.join(", ")}`;
  }
  return staticLabel || heading || document.title;
}

/**
 * Tạo liên kết nội bộ an toàn từ đối tượng tham chiếu đã được server xác thực.
 * @param {object} ref Đối tượng tham chiếu nguồn.
 * @returns {URL|null} Đường dẫn hợp lệ hoặc null nếu không khớp schema cho phép.
 */
function referenceUrl(ref) {
  if (!ref || typeof ref !== "object") return null;
  if (ref.kind === "course" && ref.code) return new URL(courseUrl(ref.code));
  if (ref.kind === "lecturer" && ref.email) return new URL(lecturerUrl(ref.email));
  if (ref.kind === "page" && ALLOWED_PAGES.has(ref.path)) return new URL(ref.path, SITE_ROOT);
  if (!["topic", "node"].includes(ref.kind) || !ref.group || !ref.topic || !ref.email) return null;
  const url = new URL(topicUrl({ id: ref.group }, { name: ref.topic, lecturer: { email: ref.email } }));
  if (ref.kind === "node" && /^\d+(\.\d+)*$/.test(ref.path)) url.searchParams.set("chatNode", ref.path);
  return url;
}

/**
 * Tạo phần tử SVG biểu tượng chuẩn namespace (không dùng innerHTML).
 * @param {string[]} paths Danh sách chuỗi path d.
 * @param {string} [className="chat__icon-svg"] Lớp CSS của thẻ SVG.
 * @returns {SVGSVGElement} Biểu tượng SVG ẩn khỏi trình đọc màn hình.
 */
function createSvgIcon(paths, className = "chat__icon-svg") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

/**
 * Tạo nút thao tác chuẩn có type="button".
 * @param {string} className Lớp CSS đầy đủ của nút.
 * @param {string} [text=""] Nhãn hiển thị.
 * @returns {HTMLButtonElement} Phần tử button.
 */
function createButton(className, text = "") {
  const button = element("button", className, text);
  button.type = "button";
  return button;
}

/**
 * Gán nhãn aria-label và tooltip cho nút biểu tượng trên thanh tiêu đề chat.
 * @param {HTMLButtonElement} button Nút điều khiển.
 * @param {string} label Tên hành động dễ hiểu.
 * @returns {void}
 */
function nameControl(button, label) {
  button.setAttribute("aria-label", label);
  button.dataset.tooltip = label;
}

/**
 * Tạo nút biểu tượng SVG trên header chat kèm tên hành động truy cập.
 * @param {string} name Hậu tố lớp BEM.
 * @param {string[]} paths Các đường vẽ SVG.
 * @param {string} label Nhãn hành động.
 * @returns {HTMLButtonElement} Nút điều khiển hoàn chỉnh.
 */
function createIconControl(name, paths, label) {
  const button = createButton("chat__control-btn chat__" + name);
  button.append(createSvgIcon(paths));
  nameControl(button, label);
  return button;
}

/**
 * Đọc trạng thái sẵn sàng và hạn mức lượt hỏi từ GET /api/chat.
 * @returns {Promise<object|null>} Thông tin trạng thái và rateLimit nếu kết nối được.
 */
async function fetchChatStatus() {
  try {
    const response = await fetch(ENDPOINT, { cache: "no-store" });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Gửi câu hỏi tới endpoint cục bộ /api/chat và phân loại lỗi chi tiết (kể cả Retry-After).
 * @param {object} payload Dữ liệu câu hỏi, ngữ cảnh, lịch sử và tham chiếu.
 * @param {AbortSignal} signal Tín hiệu hủy khi người dùng bấm Dừng hoặc chuyển trang.
 * @returns {Promise<object>} Phản hồi gồm answer, references, followUps và rateLimit.
 */
async function askChat(payload, signal) {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(34000)]),
  });
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (response.status === 429) {
    const retryAfter = Number(body?.retryAfter || response.headers.get("Retry-After") || 0);
    throw Object.assign(new Error(body?.error || "Đã hết lượt hỏi tạm thời. Hãy thử lại sau."), {
      status: 429,
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : 0,
      rateLimit: body?.rateLimit || null,
    });
  }
  if (response.status === 422) {
    throw Object.assign(new Error(body?.error || "Câu trả lời quá dài. Hãy hỏi gọn hơn."), { status: 422 });
  }
  if (response.status === 503) {
    throw Object.assign(new Error("Trợ lý chưa sẵn sàng (chưa cấu hình khóa Gemini)."), { status: 503 });
  }
  if (response.status === 504) {
    throw Object.assign(new Error("Trợ lý mất quá nhiều thời gian. Hãy thử gửi lại."), { status: 504 });
  }
  if (!response.ok) {
    throw Object.assign(new Error(body?.error || "Trợ lý chưa trả lời được. Bạn có thể thử gửi lại."), { status: response.status });
  }
  if (typeof body?.answer !== "string" || !body.answer.trim()) {
    throw new Error("Trợ lý trả lời trống. Hãy thử gửi lại.");
  }
  return body;
}

/**
 * Chuẩn hóa các danh sách bị mô hình gộp trên 1 dòng (vd: ": - A - B") thành nhiều dòng riêng.
 * @param {string} text Chuỗi phản hồi thô.
 * @returns {string} Chuỗi đã tách dòng gọn gàng trước khi parse DOM.
 */
function normalizeMessageLines(text) {
  let out = String(text || "");
  // Tách mẫu "...: - Mục 1 - Mục 2" (giữ nguyên mã môn dạng "CS114 - Máy học").
  out = out.replace(/:\s+-\s+/g, ":\n- ");
  out = out.replace(/\s+-\s+(?=(?:PGS\.|TS\.|ThS\.|GS\.|\*\*|[A-ZÀ-Ỹ]))/g, (match, offset) => {
    const before = out.slice(Math.max(0, offset - 12), offset);
    // Không tách khi trước đó là mã học phần hoặc tiêu đề ngắn đang nằm trên cùng một dòng.
    if (/[A-Z]{2,4}\d{3}$/.test(before)) return match;
    return out.includes("\n- ") ? "\n- " : match;
  });
  return out;
}

/**
 * Chèn một dòng văn bản có hỗ trợ nhấn mạnh `**từ khóa**` hoặc `***từ khóa***` an toàn bằng DOM thuần.
 * @param {HTMLElement} parent Phần tử cha nhận nội dung.
 * @param {string} text Dòng văn bản gốc.
 * @returns {void}
 */
function appendInlineFormatted(parent, text) {
  const parts = String(text || "").split(/(\*{2,3}[^*]+\*{2,3})/g);
  for (const part of parts) {
    const markerLen = part.startsWith("***") && part.endsWith("***") ? 3
      : part.startsWith("**") && part.endsWith("**") ? 2 : 0;
    if (markerLen && part.length > markerLen * 2) {
      parent.append(element("strong", "", part.slice(markerLen, -markerLen)));
    } else if (part) {
      parent.append(document.createTextNode(part));
    }
  }
}

/**
 * Phân tách câu trả lời thành đoạn văn, danh sách không thứ tự và danh sách đánh số liên tục.
 * @param {string} text Nội dung câu trả lời từ mô hình.
 * @returns {HTMLDivElement} Khối thẻ div chứa nội dung đã định dạng sạch sẽ.
 */
function buildMessageBody(text) {
  const container = element("div", "chat__msg-body");
  const lines = normalizeMessageLines(text).split(/\r?\n/);
  let listEl = null;
  let listTag = "";

  /** Đóng danh sách đang mở khi gặp đoạn văn bản thường. @returns {void} */
  function flushList() {
    if (listEl) {
      container.append(listEl);
      listEl = null;
      listTag = "";
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      // Giữ danh sách đánh số <ol> liên tục nếu dòng kế tiếp tiếp tục đánh số.
      const nextLine = (lines[i + 1] || "").trim();
      if (!(listTag === "ol" && /^\d+\.\s+/.test(nextLine))) flushList();
      continue;
    }
    const ulMatch = line.match(/^[-*•]\s+(.+)$/);
    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (ulMatch || olMatch) {
      const neededTag = ulMatch ? "ul" : "ol";
      if (listTag !== neededTag) {
        flushList();
        listEl = document.createElement(neededTag);
        listTag = neededTag;
      }
      const item = document.createElement("li");
      appendInlineFormatted(item, (ulMatch || olMatch)[1]);
      listEl.append(item);
      continue;
    }
    flushList();
    const paragraph = document.createElement("p");
    appendInlineFormatted(paragraph, line);
    container.append(paragraph);
  }
  flushList();
  return container;
}

/**
 * Sao chép chuỗi văn bản thuần kèm cơ chế dự phòng khi Clipboard API bị chặn.
 * @param {string} text Nội dung cần sao chép.
 * @returns {Promise<boolean>} True nếu sao chép thành công.
 */
async function copyPlainText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Chuyển sang cơ chế textarea tạm bên dưới nếu môi trường chặn Clipboard API.
  }
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.opacity = "0";
  document.body.append(helper);
  helper.select();
  const ok = document.execCommand("copy");
  helper.remove();
  return ok;
}

/**
 * Tạo khối thẻ giới thiệu phạm vi hoạt động khi chưa có tin nhắn nào.
 * @returns {HTMLElement} Khối chào mở đầu.
 */
function createWelcomeCard() {
  const welcome = element("section", "chat__welcome");
  welcome.setAttribute("aria-label", "Phạm vi hỗ trợ của trợ lý");
  welcome.append(
    element("h3", "chat__welcome-title", "Xin chào! Tôi là trợ lý UIT Discovery"),
    element("p", "", "Tôi tra cứu trực tiếp trên dữ liệu hiện có của hệ thống để hỗ trợ bạn:"),
  );
  const scopeList = element("ul", "chat__scope-list");
  scopeList.append(
    element("li", "", "Gợi ý đề tài phù hợp theo môn học đã qua hoặc nhóm nghiên cứu."),
    element("li", "", "Giải thích thứ tự học từ kiến thức tiên quyết lên nhánh mục tiêu trên roadmap."),
    element("li", "", "Tra cứu 16 giảng viên hướng dẫn, phòng lab và 78 môn học gợi ý."),
  );
  welcome.append(scopeList);
  return welcome;
}

/**
 * Tạo dải thông báo phân tách khi người dùng chuyển sang trang khác giữa lúc trò chuyện.
 * @param {string} label Nhãn ngữ cảnh mới.
 * @param {Function} onSuggestClick Hàm xử lý khi bấm gợi ý nhanh cho trang mới.
 * @returns {HTMLDivElement} Phần tử phân tách ngữ cảnh.
 */
function createContextDivider(label, onSuggestClick) {
  const box = element("div", "chat__context-divider");
  box.append(element("span", "", `Đang xem: ${label}`));
  const btn = createButton("chat__context-suggest-btn", "Gợi ý trang này");
  btn.addEventListener("click", onSuggestClick);
  box.append(btn);
  return box;
}

/**
 * Tạo phần tử tin nhắn hoàn chỉnh (header có nút Sao chép/Sửa ghost, nội dung và chip tham chiếu).
 * @param {object} message Dữ liệu một lượt hội thoại.
 * @returns {HTMLElement} Thẻ article đại diện cho tin nhắn.
 */
function createMessageArticle(message) {
  const isUser = message.role === "user";
  const article = element("article", "chat__message" + (isUser ? " chat__message--user" : ""));
  const head = element("div", "chat__msg-head");
  const author = element("h3", "chat__msg-author", isUser ? "Bạn" : "Trợ lý");
  const meta = element("div", "chat__msg-meta");

  if (message.time) meta.append(element("span", "chat__msg-time", message.time));

  if (isUser) {
    const editBtn = createButton("chat__edit-ghost");
    editBtn.dataset.editText = message.text;
    editBtn.setAttribute("aria-label", "Sửa câu hỏi này");
    editBtn.append(
      createSvgIcon(["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"], "chat__ghost-icon"),
      element("span", "", "Sửa"),
    );
    meta.append(editBtn);
  } else {
    const copyBtn = createButton("chat__copy-ghost");
    copyBtn.dataset.copyText = message.text;
    copyBtn.setAttribute("aria-label", "Sao chép câu trả lời");
    copyBtn.append(
      createSvgIcon(["M9 9h11v11H9z", "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"], "chat__ghost-icon"),
      element("span", "", "Sao chép"),
    );
    meta.append(copyBtn);
  }

  head.append(author, meta);
  article.append(head, buildMessageBody(message.text));

  if (!isUser && Array.isArray(message.references) && message.references.length) {
    const refSection = element("div", "chat__ref-section");
    refSection.append(element("p", "chat__ref-heading", "Nguồn đối chiếu trong UIT Discovery"));
    const list = element("ul", "chat__references");
    for (const ref of message.references) {
      const url = referenceUrl(ref);
      if (!url) continue;
      const row = element("li");
      const linkClass = "chat__ref-link" + (ref.kind === "node" ? " chat__ref-link--node" : "");
      const link = element("a", linkClass);
      link.href = url.href;
      link.append(
        element("span", "chat__ref-kind", REF_KIND_LABELS[ref.kind] || "Nguồn"),
        element("span", "", ref.label || ref.code || ""),
      );
      row.append(link);
      list.append(row);
    }
    if (list.childElementCount) {
      refSection.append(list);
      article.append(refSection);
    }
  }
  return article;
}

/**
 * Tạo bong bóng hiệu ứng đang phản hồi hiển thị trong luồng hội thoại khi chờ Gemini.
 * @returns {HTMLElement} Phần tử article chứa trạng thái đang soạn và 3 chấm động.
 */
function createTypingArticle() {
  const article = element("article", "chat__message chat__message--typing");
  article.setAttribute("aria-label", "Trợ lý đang soạn câu trả lời");
  const head = element("div", "chat__msg-head");
  head.append(element("h3", "chat__msg-author", "Trợ lý"), element("span", "chat__msg-time", "Đang soạn…"));
  const dots = element("div", "chat__typing");
  dots.setAttribute("aria-hidden", "true");
  dots.append(
    element("span", "chat__typing-dot"),
    element("span", "chat__typing-dot"),
    element("span", "chat__typing-dot"),
  );
  article.append(head, dots);
  return article;
}

/**
 * Xây dựng khối gợi ý hỏi tiếp dạng thẻ `↳` phía dưới câu trả lời mới nhất.
 * @param {string[]} followUps Danh sách câu hỏi gợi ý tiếp theo.
 * @param {Function} onClick Hàm xử lý khi chọn gợi ý.
 * @returns {HTMLDivElement} Khối chứa nhãn và các thẻ hỏi tiếp.
 */
function createFollowUpsBlock(followUps, onClick) {
  const wrap = element("div", "chat__followups");
  wrap.setAttribute("aria-label", "Gợi ý hỏi tiếp");
  wrap.append(element("span", "chat__followups-label", "Hỏi tiếp gợi ý"));
  for (const text of followUps) {
    const card = createButton("chat__followup-card");
    card.append(element("span", "chat__followup-arrow", "↳"), element("span", "", text));
    card.addEventListener("click", onClick);
    wrap.append(card);
  }
  return wrap;
}

/**
 * Lấy danh sách câu hỏi gợi ý ban đầu phù hợp với trang người dùng đang mở.
 * @param {string} pageId Giá trị id của document.body.
 * @returns {string[]} Danh sách câu hỏi mẫu.
 */
function getInitialSuggestions(pageId) {
  if (pageId === "page-topic-detail") {
    return [
      "Em nên học nhánh nào trước trong lộ trình này?",
      "Giảng viên này còn hướng dẫn đề tài nào khác?",
      "Đề tài này gợi ý những môn học UIT nào?",
    ];
  }
  if (pageId === "page-lecturer-detail") {
    return [
      "Giảng viên này hướng dẫn những đề tài nào?",
      "Có thông tin phòng lab và hướng nghiên cứu nào không?",
    ];
  }
  if (pageId === "page-courses") {
    return [
      "Môn học này liên quan tới những đề tài nghiên cứu nào?",
      "Môn này là bắt buộc hay tự chọn và thuộc khối nào?",
    ];
  }
  return [
    "Em đã học CS114. Có đề tài nào phù hợp?",
    "Có những nhóm nghiên cứu nào và bao nhiêu đề tài?",
    "Giảng viên nào có thành tích nghiên cứu đồ sộ nhất?",
  ];
}

/**
 * Tìm tập tham chiếu gần nhất còn tồn tại trong các lượt trả lời trước.
 * @param {Array<object>} messages Lịch sử tin nhắn.
 * @returns {Array<object>} Danh sách tham chiếu gần nhất.
 */
function findLastReferences(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role === "assistant" && Array.isArray(msg.references) && msg.references.length) {
      return msg.references;
    }
  }
  return [];
}

/**
 * Tạo tiêu đề, ngữ cảnh và nút điều khiển.
 * @returns {object} Các phần tử của vùng giao diện.
 */
function createChatHeader() {
  const header = element("header", "chat__header");
  const titleWrap = element("div", "chat__title-wrap");
  const statusDot = element("span", "chat__status-dot");
  statusDot.setAttribute("aria-hidden", "true");
  const title = element("h2", "chat__title", "Trợ lý UIT Discovery");
  title.id = "chat-title";
  title.tabIndex = -1;
  titleWrap.append(statusDot, title);

  const contextLabel = element("span", "chat__context-label", "Đang xem:");
  const contextValue = element("span", "chat__context-value", "");
  const context = element("p", "chat__context");
  context.append(contextLabel, contextValue);

  const controls = element("div", "chat__controls");
  const reset = createIconControl("reset", ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"], "Hội thoại mới");
  const expand = createIconControl("expand", ["M15 3h6v6", "M9 21H3v-6", "M21 3l-7 7", "M3 21l7-7"], "Mở rộng");
  const collapse = createIconControl("collapse", ["M5 12h14"], "Thu gọn");
  controls.append(reset, expand, collapse);
  header.append(titleWrap, controls, context);

  return { header, title, contextValue, controls, reset, expand, collapse };
}

/**
 * Tạo vùng hội thoại và trạng thái phản hồi.
 * @returns {object} Các phần tử của vùng giao diện.
 */
function createChatMessageArea() {
  const messages = element("div", "chat__messages");
  messages.tabIndex = 0;
  messages.setAttribute("role", "log");
  messages.setAttribute("aria-label", "Hội thoại");
  const scrollFab = createButton("chat__scroll-fab", "↓ Mới nhất");
  scrollFab.hidden = true;

  const welcome = createWelcomeCard();
  const suggestions = element("div", "chat__suggestions");
  const status = element("p", "chat__status");
  status.setAttribute("role", "status");
  const retry = createButton("chat__action-btn chat__retry", "Thử lại");
  retry.hidden = true;

  return { messages, scrollFab, welcome, suggestions, status, retry };
}

/**
 * Tạo form câu hỏi và thông tin nhập liệu.
 * @param {string} draft Bản nháp đã lưu.
 * @returns {object} Các phần tử của vùng giao diện.
 */
function createChatComposer(draft) {
  const composerWrap = element("div", "chat__composer-wrap");
  const form = element("form", "chat__composer");
  const input = element("textarea", "chat__input");
  input.setAttribute("aria-label", "Câu hỏi");
  input.placeholder = "Hỏi về đề tài, lộ trình, môn học…";
  input.maxLength = 1000;
  input.rows = 1;
  input.value = draft;
  const send = createButton("chat__send", "Gửi");
  send.type = "submit";
  form.append(input, send);

  const meta = element("div", "chat__composer-meta");
  const shortcutHint = element("span", "chat__shortcut-hint", "Enter gửi · Shift+Enter xuống dòng");
  const mobileScope = element("span", "chat__mobile-scope", "Dữ liệu nội bộ UIT Discovery");
  const metaRight = element("div", "chat__meta-right");
  const quota = element("span", "chat__quota", "");
  const counter = element("span", "chat__counter", draft.length + "/1000");
  metaRight.append(quota, counter);
  meta.append(shortcutHint, mobileScope, metaRight);
  composerWrap.append(form, meta);

  return { composerWrap, form, input, send, quota, counter };
}

/**
 * Xây dựng toàn bộ cây DOM của widget chat theo cấu trúc BEM.
 * @param {string} draft Bản nháp câu hỏi đã lưu.
 * @returns {object} Tập tham chiếu các phần tử DOM cần điều khiển.
 */
function createChatElements(draft) {
  const root = element("aside", "chat");
  root.id = "ie104-chat";
  root.dataset.state = "collapsed";

  const launcher = createButton("chat__launcher", "Hỏi trợ lý");
  const launcherIcon = element("span", "chat__launcher-icon");
  launcherIcon.setAttribute("aria-hidden", "true");
  launcher.prepend(launcherIcon);
  launcher.setAttribute("aria-haspopup", "dialog");

  const panel = element("dialog", "chat__panel");
  panel.id = "chat-panel";
  launcher.setAttribute("aria-controls", panel.id);
  launcher.setAttribute("aria-expanded", "false");

  const { header, title, contextValue, controls, reset, expand, collapse } = createChatHeader();
  panel.setAttribute("aria-labelledby", title.id);

  const confirm = element("section", "chat__confirm");
  confirm.setAttribute("aria-label", "Xác nhận xóa hội thoại");
  confirm.hidden = true;
  const keep = createButton("chat__action-btn chat__keep", "Hủy");
  const clear = createButton("chat__action-btn chat__clear", "Xóa và bắt đầu lại");
  const confirmActions = element("div", "chat__confirm-actions");
  confirmActions.append(keep, clear);
  confirm.append(element("p", "", "Xóa hội thoại và bản nháp trong tab này?"), confirmActions);

  const { messages, scrollFab, welcome, suggestions, status, retry } = createChatMessageArea();

  const { composerWrap, form, input, send, quota, counter } = createChatComposer(draft);

  panel.append(header, confirm, messages, status, retry, composerWrap);
  root.append(launcher, panel);
  document.body.append(root);

  return {
    root, launcher, panel, title, contextValue, controls, reset, expand, collapse,
    confirm, keep, clear, messages, scrollFab, welcome, suggestions, status, retry,
    form, input, send, quota, counter,
  };
}

/**
 * Quản lý bản nháp, ngữ cảnh và hạn mức.
 * @param {object} chat Phiên, DOM, trạng thái và thao tác của widget.
 * @returns {object} Các thao tác của bộ điều khiển.
 */
function createComposerController({ session, ui, state, actions }) {
  /** Cập nhật chiều cao tự giãn cho textarea và bộ đếm ký tự. @returns {void} */
  function syncInputUi() {
    ui.input.style.height = "auto";
    const nextHeight = Math.min(112, Math.max(44, ui.input.scrollHeight));
    ui.input.style.height = nextHeight + "px";
    ui.input.style.overflowY = ui.input.scrollHeight > 112 ? "auto" : "hidden";
    ui.counter.textContent = ui.input.value.length + "/1000";
  }

  /** Cập nhật nhãn hiển thị số lượt hỏi còn lại trong cửa sổ 10 phút. @param {object|null} rateLimit Thông tin hạn mức từ server. @returns {void} */
  function updateQuota(rateLimit) {
    if (!rateLimit || typeof rateLimit.remaining !== "number") return;
    ui.quota.textContent = `Còn ${rateLimit.remaining}/${rateLimit.limit || 10} lượt ·`;
  }

  /** Chạy bộ đếm ngược khi bị giới hạn 429 và khóa nút Thử lại trong lúc chờ. @param {number} seconds Số giây chờ. @returns {void} */
  function startCooldown(seconds) {
    if (state.cooldownTimer) clearInterval(state.cooldownTimer);
    state.cooldownLeft = Math.max(0, Math.round(seconds));
    if (!state.cooldownLeft) return;
    ui.retry.disabled = true;
    ui.status.textContent = `Đã hết lượt tạm thời. Vui lòng thử lại sau ${state.cooldownLeft} giây.`;
    state.cooldownTimer = setInterval(/** Giảm thời gian chờ và mở lại nút thử khi hết hạn. @returns {void} */ () => {
      state.cooldownLeft--;
      if (state.cooldownLeft <= 0) {
        clearInterval(state.cooldownTimer);
        state.cooldownTimer = 0;
        ui.retry.disabled = false;
        ui.status.textContent = "Bạn có thể thử gửi lại câu hỏi ngay bây giờ.";
      } else {
        ui.status.textContent = `Đã hết lượt tạm thời. Vui lòng thử lại sau ${state.cooldownLeft} giây.`;
      }
    }, 1000);
  }

  /** Lưu bản nháp vào phiên và đồng bộ bộ đếm nhập liệu. @returns {void} */
  function saveDraft() {
    session.draft = ui.input.value;
    saveSession(session);
    actions.syncInputUi();
  }

  /** Điền câu hỏi gợi ý hoặc thẻ hỏi tiếp vào ô nhập và giữ nguyên phần đầu nếu cần. @param {MouseEvent} event Sự kiện nhấn nút. @returns {void} */
  function fillQuestionDraft(event) {
    const text = event.currentTarget.querySelector("span:last-child")?.textContent || event.currentTarget.textContent;
    ui.input.value = text.trim();
    actions.saveDraft();
    ui.input.focus();
  }

  /** Cập nhật thanh ngữ cảnh đang xem và danh sách gợi ý của trang hiện tại. @returns {void} */
  function renderContext() {
    const current = pageContext();
    const label = resolveContextLabel(current);
    ui.contextValue.textContent = label;
    ui.contextValue.title = label;

    ui.suggestions.replaceChildren(element("span", "chat__suggestions-label", "Gợi ý nhanh theo trang hiện tại"));
    for (const idea of getInitialSuggestions(current.page)) {
      const btn = createButton("chat__suggestion", idea);
      btn.addEventListener("click", actions.fillQuestionDraft);
      ui.suggestions.append(btn);
    }
  }

  /** Gửi tin nhắn khi nhấn Enter (tránh cắt ngang bộ gõ IME tiếng Việt). @param {KeyboardEvent} event Phím bấm. @returns {void} */
  function handleInputKey(event) {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!state.pending) ui.form.requestSubmit();
  }

  return { syncInputUi, updateQuota, startCooldown, saveDraft, fillQuestionDraft, renderContext, handleInputKey };
}

/**
 * Quản lý log, cuộn và tương tác tin nhắn.
 * @param {object} chat Phiên, DOM, trạng thái và thao tác của widget.
 * @returns {object} Các thao tác của bộ điều khiển.
 */
function createMessageLogController({ session, ui, state, actions }) {
  /** Ẩn/hiện nút nổi cuộn xuống mới nhất tùy vị trí thanh cuộn hiện tại. @returns {void} */
  function syncScrollFab() {
    const distanceFromBottom = ui.messages.scrollHeight - ui.messages.scrollTop - ui.messages.clientHeight;
    ui.scrollFab.hidden = !session.messages.length || distanceFromBottom < 72;
  }

  /** Cuộn tới đầu phản hồi mới nếu quá dài, hoặc xuống cuối nếu phản hồi ngắn. @param {HTMLElement|null} targetEl Phần tử mới thêm. @returns {void} */
  function scrollOnNewTurn(targetEl) {
    if (targetEl && targetEl.offsetHeight > ui.messages.clientHeight * 0.65) {
      ui.messages.scrollTop = Math.max(0, targetEl.offsetTop - 12);
    } else {
      ui.messages.scrollTop = ui.messages.scrollHeight;
    }
    actions.syncScrollFab();
  }

  /** Dựng lại toàn bộ log (chỉ dùng khi khởi tạo hoặc xóa hội thoại, tránh thay DOM mỗi lượt gửi). @param {boolean} follow Cuộn xuống cuối. @returns {void} */
  function rebuildLog(follow) {
    const fragment = document.createDocumentFragment();
    state.followUpsEl = null;

    if (!session.messages.length) {
      fragment.append(ui.welcome, ui.suggestions);
    } else {
      for (const message of session.messages) fragment.append(createMessageArticle(message));
      const lastMsg = session.messages.at(-1);
      if (lastMsg?.role === "assistant" && Array.isArray(lastMsg.followUps) && lastMsg.followUps.length && !state.pending) {
        state.followUpsEl = createFollowUpsBlock(lastMsg.followUps, actions.fillQuestionDraft);
        fragment.append(state.followUpsEl);
      }
    }
    if (state.typingEl) fragment.append(state.typingEl);
    fragment.append(ui.scrollFab);
    ui.messages.replaceChildren(fragment);

    // Chèn dải phân tách nếu người dùng đã chuyển sang trang mới khi đang có hội thoại mở.
    const currentKey = contextKeyOf(pageContext());
    if (session.messages.length && session.lastContextKey && session.lastContextKey !== currentKey) {
      const divider = createContextDivider(ui.contextValue.textContent, /** Điền gợi ý đầu tiên cho trang mới. @returns {void} */ () => {
        ui.input.value = getInitialSuggestions(document.body.id)[0] || "";
        actions.saveDraft();
        ui.input.focus();
      });
      ui.messages.insertBefore(divider, ui.scrollFab);
    }
    session.lastContextKey = currentKey;
    saveSession(session);

    if (follow) ui.messages.scrollTop = ui.messages.scrollHeight;
    actions.syncScrollFab();
  }

  /** Thêm từng phần tử mới vào vùng `role="log"` mà không làm mất vùng chọn hoặc gây đọc lặp. @param {object} message Tin nhắn mới. @returns {void} */
  function appendMessageToLog(message) {
    if (ui.welcome.parentNode === ui.messages) ui.messages.replaceChildren(ui.scrollFab);
    state.followUpsEl?.remove();
    state.followUpsEl = null;
    state.typingEl?.remove();

    const article = createMessageArticle(message);
    ui.messages.insertBefore(article, ui.scrollFab);
    if (message.role === "assistant" && Array.isArray(message.followUps) && message.followUps.length) {
      state.followUpsEl = createFollowUpsBlock(message.followUps, actions.fillQuestionDraft);
      ui.messages.insertBefore(state.followUpsEl, ui.scrollFab);
    }
    actions.scrollOnNewTurn(article);
  }

  /** Xử lý click vào nút Sao chép, Sửa hoặc chip liên kết nguồn trong vùng log. @param {MouseEvent} event Sự kiện click. @returns {Promise<void>} */
  async function handleMessageClick(event) {
    const copyBtn = event.target.closest(".chat__copy-ghost");
    if (copyBtn) {
      const ok = await copyPlainText(copyBtn.dataset.copyText || "");
      const labelEl = copyBtn.querySelector("span");
      if (labelEl) {
        labelEl.textContent = ok ? "Đã chép" : "Lỗi chép";
        if (ok) setTimeout(/** Khôi phục nhãn nút sau phản hồi sao chép. @returns {void} */ () => { labelEl.textContent = "Sao chép"; }, 1800);
      }
      return;
    }

    const editBtn = event.target.closest(".chat__edit-ghost");
    if (editBtn) {
      ui.input.value = editBtn.dataset.editText || "";
      actions.saveDraft();
      ui.input.focus();
      return;
    }

    const anchor = event.target.closest("a");
    if (!anchor || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = new URL(anchor.href);
    const node = target.searchParams.get("chatNode");

    // Đóng panel nếu đang ở chế độ modal/mobile/expanded để không che trang đích khi nhảy link.
    if (node || state.modal) actions.closeChat(false);
    if (!node || document.body.id !== "page-topic-detail") return;
    const here = readTopicQuery();
    const next = readTopicQuery(target.search);
    if (here.group !== next.group || here.topic !== next.topic || here.email !== next.email) return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent("ie104:chat-node", { detail: node.split(".").map(Number) }));
  }

  return { syncScrollFab, scrollOnNewTurn, rebuildLog, appendMessageToLog, handleMessageClick };
}

/**
 * Quản lý gửi, hủy và khôi phục câu hỏi.
 * @param {object} chat Phiên, DOM, trạng thái và thao tác của widget.
 * @returns {object} Các thao tác của bộ điều khiển.
 */
function createRequestController({ session, ui, state, actions }) {
  /** Chuyển đổi giao diện nút Gửi <-> Dừng mà không làm disabled để tránh rơi focus bàn phím. @param {boolean} pending Đang chờ phản hồi. @returns {void} */
  function setSendPendingUi(pending) {
    state.pending = pending;
    ui.reset.disabled = pending;
    ui.send.type = pending ? "button" : "submit";
    ui.send.textContent = pending ? "Dừng" : "Gửi";
    ui.send.classList.toggle("chat__send--stop", pending);
    ui.send.setAttribute("aria-label", pending ? "Dừng yêu cầu đang gửi" : "Gửi câu hỏi");
  }

  /** Hoàn tác câu hỏi chưa có phản hồi khi bị hủy giữa chừng hoặc rời trang. @returns {void} */
  function recoverAbortedTurn() {
    if (!state.pending) return;
    const abortedQuestion = state.pendingQuestion;
    state.request?.abort();
    state.request = null;
    state.typingEl?.remove();
    state.typingEl = null;
    if (session.messages.at(-1)?.role === "user" && session.messages.at(-1)?.text === abortedQuestion) {
      session.messages.pop();
    }
    if (!ui.input.value.trim() && abortedQuestion) {
      ui.input.value = abortedQuestion;
      session.draft = abortedQuestion;
    }
    state.pendingQuestion = "";
    actions.setSendPendingUi(false);
    saveSession(session);
    actions.syncInputUi();
  }

  /**
   * Dừng và khôi phục lượt đang gửi ngay khi người dùng yêu cầu.
   * @returns {void}
   */
  function stopRequest() {
    if (!state.pending) return;
    actions.recoverAbortedTurn();
    actions.rebuildLog(true);
    ui.status.textContent = "Đã dừng yêu cầu. Câu hỏi đã được giữ lại ở ô nhập.";
  }

  /** Xử lý gửi câu hỏi, hiển thị bong bóng chờ và giữ lại bản nháp nếu gặp lỗi. @param {SubmitEvent} event Sự kiện submit form. @returns {Promise<void>} */
  async function handleSubmit(event) {
    event.preventDefault();
    if (state.pending) return;
    const question = ui.input.value.trim();
    if (!question) return;

    ui.confirm.hidden = true;
    ui.retry.hidden = true;
    ui.retry.disabled = false;
    if (state.cooldownTimer) {
      clearInterval(state.cooldownTimer);
      state.cooldownTimer = 0;
    }

    state.pendingQuestion = question;
    const controller = new AbortController();
    state.request = controller;
    actions.setSendPendingUi(true);
    ui.status.textContent = "Đang tra cứu dữ liệu UIT Discovery…";

    const userMsg = { role: "user", text: question, time: formatTime() };
    session.messages.push(userMsg);
    session.lastContextKey = contextKeyOf(pageContext());
    if (ui.input.value.trim() === question) ui.input.value = "";
    actions.saveDraft();
    actions.appendMessageToLog(userMsg);

    state.typingEl = createTypingArticle();
    ui.messages.insertBefore(state.typingEl, ui.scrollFab);
    ui.messages.scrollTop = ui.messages.scrollHeight;

    try {
      actions.renderContext();
      const history = session.messages.slice(-13, -1).map(/** Chỉ gửi vai trò và văn bản trong lịch sử. @param {object} m Tin nhắn đã lưu. @returns {object} Tin nhắn cho API. */ m => ({ role: m.role, text: m.text }));
      const references = findLastReferences(session.messages);
      const result = await askChat({ question, context: pageContext(), history, references }, controller.signal);
      // Phản hồi cũ có thể vẫn về sau abort; chỉ lượt còn sở hữu state mới được cập nhật UI.
      if (state.request !== controller) return;
      if (controller.signal.aborted) {
        actions.stopRequest();
        return;
      }

      const assistantMsg = {
        role: "assistant",
        text: result.answer,
        time: formatTime(),
        references: Array.isArray(result.references) ? result.references : [],
        followUps: Array.isArray(result.followUps) ? result.followUps : [],
      };
      session.messages.push(assistantMsg);
      session.messages = session.messages.slice(-40);
      saveSession(session);
      if (result.rateLimit) actions.updateQuota(result.rateLimit);
      ui.status.textContent = "";
      actions.appendMessageToLog(assistantMsg);
    } catch (error) {
      if (state.request !== controller) return;
      if (controller.signal.aborted) {
        actions.stopRequest();
        return;
      }
      actions.recoverAbortedTurn();
      actions.rebuildLog(true);
      if (error.rateLimit) actions.updateQuota(error.rateLimit);
      if (error.status === 429 && error.retryAfter > 0) {
        ui.retry.hidden = false;
        actions.startCooldown(error.retryAfter);
      } else {
        ui.status.textContent = error.name === "TimeoutError"
          ? "Trợ lý mất quá nhiều thời gian. Hãy thử gửi lại."
          : error instanceof TypeError ? "Không kết nối được với trợ lý. Hãy thử lại." : error.message;
        ui.retry.hidden = false;
      }
    } finally {
      // Lượt đã dừng không được xóa controller, typing hoặc trạng thái pending của lượt kế tiếp.
      if (state.request === controller) {
        state.typingEl?.remove();
        state.typingEl = null;
        state.request = null;
        state.pendingQuestion = "";
        if (state.pending) actions.setSendPendingUi(false);
      }
    }
  }

  return { setSendPendingUi, recoverAbortedTurn, stopRequest, handleSubmit };
}

/**
 * Quản lý dialog, focus và chế độ hiển thị.
 * @param {object} chat Phiên, DOM, trạng thái và thao tác của widget.
 * @returns {object} Các thao tác của bộ điều khiển.
 */
function createPanelController({ session, ui, state, actions }) {
  /** Áp dụng trạng thái giao diện (open/expanded/modal/docked) và báo cho sơ đồ xung quanh. @param {boolean} [focusChat=false] Focus khi mở chủ động. @returns {void} */
  function setMode(focusChat = false) {
    const mode = mobileMedia.matches ? "open" : session.mode;
    const mustBeModal = narrowMedia.matches || mode === "expanded";
    const focused = document.activeElement;
    const opening = !ui.panel.open;

    if (ui.panel.open && state.modal !== mustBeModal) ui.panel.close();
    ui.root.dataset.state = mode;
    document.documentElement.dataset.chatState = mode;
    ui.launcher.setAttribute("aria-expanded", "true");

    if (!ui.panel.open) {
      state.modal = mustBeModal;
      if (state.modal) ui.panel.showModal();
      else ui.panel.show();
    }

    ui.expand.hidden = mobileMedia.matches;
    const expandedIcon = mode === "expanded"
      ? ["M4 14h6v6", "M20 10h-6V4", "M14 10l7-7", "M10 14l-7 7"]
      : ["M15 3h6v6", "M9 21H3v-6", "M21 3l-7 7", "M3 21l7-7"];
    ui.expand.replaceChildren(createSvgIcon(expandedIcon));
    nameControl(ui.expand, mode === "expanded" ? "Thu về bảng nhỏ" : "Mở rộng");

    actions.syncViewport();
    window.dispatchEvent(new CustomEvent("ie104:chat-layout"));

    if (focused === ui.expand && ui.expand.hidden) ui.input.focus({ preventScroll: true });
    else if (ui.panel.contains(focused) && focused !== ui.panel) focused.focus({ preventScroll: true });
    else if (focusChat) ui.input.focus({ preventScroll: true });
    else if (opening && !state.modal) {
      if (document.activeElement instanceof HTMLElement && ui.panel.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      if (focused instanceof HTMLElement && focused !== document.body) focused.focus({ preventScroll: true });
    }
  }

  /** Mở hộp thoại chat và đồng bộ hạn mức lượt hỏi từ server. @returns {void} */
  function openChat() {
    actions.renderContext();
    session.mode = "open";
    saveSession(session);
    actions.setMode(true);
    actions.rebuildLog(true);
    fetchChatStatus().then(/** Cập nhật hạn mức nếu endpoint trả trạng thái hợp lệ. @param {object|null} info Trạng thái server. @returns {void} */ info => { if (info?.rateLimit) actions.updateQuota(info.rateLimit); });
  }

  /** Đóng hộp thoại chat và khôi phục focus về nút mở nếu cần. @param {boolean} [restoreFocus=true] Trả focus về launcher. @returns {void} */
  function closeChat(restoreFocus = true) {
    if (ui.panel.open) ui.panel.close();
    ui.root.dataset.state = "collapsed";
    delete document.documentElement.dataset.chatState;
    ui.launcher.setAttribute("aria-expanded", "false");
    ui.confirm.hidden = true;
    session.mode = "collapsed";
    saveSession(session);
    window.dispatchEvent(new CustomEvent("ie104:chat-layout"));
    if (restoreFocus && !ui.launcher.hidden) ui.launcher.focus({ preventScroll: true });
  }

  /** Giữ khung nhập liệu phía trên bàn phím ảo di động qua visualViewport. @returns {void} */
  function syncViewport() {
    const viewport = window.visualViewport;
    if (mobileMedia.matches && viewport && viewport.scale === 1) {
      ui.root.style.setProperty("--chat-viewport-height", viewport.height + "px");
      ui.root.style.setProperty("--chat-viewport-top", viewport.offsetTop + "px");
    } else {
      ui.root.style.removeProperty("--chat-viewport-height");
      ui.root.style.removeProperty("--chat-viewport-top");
    }
  }

  /** Đồng bộ ẩn/hiện chat khi sơ đồ bật hoặc thoát toàn màn hình mà không làm mất chế độ open. @param {boolean} expanded Trạng thái phóng to sơ đồ. @returns {void} */
  function syncExpandedMapState(expanded) {
    ui.launcher.hidden = expanded;
    if (expanded) {
      state.wasOpenBeforeExpand = session.mode !== "collapsed";
      if (ui.panel.open) ui.panel.close();
      ui.root.dataset.state = "collapsed";
      delete document.documentElement.dataset.chatState;
    } else if (state.wasOpenBeforeExpand) {
      state.wasOpenBeforeExpand = false;
      actions.setMode(false);
    }
  }

  /** Kiểm tra con trỏ nằm trên backdrop của modal. @param {MouseEvent} event Sự kiện chuột. @returns {boolean} True nếu ngoài panel. */
  function outsidePanel(event) {
    const rect = ui.panel.getBoundingClientRect();
    return event.target === ui.panel && (
      event.clientX < rect.left || event.clientX >= rect.right
      || event.clientY < rect.top || event.clientY >= rect.bottom
    );
  }

  /** Đóng dialog khi nhấn Escape có kiểm soát xác nhận xóa. @param {Event} event Sự kiện cancel/keydown. @returns {void} */
  function handleCancel(event) {
    event.preventDefault();
    if (!ui.confirm.hidden) {
      ui.confirm.hidden = true;
      ui.reset.focus();
    } else {
      actions.closeChat(true);
    }
  }

  return { setMode, openChat, closeChat, syncViewport, syncExpandedMapState, outsidePanel, handleCancel };
}

/**
 * Gắn sự kiện DOM và lifecycle vào các bộ điều khiển.
 * @param {object} chat Phiên, DOM, trạng thái và thao tác của widget.
 * @returns {void} Không trả về giá trị.
 */
function bindChatEvents({ session, ui, state, actions }) {
  ui.launcher.addEventListener("click", actions.openChat);
  ui.expand.addEventListener("click", /** Đổi giữa bảng nhỏ và chế độ mở rộng. @returns {void} */ () => {
    session.mode = session.mode === "expanded" ? "open" : "expanded";
    saveSession(session);
    actions.setMode(false);
  });
  ui.collapse.addEventListener("click", /** Thu gọn panel và trả focus về launcher. @returns {void} */ () => actions.closeChat(true));
  ui.reset.addEventListener("click", /** Hiển thị xác nhận xóa hoặc focus ô nhập khi hội thoại trống. @returns {void} */ () => {
    if (!session.messages.length && !ui.input.value.trim()) { ui.input.focus(); return; }
    ui.confirm.hidden = !ui.confirm.hidden;
    if (!ui.confirm.hidden) ui.keep.focus();
    else ui.reset.focus();
  });
  ui.keep.addEventListener("click", /** Hủy xác nhận và trả focus về nút hội thoại mới. @returns {void} */ () => { ui.confirm.hidden = true; ui.reset.focus(); });
  ui.clear.addEventListener("click", /** Xóa hội thoại và bản nháp rồi dựng lại log trống. @returns {void} */ () => {
    if (state.pending) return;
    session.messages = [];
    session.lastContextKey = contextKeyOf(pageContext());
    ui.input.value = "";
    ui.confirm.hidden = true;
    ui.retry.hidden = true;
    ui.status.textContent = "";
    actions.saveDraft();
    actions.rebuildLog(false);
    ui.input.focus();
  });
  ui.send.addEventListener("click", /** Dừng lượt hiện tại và giữ câu hỏi ngay lập tức. @param {MouseEvent} event Sự kiện bấm nút. @returns {void} */ (event) => {
    if (!state.pending) return;
    // Khôi phục đổi nút thành submit: chặn default để cùng click không gửi lại bản nháp.
    event.preventDefault();
    actions.stopRequest();
  });
  ui.retry.addEventListener("click", /** Focus ô nhập và gửi lại câu hỏi đã giữ. @returns {void} */ () => {
    ui.input.focus();
    ui.form.requestSubmit();
  });
  ui.scrollFab.addEventListener("click", /** Cuộn log đến tin nhắn mới nhất. @returns {void} */ () => {
    ui.messages.scrollTop = ui.messages.scrollHeight;
    actions.syncScrollFab();
  });
  ui.messages.addEventListener("scroll", actions.syncScrollFab, { passive: true });
  ui.messages.addEventListener("click", actions.handleMessageClick);
  ui.input.addEventListener("input", actions.saveDraft);
  ui.input.addEventListener("keydown", actions.handleInputKey);
  ui.form.addEventListener("submit", actions.handleSubmit);
  ui.panel.addEventListener("cancel", actions.handleCancel);
  ui.panel.addEventListener("close", /** Đồng bộ trạng thái launcher sau khi dialog đóng. @returns {void} */ () => {
    if (!ui.panel.open && ui.root.dataset.state !== "collapsed" && !state.wasOpenBeforeExpand) {
      ui.root.dataset.state = "collapsed";
      delete document.documentElement.dataset.chatState;
      ui.launcher.setAttribute("aria-expanded", "false");
    }
  });
  ui.panel.addEventListener("keydown", /** Xử lý Escape cho panel không dùng modal. @param {Event} event Sự kiện trình duyệt. @returns {void} */ (event) => {
    if (!state.modal && event.key === "Escape") actions.handleCancel(event);
  });
  ui.panel.addEventListener("pointerdown", /** Ghi nhận thao tác bắt đầu trên backdrop. @param {Event} event Sự kiện trình duyệt. @returns {void} */ (event) => {
    state.backdropDown = state.modal && actions.outsidePanel(event);
  });
  ui.panel.addEventListener("click", /** Đóng modal khi cả nhấn và thả đều trên backdrop. @param {Event} event Sự kiện trình duyệt. @returns {void} */ (event) => {
    if (state.backdropDown && actions.outsidePanel(event)) actions.closeChat(true);
    state.backdropDown = false;
  });
  mobileMedia.addEventListener("change", /** Áp dụng lại chế độ panel khi đổi breakpoint di động. @returns {void} */ () => { if (ui.panel.open) actions.setMode(false); });
  narrowMedia.addEventListener("change", /** Áp dụng lại kiểu modal khi đổi breakpoint hẹp. @returns {void} */ () => { if (ui.panel.open) actions.setMode(false); });
  document.addEventListener("fullscreenchange", /** Đồng bộ panel với trạng thái toàn màn hình của trang. @returns {void} */ () => actions.syncExpandedMapState(Boolean(document.fullscreenElement)));
  window.addEventListener("ie104:mindmap-expanded", /** Đồng bộ panel khi sơ đồ đổi chế độ mở rộng. @param {Event} event Sự kiện trình duyệt. @returns {void} */ (event) => actions.syncExpandedMapState(Boolean(event.detail?.expanded)));
  window.addEventListener("ie104:context-change", actions.renderContext);
  window.addEventListener("pagehide", /** Khôi phục câu hỏi đang gửi trước khi rời trang. @returns {void} */ () => {
    actions.recoverAbortedTurn();
    ui.status.textContent = "";
    ui.retry.hidden = true;
  });
  window.addEventListener("pageshow", /** Khôi phục phiên và giao diện khi quay lại từ bộ nhớ trang. @param {Event} event Sự kiện trình duyệt. @returns {void} */ (event) => {
    if (!event.persisted) return;
    actions.recoverAbortedTurn();
    Object.assign(session, readSession());
    ui.input.value = session.draft;
    ui.confirm.hidden = true;
    actions.syncInputUi();
    actions.renderContext();
    if (session.mode === "collapsed") actions.closeChat(false);
    else actions.setMode(false);
    actions.rebuildLog(true);
  });
  window.visualViewport?.addEventListener("resize", actions.syncViewport);
  window.visualViewport?.addEventListener("scroll", actions.syncViewport);
}

/**
 * Khôi phục giao diện và theo dõi tiêu đề trang.
 * @param {object} chat Phiên, DOM, trạng thái và thao tác của widget.
 * @returns {void} Không trả về giá trị.
 */
function initializeChatView({ session, ui, actions }) {
  actions.syncInputUi();
  actions.renderContext();
  if (session.mode !== "collapsed") {
    actions.setMode(false);
    fetchChatStatus().then(/** Cập nhật hạn mức nếu endpoint trả trạng thái hợp lệ. @param {object|null} info Trạng thái server. @returns {void} */ info => { if (info?.rateLimit) actions.updateQuota(info.rateLimit); });
  }
  actions.rebuildLog(true);

  const heading = document.querySelector("h1");
  if (heading) {
    new MutationObserver(actions.renderContext).observe(heading, { childList: true, subtree: true, characterData: true });
  }
}

/** Khởi tạo và kết nối các bộ điều khiển widget. @returns {void} */
function mountChat() {
  const session = readSession();
  const ui = createChatElements(session.draft);
  const state = {
    pending: false,
    pendingQuestion: "",
    request: null,
    modal: false,
    backdropDown: false,
    typingEl: null,
    followUpsEl: null,
    cooldownTimer: 0,
    cooldownLeft: 0,
    wasOpenBeforeExpand: false,
  };

  // Nối đủ thao tác dùng chung trước khi khởi tạo hoặc nhận sự kiện.
  const chat = { session, ui, state, actions: {} };
  Object.assign(chat.actions, createComposerController(chat));
  Object.assign(chat.actions, createMessageLogController(chat));
  Object.assign(chat.actions, createRequestController(chat));
  Object.assign(chat.actions, createPanelController(chat));
  bindChatEvents(chat);
  initializeChatView(chat);
}

document.addEventListener("DOMContentLoaded", mountChat);
