/* =========================================================
   METROBALL WINNIPEG — PHOTOS ON LEAGUE NEWS
   ---------------------------------------------------------
   Shows the photos added in Admin → News under each post in
   the "League News" box. Click a photo to see it bigger.
   Load this AFTER js/main.js.
   ========================================================= */
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var norm = function (s) { return String(s || "").replace(/\s+/g, " ").trim().toLowerCase(); };
  var data = function () { return (window.MB && window.MB.data) || window.LEAGUE_DATA || {}; };

  // styles
  var css = document.createElement("style");
  css.textContent =
    ".news-has-photos{display:flex !important;gap:16px;align-items:flex-start}" +
    ".news-has-photos>.news-text{flex:1 1 auto;min-width:0}" +
    ".news-photos{flex:0 0 170px;width:170px;display:grid;gap:6px;grid-template-columns:1fr 1fr}" +
    ".news-photos button{all:unset;cursor:zoom-in;display:block;border-radius:8px;overflow:hidden;background:#eee;aspect-ratio:1}" +
    ".news-photos button:first-child{grid-column:1/-1;aspect-ratio:4/3}" +
    ".news-photos.two button:first-child{grid-column:auto;aspect-ratio:1}" +
    "@media (max-width:520px){.news-has-photos{flex-direction:column}.news-photos{width:100%;flex-basis:auto}}" +
    ".news-photos img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .25s}" +
    ".news-photos button:hover img{transform:scale(1.04)}" +
    ".news-photos button:focus-visible{outline:3px solid #ff2d8a;outline-offset:2px}" +
    ".news-lightbox{position:fixed;inset:0;z-index:2000;background:rgba(10,4,20,.92);display:grid;place-items:center;cursor:zoom-out;padding:20px}" +
    ".news-lightbox img{max-width:100%;max-height:100%;border-radius:6px;box-shadow:0 10px 40px rgba(0,0,0,.5)}" +
    ".news-lightbox span{position:absolute;top:14px;right:22px;color:#fff;font-size:30px;line-height:1}";
  document.head.appendChild(css);

  function imgTag(src, alt) {
    if (window.MB && typeof window.MB.img === "function") return window.MB.img(src, alt, 'loading="lazy"');
    return '<img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy">';
  }

  // the post's block inside the news box, found by its headline
  function findPost(box, title) {
    var t = norm(title); if (!t) return null;
    var head = null;
    box.querySelectorAll("*").forEach(function (el) {
      if (norm(el.textContent) === t && (!head || head.contains(el))) head = el;
    });
    if (!head) return null;
    var item = head;
    while (item.parentElement && item.parentElement !== box) item = item.parentElement;
    return { head: head, item: item };
  }

  function run() {
    var box = document.getElementById("news"); if (!box) return;
    (data().news || []).forEach(function (n) {
      var photos = (n.photos || []).filter(function (p) { return p && p.src; });
      if (!photos.length || box.querySelector('.news-photos[data-for="' + CSS.escape(String(n.id)) + '"]')) return;
      var found = findPost(box, n.title); if (!found) return;
      var div = document.createElement("div");
      div.className = "news-photos" + (photos.length === 1 ? " one" : photos.length === 2 ? " two" : "");
      div.setAttribute("data-for", n.id);
      div.innerHTML = photos.map(function (p) {
        return '<button type="button" data-full="' + esc(p.src) + '" aria-label="Open photo">' + imgTag(p.src, p.caption || n.title) + "</button>";
      }).join("");
      var item = found.item;
      if (item === found.head) {                                              // headline sits straight in the box: group it with its story
        item = document.createElement("div");
        found.head.before(item);
        var story = found.head.nextElementSibling;
        item.appendChild(found.head);
        if (story && !story.querySelector("h1,h2,h3,h4")) item.appendChild(story);
      }
      var text = document.createElement("div");
      text.className = "news-text";
      while (item.firstChild) text.appendChild(item.firstChild);
      item.appendChild(text);
      item.appendChild(div);                                                   // photos on the right
      item.classList.add("news-has-photos");
      if (window.MB && window.MB.showLocalMedia) { try { window.MB.showLocalMedia(div); } catch (e) {} }
    });
  }

  // bigger view
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".news-photos button"); if (!b) return;
    var im = b.querySelector("img");
    var lb = document.createElement("div");
    lb.className = "news-lightbox";
    lb.innerHTML = '<span aria-hidden="true">✕</span><img alt="">';
    lb.querySelector("img").src = (im && im.currentSrc) || (im && im.src) || b.getAttribute("data-full");
    var close = function () { lb.remove(); document.removeEventListener("keydown", key); };
    var key = function (ev) { if (ev.key === "Escape") close(); };
    lb.addEventListener("click", close);
    document.addEventListener("keydown", key);
    document.body.appendChild(lb);
  });

  function start() {
    run();
    var box = document.getElementById("news");
    if (box && window.MutationObserver) {
      var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(run, 30); }).observe(box, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.addEventListener("load", run);
})();
