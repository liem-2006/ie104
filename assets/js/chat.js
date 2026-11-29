import { courseUrl, element, lecturerUrl, readTopicQuery, topicUrl } from "./data.js";

const storageKey = "ie104.chat.v1";
const endpoint = new URL("../../api/chat", import.meta.url);
const narrow = matchMedia("(max-width: 1023px)");
const mobile = matchMedia("(max-width: 767px)");

/** Read the conversation and preferred layout for this tab. @returns {object} Session data. */
function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (Array.isArray(saved?.messages) && typeof saved.draft === "string") {
      const mode = ["open", "expanded"].includes(saved.mode) ? saved.mode : "collapsed";
      return { messages: saved.messages, draft: saved.draft, mode };
    }
  } catch {
    // Storage can be blocked or contain an older, invalid record.
  }
  return { messages: [], draft: "", mode: "collapsed" };
}

/** Persist the conversation for navigation and reload. @param {object} session Session data. @returns {void} */
function saveSession(session) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(session));
  } catch {
    // The mounted chat remains usable when storage is unavailable.
  }
}

/** Read only contextual parameters supported by the current page. @returns {object} Page context. */
function pageContext() {
  const page = document.body.id;
  const query = new URLSearchParams(location.search);
  if (page === "page-topic-detail") return readTopicQuery();
  if (page === "page-lecturer-detail") return { email: query.get("email") };
  if (page === "page-courses") return { course: query.get("code") };
  return {};
}

/** Build a local URL from a validated reference. @param {object} ref Reference. @returns {URL|null} Link. */
function referenceUrl(ref) {
  if (ref.kind === "course" && ref.code) return new URL(courseUrl(ref.code));
  if (ref.kind === "lecturer" && ref.email) return new URL(lecturerUrl(ref.email));
  if (!["topic", "node"].includes(ref.kind) || !ref.group || !ref.topic || !ref.email) return null;
  const url = new URL(topicUrl({ id: ref.group }, { name: ref.topic, lecturer: { email: ref.email } }));
  if (ref.kind === "node" && /^\d+(\.\d+)*$/.test(ref.path)) url.searchParams.set("chatNode", ref.path);
  return url;
}

/** Create a chat control. @param {string} name Class suffix. @param {string} text Label. @returns {HTMLButtonElement} Control. */
function control(name, text) {
  const button = element("button", "chat__" + name, text);
  button.type = "button";
  return button;
}

/** Label a symbol button for pointer and keyboard users. @param {HTMLButtonElement} button Icon control. @param {string} label Action name. @returns {void} */
function nameControl(button, label) {
  button.setAttribute("aria-label", label);
  button.dataset.tooltip = label;
}

/** Build a control with a visual symbol and an accessible action name. @param {string} name Class suffix. @param {string} symbol Visible character. @param {string} label Action name. @returns {HTMLButtonElement} Control. */
function iconControl(name, symbol, label) {
  const button = control(name, "");
  const icon = element("span", "chat__icon", symbol);
  icon.setAttribute("aria-hidden", "true");
  button.append(icon);
  nameControl(button, label);
  return button;
}

/** Send a bounded request. @param {object} payload Request. @param {AbortSignal} signal Navigation cancellation. @returns {Promise<object>} Answer and references. */
async function askChat(payload, signal) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(34000)]),
  });
  if (response.status === 429) throw new Error("Đã hết lượt hỏi tạm thời. Hãy thử lại sau.");
  if (response.status === 503) throw new Error("Trợ lý chưa sẵn sàng. Hãy thử lại sau.");
  if (response.status === 504) throw new Error("Trợ lý mất quá nhiều thời gian. Hãy thử gửi lại.");
  if (!response.ok) throw new Error("Trợ lý chưa trả lời được. Bạn có thể thử gửi lại.");
  const result = await response.json();
  if (typeof result.answer !== "string" || !result.answer.trim()) throw new Error("Trợ lý trả lời trống. Hãy thử gửi lại.");
  return result;
}

