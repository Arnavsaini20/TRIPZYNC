(function () {
  var THEME_KEY = "sr_theme";
  var DARK = "dark";
  var LIGHT = "light";

  function getStoredTheme() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      return saved === DARK || saved === LIGHT ? saved : null;
    } catch (e) {
      return null;
    }
  }

  function getPreferredTheme() {
    var saved = getStoredTheme();
    if (saved) return saved;
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return DARK;
    }
    return LIGHT;
  }

  function applyTheme(theme) {
    var resolved = theme === DARK ? DARK : LIGHT;
    document.documentElement.setAttribute("data-theme", resolved);
    try {
      localStorage.setItem(THEME_KEY, resolved);
    } catch (e) {
      // Ignore storage failures.
    }
    return resolved;
  }

  function mountThemeToggle() {
    if (document.getElementById("sr-theme-toggle")) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "sr-theme-toggle";
    btn.className = "sr-theme-toggle-btn";
    btn.setAttribute("aria-label", "Toggle dark mode");

    function syncLabel() {
      var current = document.documentElement.getAttribute("data-theme") === DARK ? DARK : LIGHT;
      btn.textContent = current === DARK ? "Light mode" : "Dark mode";
    }

    btn.addEventListener("click", function () {
      var current = document.documentElement.getAttribute("data-theme") === DARK ? DARK : LIGHT;
      applyTheme(current === DARK ? LIGHT : DARK);
      syncLabel();
    });

    document.body.appendChild(btn);
    syncLabel();
  }

  function initTheme() {
    applyTheme(getPreferredTheme());
    mountThemeToggle();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTheme);
  } else {
    initTheme();
  }
})();
