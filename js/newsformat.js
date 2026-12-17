/* Metroball — News formatting
 * One file, loaded on both index.html and admin.html.
 *  - Admin → News: adds a formatting toolbar + live preview above each text box.
 *  - Home page:    turns that formatting into bold, links, lists, etc. in League News.
 *
 * Formatting (stored as plain text, so nothing else in the site has to change):
 *   **bold**   *italic*   ==highlight==   [link text](https://...)
 *   ## Heading          - bullet item          1. numbered item
 *   Blank line = new paragraph, single Enter = line break.
 */
(function () {
  "use strict";

  /* ---------- Renderer (plain text -> safe HTML) ---------- */
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function inline(s) {
    s = esc(s);
    s = s.replace(/\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:|\/)[^\s)]*)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\*\*([^\n]+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*\w])\*([^*\n]+?)\*(?!\w)/g, "$1<em>$2</em>");
    s = s.replace(/==([^\n]+?)==/g, '<mark class="mb-hl">$1</mark>');
    return s;
  }
  function render(text) {
    var lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
    var blocks = [], para = [], list = null;
    function flushPara() { if (para.length) { blocks.push("<p>" + para.map(inline).join("<br>") + "</p>"); para = []; } }
    function flushList() { if (list) { blocks.push("<" + list.tag + ">" + list.items.map(function (i) { return "<li>" + inline(i) + "</li>"; }).join("") + "</" + list.tag + ">"); list = null; } }
    lines.forEach(function (line) {
      var m;
      if (!line.trim()) { flushPara(); flushList(); return; }
      if ((m = line.match(/^\s*#{1,3}\s+(.*)$/))) { flushPara(); flushList(); blocks.push('<h4 class="mb-h">' + inline(m[1]) + "</h4>"); return; }
      if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) { flushPara(); if (!list || list.tag !== "ul") { flushList(); list = { tag: "ul", items: [] }; } list.items.push(m[1]); return; }
      if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { flushPara(); if (!list || list.tag !== "ol") { flushList(); list = { tag: "ol", items: [] }; } list.items.push(m[1]); return; }
      flushList(); para.push(line);
    });
    flushPara(); flushList();
    return blocks;
  }
  var HAS_FORMAT = /\*\*|\*[^*\n]+\*|==|\]\(|^\s*(#{1,3}|[-*•]|\d+[.)])\s|\n/m;

  /* ---------- Shared styles ---------- */
  var css = [
    ".mb-rich p{margin:0 0 .6em}.mb-rich p:last-child{margin-bottom:0}",
    ".mb-rich ul,.mb-rich ol{margin:.3em 0 .7em 1.3em;padding:0}.mb-rich li{margin:.15em 0}",
    ".mb-rich .mb-h{margin:.5em 0 .3em;font-size:1.05em;font-weight:800}",
    ".mb-rich a,.mb-inline a{color:#d81b72;font-weight:700;text-decoration:underline}",
    "mark.mb-hl{background:#ffe27a;color:inherit;padding:0 .2em;border-radius:3px}",
    ".mb-fmt-bar{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 6px}",
    ".mb-fmt-bar button{font:inherit;font-size:13px;min-width:34px;height:30px;padding:0 9px;border:1px solid #d6cfe0;background:#fff;border-radius:6px;cursor:pointer;color:#1b0b33}",
    ".mb-fmt-bar button:hover{background:#f4eefb;border-color:#b4359a}",
    ".mb-fmt-bar .sep{width:1px;background:#d6cfe0;margin:3px 4px}",
    ".mb-fmt-bar .on{background:#1b0b33;color:#fff;border-color:#1b0b33}",
    ".mb-fmt-help{font-size:12px;color:#7a7088;margin:4px 0 0}",
    ".mb-fmt-preview{margin-top:8px;padding:12px 14px;border:1px dashed #cfc4dc;border-radius:8px;background:#fcfaff;font-size:15px;line-height:1.5}",
    ".mb-fmt-preview:before{content:'Preview';display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#9a8fab;margin-bottom:6px;font-weight:700}"
  ].join("");
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  window.MBNews = { render: function (t) { return render(t).join(""); } };

  /* ---------- Home page: format League News ---------- */
  function formatNews(root) {
    root.querySelectorAll(".news-item *:not([data-mb-done])").forEach(function (el) {
      if (el.closest(".news-photos")) return;
      // only plain-text elements (text and <br> only)
      for (var i = 0; i < el.childNodes.length; i++) {
        var n = el.childNodes[i];
        if (n.nodeType === 1 && n.tagName !== "BR") return;
      }
      var text = "";
      el.childNodes.forEach(function (n) { text += n.nodeType === 3 ? n.nodeValue : "\n"; });
      el.setAttribute("data-mb-done", "1");
      if (!HAS_FORMAT.test(text)) return;
      var blocks = render(text);
      if (!blocks.length) return;
      if (blocks.length === 1 && blocks[0].indexOf("<p>") === 0) {
        el.innerHTML = blocks[0].slice(3, -4);           // one paragraph: keep the element as it is
        el.classList.add("mb-inline");
      } else {
        var div = document.createElement("div");          // several blocks: swap in a div
        div.className = (el.className ? el.className + " " : "") + "mb-rich";
        div.setAttribute("data-mb-done", "1");
        div.innerHTML = blocks.join("");
        el.replaceWith(div);
      }
    });
  }

  /* ---------- Admin: toolbar on the News text boxes ---------- */
  function fire(ta) {
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    ta.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function wrap(ta, before, after, placeholder) {
    var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || placeholder;
    ta.focus();
    ta.setRangeText(before + sel + after, s, e, "end");
    ta.setSelectionRange(s + before.length, s + before.length + sel.length);
    fire(ta);
  }
  function prefixLines(ta, mk) {
    var v = ta.value, s = v.lastIndexOf("\n", ta.selectionStart - 1) + 1;
    var e = v.indexOf("\n", ta.selectionEnd); if (e < 0) e = v.length;
    var n = 0, out = v.slice(s, e).split("\n").map(function (l) {
      var clean = l.replace(/^\s*(#{1,3}|[-*•]|\d+[.)])\s+/, "");
      return mk(++n) + clean;
    }).join("\n");
    ta.focus();
    ta.setRangeText(out, s, e, "select");
    fire(ta);
  }
  function addLink(ta) {
    var url = window.prompt("Link address (e.g. https://instagram.com/metroballwpg):", "https://");
    if (!url || url === "https://") return;
    if (!/^(https?:\/\/|mailto:|\/)/i.test(url)) url = "https://" + url;
    wrap(ta, "[", "](" + url + ")", "link text");
  }
  var BUTTONS = [
    ["B", "Bold (Ctrl+B)", function (t) { wrap(t, "**", "**", "bold text"); }, "font-weight:800"],
    ["I", "Italic (Ctrl+I)", function (t) { wrap(t, "*", "*", "italic text"); }, "font-style:italic"],
    ["Highlight", "Highlight", function (t) { wrap(t, "==", "==", "highlighted"); }, "background:#ffe27a"],
    ["🔗 Link", "Add a link (Ctrl+K)", addLink],
    "|",
    ["Heading", "Small heading", function (t) { prefixLines(t, function () { return "## "; }); }],
    ["• List", "Bullet list", function (t) { prefixLines(t, function () { return "- "; }); }],
    ["1. List", "Numbered list", function (t) { prefixLines(t, function (n) { return n + ". "; }); }],
    "|",
    ["Clear", "Remove formatting from selection", function (t) {
      var s = t.selectionStart, e = t.selectionEnd; if (s === e) return;
      var txt = t.value.slice(s, e).replace(/\*\*|==|\*/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/^\s*(#{1,3}|[-*•]|\d+[.)])\s+/gm, "");
      t.focus(); t.setRangeText(txt, s, e, "select"); fire(t);
    }]
  ];
  function enhance(ta) {
    if (ta.dataset.mbFmt) return;
    ta.dataset.mbFmt = "1";
    var bar = document.createElement("div"); bar.className = "mb-fmt-bar";
    var preview = document.createElement("div"); preview.className = "mb-fmt-preview mb-rich";
    BUTTONS.forEach(function (b) {
      if (b === "|") { var sp = document.createElement("span"); sp.className = "sep"; bar.appendChild(sp); return; }
      var btn = document.createElement("button");
      btn.type = "button"; btn.textContent = b[0]; btn.title = b[1];
      if (b[3]) btn.style.cssText = b[3];
      btn.addEventListener("mousedown", function (e) { e.preventDefault(); }); // keep the selection
      btn.addEventListener("click", function () { b[2](ta); });
      bar.appendChild(btn);
    });
    var pv = document.createElement("button"); pv.type = "button"; pv.textContent = "👁 Preview"; pv.className = "on"; pv.title = "Show/hide preview";
    pv.style.marginLeft = "auto";
    pv.addEventListener("click", function () { var hide = !preview.hidden; preview.hidden = hide; pv.classList.toggle("on", !hide); });
    bar.appendChild(pv);

    var help = document.createElement("p"); help.className = "mb-fmt-help";
    help.textContent = "Select text, then click a button. Blank line = new paragraph. Enter = new line.";

    ta.parentNode.insertBefore(bar, ta);
    ta.parentNode.insertBefore(preview, ta.nextSibling);
    ta.parentNode.insertBefore(help, preview);
    if (parseInt(getComputedStyle(ta).height, 10) < 140) ta.style.minHeight = "160px";

    function update() { var h = render(ta.value).join(""); preview.innerHTML = h || '<span style="color:#aaa">Nothing yet…</span>'; }
    ta.addEventListener("input", update); update();
    ta.addEventListener("keydown", function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      var k = e.key.toLowerCase();
      if (k === "b") { e.preventDefault(); wrap(ta, "**", "**", "bold text"); }
      else if (k === "i") { e.preventDefault(); wrap(ta, "*", "*", "italic text"); }
      else if (k === "k") { e.preventDefault(); addLink(ta); }
    });
  }
  function onNewsTab() {
    if (location.hash.replace("#", "") === "news") return true;
    var a = document.querySelector('#admin-nav a[data-tab="news"]');
    return !!(a && (a.classList.contains("active") || a.classList.contains("is-active") || a.getAttribute("aria-current")));
  }
  function scanAdmin() {
    var content = document.getElementById("content");
    if (!content || !onNewsTab()) return;
    content.querySelectorAll("textarea").forEach(enhance);
  }

  /* ---------- Start ---------- */
  function start() {
    var isAdmin = document.body.classList.contains("admin-body");
    var target = document.getElementById(isAdmin ? "content" : "news");
    if (!target) return;
    var run = isAdmin ? scanAdmin : function () { formatNews(target); };
    var queued = false;
    new MutationObserver(function () {
      if (queued) return; queued = true;
      requestAnimationFrame(function () { queued = false; run(); });
    }).observe(target, { childList: true, subtree: true });
    if (isAdmin) window.addEventListener("hashchange", function () { setTimeout(run, 50); });
    run();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
