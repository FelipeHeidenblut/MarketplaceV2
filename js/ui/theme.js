'use strict';
(function () {
  var KEY = 'marketplace.theme';
  var root = document.documentElement;

  function preferred() {
    try {
      var saved = localStorage.getItem(KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (_) {}
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function apply(theme, persist) {
    var next = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = next;
    root.style.colorScheme = next;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#0f1115' : '#fafafa');
    if (persist) {
      try { localStorage.setItem(KEY, next); } catch (_) {}
    }
    var btn = document.getElementById('themeToggle');
    if (btn) {
      var isDark = next === 'dark';
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('title', isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro');
      var label = btn.querySelector('.theme-toggle-label');
      if (label) label.textContent = isDark ? 'Escuro' : 'Claro';
    }
  }

  apply(preferred(), false);

  function bind() {
    apply(root.dataset.theme || preferred(), false);
    var btn = document.getElementById('themeToggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      apply(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();
