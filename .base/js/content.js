/* ============================================================
   CONTENT.JS — Загрузка контента разделов из Supabase
   ------------------------------------------------------------
   Таблица "content" (создаётся в Supabase):

     id           uuid  primary key
     section      text  — раздел ('animals','plants','fungi',
                          'maps','about','contacts','mammals',
                          'birds','fishes','insects','home')
     block_type   text  — 'title' | 'heading' | 'paragraph' |
                          'info' | 'list' | 'table' | 'cards' |
                          'meta'
     title        text  — заголовок (для heading / title)
     text         text  — содержимое (для list — по строкам,
                          для table — JSON-массив, для cards — JSON)
     image        text  — URL картинки (необязательно)
     sort_order   int   — порядок вывода

   Если таблица не создана или пуста — страница показывает
   статический контент (фолбэк). Как только в таблице появятся
   строки, они автоматически заменят статику.
   ============================================================ */

(function () {
  "use strict";

  var _client = null;

  function getClient() {
    if (_client) return _client;
    var cfg = window.SUPABASE_CONFIG || {};
    if (!cfg.configured || !window.supabase) return null;
    _client = window.supabase.createClient(cfg.url, cfg.anonKey);
    return _client;
  }

  function currentSection() {
    var main = document.querySelector("main[data-section]");
    return main ? main.getAttribute("data-section") : null;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  function blockHTML(r) {
    var t = (r.block_type || "").toLowerCase();
    var title = escapeHtml(r.title);
    var text = r.text == null ? "" : String(r.text);

    switch (t) {
      case "title":
        return "<h1>" + escapeHtml(text || title) + "</h1>";

      case "heading":
        return '<h2 class="content-h2">' + title + "</h2>";

      case "paragraph":
        return "<p>" + escapeHtml(text) + "</p>";

      case "info":
        return '<div class="info-box">' + escapeHtml(text) + "</div>";

      case "list":
        var items = text.split("\n").filter(function (s) { return s.trim(); });
        return '<ul class="wiki-list">' + items.map(function (i) {
          return "<li>" + escapeHtml(i) + "</li>";
        }).join("") + "</ul>";

      case "table":
        var rows = [];
        try { rows = JSON.parse(text); } catch (e) { rows = []; }
        if (!rows.length) return "";
        var head = rows[0];
        var body = rows.slice(1);
        return '<table class="wiki-table"><thead><tr>' +
          head.map(function (h) { return "<th>" + escapeHtml(h) + "</th>"; }).join("") +
          "</tr></thead><tbody>" +
          body.map(function (row) {
            return "<tr>" + row.map(function (c) {
              return "<td>" + escapeHtml(c) + "</td>";
            }).join("") + "</tr>";
          }).join("") +
          "</tbody></table>";

      case "cards":
        var cards = [];
        try { cards = JSON.parse(text); } catch (e) { cards = []; }
        if (!cards.length) return "";
        return '<div class="cards-grid">' + cards.map(function (c) {
          var icon = escapeHtml(c.icon || "");
          var ct = escapeHtml(c.title || "");
          var cx = escapeHtml(c.text || "");
          return '<div class="category-card">' +
            (icon ? '<div class="category-icon">' + icon + "</div>" : "") +
            (ct ? "<h3>" + ct + "</h3>" : "") +
            (cx ? "<p>" + cx + "</p>" : "") +
            "</div>";
        }).join("") + "</div>";

      case "meta":
        return '<p class="page-meta">' + escapeHtml(text) + "</p>";

      default:
        return "";
    }
  }

  function render(rows) {
    var main = document.querySelector("main[data-section] .content_main") ||
               document.querySelector(".content_main");
    if (!main) return;

    var breadcrumb = main.querySelector(".breadcrumb");
    var html = breadcrumb ? breadcrumb.outerHTML : "";

    var hasTitle = rows.some(function (r) {
      return (r.block_type || "").toLowerCase() === "title";
    });

    rows.forEach(function (r) {
      html += blockHTML(r);
    });

    if (!hasTitle) {
      html += "<h1>" + escapeHtml(currentSection()) + "</h1>";
    }

    main.innerHTML = html;
  }

  function init() {
    var section = currentSection();
    if (!section) return;

    var client = getClient();
    if (!client) return;

    client
      .from("content")
      .select("*")
      .eq("section", section)
      .order("sort_order", { ascending: true })
      .then(function (res) {
        // Ошибка или пустая таблица → оставляем статический контент
        if (res.error || !res.data || !res.data.length) return;
        render(res.data);
      })
      .catch(function () {});
  }

  document.addEventListener("DOMContentLoaded", init);
})();