/** Build and connect the chat widget across all pages. @returns {void} */
function mountChat() {
  const session = readSession();
  const root = element("aside", "chat");
  root.id = "ie104-chat";
  root.dataset.state = "collapsed";
  const launcher = control("launcher", "Hỏi trợ lý");
  const launcherIcon = element("span", "chat__launcher-icon");
  launcherIcon.setAttribute("aria-hidden", "true");
  launcher.prepend(launcherIcon);
  launcher.setAttribute("aria-haspopup", "dialog");
  const panel = element("dialog", "chat__panel");
  panel.id = "chat-panel";
  launcher.setAttribute("aria-controls", panel.id);
  launcher.setAttribute("aria-expanded", "false");
  const header = element("header", "chat__header");
  const title = element("h2", "chat__title", "Trợ lý UIT Discovery");
  title.id = "chat-title";
  title.tabIndex = -1;
  panel.setAttribute("aria-labelledby", title.id);
  const context = element("p", "chat__context");
  const controls = element("div", "chat__controls");
  const expand = iconControl("expand", "⤢", "Mở rộng");
  const collapse = iconControl("collapse", "−", "Thu gọn");
  const reset = iconControl("reset", "✎", "Hội thoại mới");
  controls.append(reset, expand, collapse);
  header.append(title, controls, context);

  const confirm = element("section", "chat__confirm");
  confirm.hidden = true;
  const keep = control("keep", "Hủy");
  const clear = control("clear", "Xóa và bắt đầu lại");
  confirm.append(element("p", "", "Xóa hội thoại và bản nháp trong tab này?"), keep, clear);

  const messages = element("div", "chat__messages");
  messages.tabIndex = 0;
  messages.setAttribute("role", "log");
  messages.setAttribute("aria-label", "Hội thoại");
  const suggestions = element("div", "chat__suggestions");
  const status = element("p", "chat__status");
  status.setAttribute("role", "status");
  const retry = control("retry", "Thử lại");
  retry.hidden = true;
  const form = element("form", "chat__composer");
  const input = element("textarea", "chat__input");
  input.setAttribute("aria-label", "Câu hỏi");
  input.placeholder = "Nhập câu hỏi…";
  input.maxLength = 1000;
  input.rows = 2;
  input.value = session.draft;
  const send = control("send", "Gửi");
  send.type = "submit";
  form.append(input, send);
  panel.append(header, confirm, suggestions, messages, status, retry, form);
  root.append(launcher, panel);
  document.body.append(root);

  let pending = false;
  let request = null;
  let modal = false;
  let backdropDown = false;

  /** Display the conversation and verified links. @param {boolean} follow Scroll to latest. @returns {void} */
  function renderMessages(follow) {
    const previousScroll = messages.scrollTop;
    const fragment = document.createDocumentFragment();
    for (const message of session.messages) {
      const user = message.role === "user";
      const item = element("article", "chat__message" + (user ? " chat__message--user" : ""));
      item.append(element("strong", "", user ? "Bạn" : "Trợ lý"), element("p", "", message.text));
      const links = element("ul", "chat__references");
      for (const ref of message.references || []) {
        const url = referenceUrl(ref);
        if (!url) continue;
        const row = element("li");
        const link = element("a", "", ref.kind === "node" ? "Xem trên sơ đồ · " + ref.label : ref.label);
        link.href = url.href;
        row.append(link);
        links.append(row);
      }
      if (links.childElementCount) item.append(links);
      fragment.append(item);
    }
    messages.replaceChildren(fragment);
    suggestions.hidden = session.messages.length > 0;
    messages.scrollTop = follow ? messages.scrollHeight : previousScroll;
  }

  /** Update displayed page and suggested questions. @returns {void} */
  function renderContext() {
    const current = pageContext();
    const page = document.body.id;
    const heading = document.querySelector("h1")?.textContent.trim();
    context.textContent = "Đang xem · " + (current.topic || current.course || heading || document.title);
    const ideas = page === "page-topic-detail"
      ? ["Em nên học nhánh nào trước?", "Giảng viên này còn hướng dẫn đề tài nào?"]
      : page === "page-lecturer-detail"
        ? ["Giảng viên này hướng dẫn những đề tài nào?", "Có thông tin nghiên cứu nào về giảng viên này?"]
        : ["Em đã học CS114. Có đề tài nào phù hợp?", "Có những nhóm nghiên cứu nào?"];
    suggestions.replaceChildren();
    for (const idea of ideas) {
      const button = control("suggestion", idea);
      button.addEventListener("click", fillSuggestion);
      suggestions.append(button);
    }
  }

  /** Use a suggested question as the draft. @param {Event} event Button click. @returns {void} */
  function fillSuggestion(event) {
    input.value = event.currentTarget.textContent;
    saveDraft();
    input.focus();
  }

  /** Save the current draft. @returns {void} */
  function saveDraft() {
    session.draft = input.value;
    saveSession(session);
  }

  /** Apply the saved layout and manage focus according to dialog modality. @param {boolean} [focusChat=false] Focus requested by user. @returns {void} */
  function setMode(focusChat = false) {
    const state = mobile.matches ? "open" : session.mode;
    const mustBeModal = narrow.matches || state === "expanded";
    const focused = document.activeElement;
    const opening = !panel.open;
    if (panel.open && modal !== mustBeModal) panel.close();
    root.dataset.state = state;
    document.documentElement.dataset.chatState = state;
    launcher.setAttribute("aria-expanded", "true");
    if (!panel.open) {
      modal = mustBeModal;
      if (modal) panel.showModal();
      else panel.show();
    }
    expand.hidden = mobile.matches;
    expand.firstElementChild.textContent = state === "expanded" ? "⤡" : "⤢";
    nameControl(expand, state === "expanded" ? "Thu về bảng nhỏ" : "Mở rộng");
    syncViewport();
    if (focused === expand && expand.hidden) title.focus({ preventScroll: true });
    else if (panel.contains(focused) && focused !== panel) focused.focus({ preventScroll: true });
    else if (focusChat || mustBeModal) title.focus({ preventScroll: true });
    else if (opening && focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }

  /** Open the widget by user request. @returns {void} */
  function openChat() {
    renderContext();
    session.mode = "open";
    saveSession(session);
    setMode(true);
    renderMessages(true);
  }

  /** Close the widget and restore focus. @param {boolean} [restoreFocus=true] Return to launcher. @returns {void} */
  function closeChat(restoreFocus = true) {
    if (panel.open) panel.close();
    root.dataset.state = "collapsed";
    delete document.documentElement.dataset.chatState;
    launcher.setAttribute("aria-expanded", "false");
    confirm.hidden = true;
    session.mode = "collapsed";
    saveSession(session);
    if (restoreFocus && !launcher.hidden) launcher.focus({ preventScroll: true });
  }

  /** Ignore late or duplicate submissions and keep the draft on errors. @param {SubmitEvent} event Submit. @returns {Promise<void>} */
  async function handleSubmit(event) {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || pending) return;
    saveDraft();
    confirm.hidden = true;
    pending = true;
    const active = new AbortController();
    request = active;
    send.disabled = true;
    reset.disabled = true;
    retry.hidden = true;
    status.textContent = "Đang trả lời…";
    try {
      renderContext();
      const history = session.messages.slice(-12);
      const references = history.filter(message => message.role === "assistant").at(-1)?.references || [];
      const result = await askChat({ question, context: pageContext(), history, references }, active.signal);
      if (active.signal.aborted) return;
      const follow = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 80;
      session.messages.push({ role: "user", text: question }, {
        role: "assistant",
        text: result.answer,
        references: Array.isArray(result.references) ? result.references : [],
      });
      session.messages = session.messages.slice(-40);
      if (input.value.trim() === question) input.value = "";
      saveDraft();
      status.textContent = "";
      renderMessages(follow);
    } catch (error) {
      if (active.signal.aborted) return;
      status.textContent = error.name === "TimeoutError"
        ? "Trợ lý mất quá nhiều thời gian. Hãy thử gửi lại."
        : error instanceof TypeError ? "Không kết nối được với trợ lý. Hãy thử lại." : error.message;
      retry.hidden = false;
    } finally {
      request = null;
      pending = false;
      send.disabled = false;
      reset.disabled = false;
    }
  }

  /** Interpret Enter without interrupting input-method composition. @param {KeyboardEvent} event Keydown. @returns {void} */
  function handleInputKey(event) {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    form.requestSubmit();
  }

  /** Offer confirmation only when there is something to clear. @returns {void} */
  function confirmReset() {
    if (!session.messages.length && !input.value.trim()) {
      input.focus();
      return;
    }
    confirm.hidden = !confirm.hidden;
    if (!confirm.hidden) keep.focus();
    else reset.focus();
  }

  /** Dismiss confirmation while retaining the conversation. @returns {void} */
  function cancelReset() {
    confirm.hidden = true;
    reset.focus();
  }

  /** Start over once the user confirms. @returns {void} */
  function resetChat() {
    if (pending) return;
    session.messages = [];
    input.value = "";
    confirm.hidden = true;
    retry.hidden = true;
    status.textContent = "";
    saveDraft();
    renderMessages(false);
    input.focus();
  }

  /** Apply modal semantics to the new viewport. @returns {void} */
  function handleResize() {
    if (panel.open) setMode();
  }

  /** Keep the composer above the mobile keyboard. @returns {void} */
  function syncViewport() {
    const viewport = window.visualViewport;
    if (mobile.matches && viewport && viewport.scale === 1) {
      root.style.setProperty("--chat-viewport-height", viewport.height + "px");
      root.style.setProperty("--chat-viewport-top", viewport.offsetTop + "px");
    } else {
      root.style.removeProperty("--chat-viewport-height");
      root.style.removeProperty("--chat-viewport-top");
    }
  }

  /** Abort a request from a page that is leaving the active session. @returns {void} */
  function suspendChat() {
    request?.abort();
    status.textContent = "";
    retry.hidden = true;
  }

  /** Handle existing page history and fullscreen state. @returns {void} */
  function handleFullscreen() {
    launcher.hidden = Boolean(document.fullscreenElement);
    if (launcher.hidden && panel.open) closeChat(false);
  }

  /** Open internal references and reveal nodes in-place when possible. @param {MouseEvent} event Click. @returns {void} */
  function followReference(event) {
    const anchor = event.target.closest("a");
    if (!anchor || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = new URL(anchor.href);
    const node = target.searchParams.get("chatNode");
    if (!node) return;
    closeChat(false);
    if (document.body.id !== "page-topic-detail") return;
    const here = readTopicQuery();
    const next = readTopicQuery(target.search);
    if (here.group !== next.group || here.topic !== next.topic || here.email !== next.email) return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent("ie104:chat-node", { detail: node.split(".").map(Number) }));
  }

  /** Record whether interaction starts on the modal backdrop. @param {PointerEvent} event Pointer start. @returns {void} */
  function handlePointerDown(event) {
    backdropDown = modal && outsidePanel(event);
  }

  /** Dismiss modal only when click starts and ends outside. @param {MouseEvent} event Click. @returns {void} */
  function handleBackdropClick(event) {
    if (backdropDown && outsidePanel(event)) closeChat();
    backdropDown = false;
  }

  /** Distinguish the native backdrop from the dialog surface. @param {MouseEvent} event Pointer position. @returns {boolean} Outside. */
  function outsidePanel(event) {
    const rect = panel.getBoundingClientRect();
    return event.target === panel && (event.clientX < rect.left || event.clientX >= rect.right
      || event.clientY < rect.top || event.clientY >= rect.bottom);
  }

  /** Toggle panel width while keeping the conversation mounted. @returns {void} */
  function toggleExpand() {
    session.mode = session.mode === "expanded" ? "open" : "expanded";
    saveSession(session);
    setMode();
  }

  /** Route native Escape through controlled dismissal. @param {Event} event Cancel. @returns {void} */
  function handleCancel(event) {
    event.preventDefault();
    if (confirm.hidden) closeChat();
    else cancelReset();
  }

  /** Dismiss non-modal chat by keyboard from within the widget. @param {KeyboardEvent} event Keydown. @returns {void} */
  function handlePanelKey(event) {
    if (!modal && event.key === "Escape") handleCancel(event);
  }

  /** Refresh conversation when the browser restores a cached page. @param {PageTransitionEvent} event Page show. @returns {void} */
  function restoreConversation(event) {
    if (!event.persisted) return;
    Object.assign(session, readSession());
    input.value = session.draft;
    confirm.hidden = true;
    renderContext();
    if (session.mode === "collapsed") closeChat(false);
    else setMode();
    renderMessages(true);
  }

  launcher.addEventListener("click", openChat);
  expand.addEventListener("click", toggleExpand);
  /** Close via the widget button. @returns {void} */
  function handleCollapse() {
    closeChat();
  }
  collapse.addEventListener("click", handleCollapse);
  reset.addEventListener("click", confirmReset);
  keep.addEventListener("click", cancelReset);
  clear.addEventListener("click", resetChat);
  /** Submit the retained draft again after a failed request. @returns {void} */
  function retryDraft() {
    input.focus();
    form.requestSubmit();
  }
  retry.addEventListener("click", retryDraft);
  input.addEventListener("input", saveDraft);
  input.addEventListener("keydown", handleInputKey);
  panel.addEventListener("cancel", handleCancel);
  panel.addEventListener("keydown", handlePanelKey);
  panel.addEventListener("pointerdown", handlePointerDown);
  panel.addEventListener("click", handleBackdropClick);
  messages.addEventListener("click", followReference);
  form.addEventListener("submit", handleSubmit);
  mobile.addEventListener("change", handleResize);
  narrow.addEventListener("change", handleResize);
  document.addEventListener("fullscreenchange", handleFullscreen);
  window.addEventListener("pageshow", restoreConversation);
  window.addEventListener("pagehide", suspendChat);
  window.visualViewport?.addEventListener("resize", syncViewport);
  window.visualViewport?.addEventListener("scroll", syncViewport);
  renderContext();
  if (session.mode !== "collapsed") setMode();
  renderMessages(true);

  // Profile and course pages may update their heading after loading JSON.
  const heading = document.querySelector("h1");
  if (heading) new MutationObserver(renderContext).observe(heading, { childList: true, subtree: true, characterData: true });
}

document.addEventListener("DOMContentLoaded", mountChat);
