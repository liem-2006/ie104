/**
 * Chuyển URL Giới thiệu cũ sang trang hiện hành, giữ tham số và vị trí neo.
 * @returns {void}
 */
function redirectAboutPage() {
  const destination = new URL("../about.html", import.meta.url);
  destination.search = location.search;
  destination.hash = location.hash;
  location.replace(destination.href);
}

redirectAboutPage();
