/* =========================================================
   METROBALL WINNIPEG — SITE SCRIPT
   Builds every public page from the league data.
   You normally don't need to edit this file.
   ========================================================= */
(function () {
  "use strict";
  const D = MB.data, L = D.league;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TBD = { id: "", name: "TBD", short: "TBD", color: "#8a8fa8" };
  const teamOf = id => MB.team(id) || TBD;
  const isPlayed = MB.isPlayed;

  const params = new URLSearchParams(location.search);
  const SID = (params.get("season") && MB.season(params.get("season"))) ? params.get("season") : MB.currentSeasonId();
  const SEASON = MB.season(SID) || { id: SID, name: "" };
  const seasonGames = () => D.games.filter(g => g.season === SID);

  /* ---------- Pages turned off in the Admin ---------- */
  // "standings.html", "/standings", "standings.html?season=x" → "standings"; the home page → "home"
  const pageKey = s => { let p = String(s || "").split(/[?#]/)[0].replace(/\/+$/, ""); p = p.slice(p.lastIndexOf("/") + 1).replace(/\.html?$/i, "").toLowerCase(); return p === "" || p === "index" ? "home" : p; };
  const HIDDEN = new Set((Array.isArray(L.hiddenPages) ? L.hiddenPages : []).map(String));
  const isHiddenLink = a => { const h = a.getAttribute("href") || ""; if (!h || /^(https?:|mailto:|tel:|#)/i.test(h)) return false; return HIDDEN.has(pageKey(h)) || HIDDEN.has(a.dataset.page || ""); };
  // someone opened a page that's turned off: send them to the home page
  if (HIDDEN.has(pageKey(location.pathname))) location.replace("index.html");

  const parseDate = d => { if (!d) return new Date(NaN); const [y, m, day] = d.split("-").map(Number); return new Date(y, m - 1, day); };
  const fmtDate = (d, opts = { weekday: "short", month: "short", day: "numeric" }) => { const x = parseDate(d); return isNaN(x) ? "Date TBD" : x.toLocaleDateString("en-CA", opts); };
  const badge = (t, cls = "") => `<span class="badge ${cls}" style="background:${esc(t.color)}">${esc(t.short)}</span>`;
  const teamCell = t => `<span class="team-cell">${badge(t)}<span>${esc(t.name)}</span></span>`;
  // where a game is played: its own location, or the league venue
  const gameLoc = g => String(g.location || L.venue || "").trim();
  const mapUrl = place => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(place + (/winnipeg/i.test(place) ? "" : ", Winnipeg, MB"));
  const locLink = g => { const l = gameLoc(g); return l ? `<a class="where" href="${esc(mapUrl(l))}" target="_blank" rel="noopener" title="Open in Google Maps">📍 ${esc(l)}</a>` : ""; };
  const ordinal = n => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

  /* ---------- Standings ---------- */
  function standingsTable(rows, { full = true, line = 0 } = {}) {
    if (!rows.length) return `<div class="empty">No teams yet.</div>`;
    const head = full
      ? `<tr><th>Team</th><th>GP</th><th>W</th><th>L</th><th>PCT</th><th>GB</th><th>PF</th><th>PA</th><th>DIFF</th><th>STRK</th><th>Last 5</th></tr>`
      : `<tr><th>Team</th><th>W</th><th>L</th><th>PCT</th><th>GB</th></tr>`;
    const body = rows.map((r, i) => {
      const pct = r.pct.toFixed(3).replace(/^0/, "");
      const gb = r.gb === 0 ? "—" : r.gb.toFixed(1).replace(".0", "");
      const cls = line && i === line - 1 && i < rows.length - 1 ? ' class="playoff-line"' : "";
      const name = `<span style="display:flex;align-items:center"><span class="rank">${i + 1}</span>${teamCell(r.team)}</span>`;
      if (!full) return `<tr${cls}><td>${name}</td><td>${r.w}</td><td>${r.l}</td><td>${pct}</td><td>${gb}</td></tr>`;
      const sc = r.streak[0] === "W" ? "streak-w" : r.streak[0] === "L" ? "streak-l" : "";
      const l5 = r.last5.map(x => `<span class="${x === "W" ? "streak-w" : "streak-l"}">${x}</span>`).join(" ");
      return `<tr${cls}><td>${name}</td><td>${r.gp}</td><td><b>${r.w}</b></td><td>${r.l}</td><td>${pct}</td><td>${gb}</td><td>${r.pf}</td><td>${r.pa}</td><td class="${r.diff >= 0 ? "streak-w" : "streak-l"}">${(r.diff > 0 ? "+" : "") + r.diff}</td><td class="${sc}">${r.streak}</td><td>${l5 || "—"}</td></tr>`;
    }).join("");
    return `<div class="table-wrap"><table><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
  }

  /* ---------- Game card ---------- */
  function gameCard(g) {
    const h = teamOf(g.home), a = teamOf(g.away);
    const done = isPlayed(g), hw = done && +g.homeScore > +g.awayScore;
    const side = (t, score, win, tag) => `<div class="side ${done ? (win ? "win" : "lose") : ""}">${badge(t)}<span class="name">${esc(t.name)}</span><small style="color:var(--muted)">${tag}</small><span class="score">${done ? esc(score) : ""}</span></div>`;
    return `<article class="game ${done ? "final" : ""}">
      <div class="when"><strong>${fmtDate(g.date)}</strong>${esc(g.time || "")}${g.court ? " · " + esc(g.court) : ""}${locLink(g)}</div>
      <div class="matchup">${side(a, g.awayScore, done && !hw, "Away")}${side(h, g.homeScore, hw, "Home")}</div>
      <div class="game-side"><span class="status ${done ? "final" : ""}">${done ? "Final" : "Upcoming"}</span>${g.lines && g.lines.length ? `<button class="box-btn" data-box="${g.id}">Box score</button>` : ""}</div>
    </article>`;
  }

  let _tot = null;
  const totals = () => _tot || (_tot = MB.playerTotals(SID));
  const playersWithStats = () => D.players.map(p => {
    const s = totals()[p.id] || { ...MB.emptyStats(), log: [] }, gp = +s.gp || 0;
    return { ...p, gp, pts: +s.pts || 0, reb: +s.reb || 0, ast: +s.ast || 0, threes: +s.threes || 0, log: s.log, team: teamOf(p.team), ppg: gp ? s.pts / gp : 0, rpg: gp ? s.reb / gp : 0, apg: gp ? s.ast / gp : 0, tpg: gp ? s.threes / gp : 0 };
  });
  const pname = (p, label) => `<button class="plink" data-log="${esc(p.id)}">${esc(label || p.name)}</button>`;

  /* ---------- Pop-up window (box scores, game logs) ---------- */
  function showModal(color, head, body) {
    let m = $("#info-modal");
    if (!m) {
      m = document.createElement("div"); m.id = "info-modal"; m.className = "modal"; m.setAttribute("role", "dialog");
      m.innerHTML = `<div class="modal-box"></div>`; document.body.appendChild(m);
      m.addEventListener("click", e => { if (e.target === m || e.target.closest(".close")) closeInfo(); });
    }
    $(".modal-box", m).innerHTML = `<div class="modal-head" style="background:${esc(color)}">${head}<button class="close" aria-label="Close">✕</button></div><div class="modal-body">${body}</div>`;
    const tm = $("#team-modal"); if (tm) tm.classList.remove("open");
    m.classList.add("open"); document.body.style.overflow = "hidden";
  }
  function closeInfo() { const m = $("#info-modal"); if (m) m.classList.remove("open"); document.body.style.overflow = ""; }
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeInfo(); });

  function openBox(id) {
    const g = D.games.find(x => String(x.id) === String(id)); if (!g) return;
    const lines = g.lines || [];
    const table = (tid, score) => {
      const t = teamOf(tid), ls = lines.filter(l => l.t === tid).sort((a, b) => b.pts - a.pts);
      const sum = k => ls.reduce((s, l) => s + (+l[k] || 0), 0);
      const rows = ls.map(l => { const p = D.players.find(x => x.id === l.p) || { id: "", name: "Unknown player", num: "" };
        return `<tr><td class="left">${p.id ? pname(p, (p.num !== "" ? "#" + p.num + " " : "") + p.name) : esc(p.name)}</td><td><b>${l.pts}</b></td><td>${l.reb}</td><td>${l.ast}</td><td>${l.threes}</td></tr>`; }).join("")
        || `<tr><td colspan="5" style="text-align:center">No stats entered.</td></tr>`;
      return `<h4 style="font-size:22px;margin:18px 0 10px;display:flex;align-items:center;gap:10px">${badge(t)} ${esc(t.name)} <span style="margin-left:auto">${esc(score ?? "")}</span></h4>
        <div class="table-wrap"><table><thead><tr><th class="left">Player</th><th>PTS</th><th>REB</th><th>AST</th><th>3PM</th></tr></thead><tbody>${rows}
        ${ls.length ? `<tr style="background:#f3f4f9;font-weight:800"><td class="left">Team totals</td><td>${sum("pts")}</td><td>${sum("reb")}</td><td>${sum("ast")}</td><td>${sum("threes")}</td></tr>` : ""}</tbody></table></div>`;
    };
    const a = teamOf(g.away), h = teamOf(g.home);
    showModal("var(--ink)", `<div><h3>${esc(a.short)} ${esc(g.awayScore ?? "")} – ${esc(g.homeScore ?? "")} ${esc(h.short)}</h3><div>${isPlayed(g) ? "Final · " : ""}${fmtDate(g.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}${g.court ? " · " + esc(g.court) : ""}${gameLoc(g) ? " · " + esc(gameLoc(g)) : ""}</div></div>`,
      table(g.away, g.awayScore) + table(g.home, g.homeScore));
  }

  function openLog(pid) {
    const p = playersWithStats().find(x => x.id === pid); if (!p) return;
    const rows = (p.log || []).map(({ game: g, line: l }) => {
      const home = g.home === l.t, opp = teamOf(home ? g.away : g.home);
      const us = home ? g.homeScore : g.awayScore, them = home ? g.awayScore : g.homeScore;
      const res = isPlayed(g) ? `<span class="${+us > +them ? "streak-w" : "streak-l"}">${+us > +them ? "W" : "L"}</span> ${esc(us)}–${esc(them)}` : "—";
      return `<tr><td class="left">${fmtDate(g.date, { month: "short", day: "numeric" })}</td><td class="left">${home ? "vs" : "@"} ${esc(opp.short)}</td><td><button class="plink" data-box="${g.id}">${res}</button></td><td><b>${l.pts}</b></td><td>${l.reb}</td><td>${l.ast}</td><td>${l.threes}</td></tr>`;
    }).join("");
    const avg = (k) => p.gp ? (p[k] / p.gp).toFixed(1) : "0.0";
    showModal(p.team.color, `${badge(p.team, "lg")}<div><h3>${esc(p.name)}</h3><div>${p.num !== "" ? "#" + esc(p.num) + " · " : ""}${esc(p.pos)} · ${esc(p.team.name)}</div></div>`,
      `<div class="log-avgs"><div><b>${p.gp}</b>GP</div><div><b>${avg("pts")}</b>PPG</div><div><b>${avg("reb")}</b>RPG</div><div><b>${avg("ast")}</b>APG</div><div><b>${avg("threes")}</b>3PM/G</div></div>
       <h4 style="font-size:22px;margin:18px 0 10px">Game log · ${esc(SEASON.name)}</h4>
       ${rows ? `<div class="table-wrap"><table><thead><tr><th class="left">Date</th><th class="left">Opp</th><th>Result</th><th>PTS</th><th>REB</th><th>AST</th><th>3PM</th></tr></thead><tbody>${rows}</tbody></table></div>`
              : `<div class="empty">${p.gp ? "Only season totals were entered for this player." : "No games played this season."}</div>`}`);
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-box]"); if (b) { e.preventDefault(); return openBox(b.dataset.box); }
    const l = e.target.closest("[data-log]"); if (l) { e.preventDefault(); return openLog(l.dataset.log); }
  });

  /* ---------- Shared ---------- */
  function initShared() {
    const page = document.body.dataset.page;
    $$(".nav a").forEach(a => { if (a.dataset.page === page) a.classList.add("active"); });
    // hide every link (menu, footer, buttons) to a page that's turned off
    if (HIDDEN.size) $$("a[href]").forEach(a => {
      if (!isHiddenLink(a)) return;
      a.hidden = true; a.style.display = "none";
      const li = a.parentElement; if (li && li.tagName === "LI" && li.children.length === 1) li.style.display = "none";
    });
    const btn = $(".menu-btn"), nav = $(".nav");
    if (btn) btn.addEventListener("click", () => { const o = nav.classList.toggle("open"); btn.setAttribute("aria-expanded", o); });
    const vals = { ...L, season: SEASON.name, playoffs: SEASON.playoffs || "" };
    $$("[data-league]").forEach(el => {
      const key = el.dataset.league, val = vals[key] || "";
      if (el.tagName === "A") {
        if (key === "email") el.href = "mailto:" + val;
        else if (key === "phone") el.href = "tel:" + val.replace(/[^\d+]/g, "");
        else el.href = val || "#";
        if (!el.dataset.keepText) el.textContent = val;
      } else el.textContent = val;
    });
    $$("[data-year]").forEach(el => el.textContent = new Date().getFullYear());

    // season picker
    $$(".season-select").forEach(sel => {
      sel.innerHTML = D.seasons.map(s => `<option value="${esc(s.id)}"${s.id === SID ? " selected" : ""}>${esc(s.name)}</option>`).join("");
      if (D.seasons.length < 2) sel.style.display = "none";
      sel.addEventListener("change", () => { const p = new URLSearchParams(location.search); p.set("season", sel.value); location.search = p.toString(); });
    });

    // banner when viewing unpublished admin edits
    if (MB.usingLocal) {
      const bar = document.createElement("div");
      bar.className = "preview-bar";
      bar.innerHTML = MB.localPublished ? `✅ Your published changes are on their way. The live site updates within a minute or two.` : `You're previewing unpublished Admin changes (only you can see them). <a href="admin.html#publish">Publish them →</a>`;
      document.body.prepend(bar);
    }
  }

  /* ---------- Home ---------- */
  function initHome() {
    if (document.body.dataset.page !== "home") return;
    const games = seasonGames();
    const played = games.filter(isPlayed).sort((a, b) => b.date.localeCompare(a.date) || a.id - b.id);
    const upcoming = games.filter(g => !isPlayed(g)).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    const ticker = $("#ticker");
    ticker.innerHTML = played.slice(0, 8).map(g => {
      const h = teamOf(g.home), a = teamOf(g.away), hw = +g.homeScore > +g.awayScore;
      return `<div class="tick"><div class="meta">Final · ${fmtDate(g.date, { month: "short", day: "numeric" })}</div>
        <div class="row ${hw ? "lose" : "win"}"><span>${esc(a.short)}</span><span>${esc(g.awayScore)}</span></div>
        <div class="row ${hw ? "win" : "lose"}"><span>${esc(h.short)}</span><span>${esc(g.homeScore)}</span></div></div>`;
    }).join("") || `<div class="tick"><div class="meta">Scores</div>No games played yet this season.</div>`;
    const nextDate = upcoming[0] && upcoming[0].date;
    const list = upcoming.filter(g => g.date === nextDate);
    $("#next-games").innerHTML = list.length ? list.map(gameCard).join("") : `<div class="empty">No upcoming games scheduled.</div>`;
    if (nextDate) $("#next-date").textContent = fmtDate(nextDate, { weekday: "long", month: "long", day: "numeric" });
    const tp = $("#top-performers");
    if (tp) {
      const lastDate = played[0] && played[0].date;
      const lines = played.filter(g => g.date === lastDate).flatMap(g => (g.lines || []).map(l => ({ l, g })));
      const top = lines.sort((a, b) => b.l.pts - a.l.pts).slice(0, 4);
      tp.closest(".tp-wrap").style.display = top.length ? "" : "none";
      tp.innerHTML = top.map(({ l, g }) => { const p = D.players.find(x => x.id === l.p); if (!p) return ""; const t = teamOf(l.t);
        return `<div class="perf">${badge(t)}<div class="who">${pname(p)}<small>${esc(t.name)} · <button class="plink" data-box="${g.id}">box score</button></small></div><div class="line"><b>${l.pts}</b> PTS · ${l.reb} REB · ${l.ast} AST</div></div>`; }).join("");
      const tpd = $("#tp-date"); if (tpd && lastDate) tpd.textContent = fmtDate(lastDate, { weekday: "long", month: "long", day: "numeric" });
    }
    $("#home-standings").innerHTML = standingsTable(MB.computeStandings(SID), { full: false, line: +L.playoffSpots || 0 });
    $("#playoff-note").textContent = L.playoffSpots ? `Top ${L.playoffSpots} qualify for the playoffs (dashed line).` : "";
    // "How It Works": heading and list from Admin → League Settings (the page's own text is used until it's set)
    const howTitle = $("#how-title"), howList = $("#how-list"), howPO = $("#how-playoffs");
    if (howTitle && String(L.howTitle || "").trim()) howTitle.textContent = L.howTitle.trim();
    if (howList && typeof L.howItWorks === "string") {
      const items = L.howItWorks.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      howList.innerHTML = items.map(s => `<li>${esc(s)}</li>`).join("");
      howList.style.display = items.length ? "" : "none";
    }
    if (howPO) howPO.style.display = SEASON.playoffs ? "" : "none"; // no playoffs note for this season: hide the empty line
    const news = [...D.news].sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 4);
    // each post: text on the left, its photos (from Admin → News) on the right
    const newsBox = $("#news");
    newsBox.innerHTML = news.map(n => {
      const photos = (n.photos || []).filter(p => p && p.src);
      const text = `<time>${fmtDate(n.date, { month: "long", day: "numeric", year: "numeric" })}</time><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p>`;
      if (!photos.length) return `<div class="news-item">${text}</div>`;
      const pics = photos.map((p, i) => `<button type="button" class="news-pic" data-news="${esc(n.id)}" data-i="${i}" aria-label="Open photo ${i + 1} of ${photos.length}">${MB.img(p.src, n.title, 'loading="lazy"')}</button>`).join("");
      return `<div class="news-item has-photos"><div class="news-text">${text}</div><div class="news-photos${photos.length === 2 ? " two" : ""}">${pics}</div></div>`;
    }).join("") || "<p>No news yet.</p>";
    MB.showLocalMedia(newsBox);
    newsBox.addEventListener("click", e => {
      const b = e.target.closest(".news-pic"); if (!b) return;
      const n = D.news.find(x => String(x.id) === b.dataset.news); if (!n) return;
      openNewsPhoto(n, +b.dataset.i);
    });
    initSponsors();
    const teamsInSeason = new Set(games.flatMap(g => [g.home, g.away]));
    const counts = { teams: D.teams.length, players: D.players.length, games: games.length };
    $$("[data-count]").forEach(el => el.textContent = counts[el.dataset.count]);
  }

  /* ---------- News photo viewer (home page) ---------- */
  function openNewsPhoto(n, start) {
    const photos = (n.photos || []).filter(p => p && p.src); if (!photos.length) return;
    let cur = start;
    const lb = document.createElement("div");
    lb.className = "lightbox open"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true");
    lb.innerHTML = `<button class="lb-close" aria-label="Close">✕</button><button class="lb-nav lb-prev" aria-label="Previous photo">‹</button>
      <figure><div class="lb-img"></div><figcaption></figcaption></figure><button class="lb-nav lb-next" aria-label="Next photo">›</button>`;
    const show = () => {
      $(".lb-img", lb).innerHTML = MB.img(photos[cur].src, n.title);
      MB.showLocalMedia(lb);
      $("figcaption", lb).innerHTML = `<b>${esc(n.title)}</b><span>${photos.length > 1 ? `${cur + 1} of ${photos.length}` : ""}</span>`;
      $(".lb-prev", lb).hidden = cur === 0; $(".lb-next", lb).hidden = cur === photos.length - 1;
    };
    const step = d => { const k = cur + d; if (k >= 0 && k < photos.length) { cur = k; show(); } };
    const close = () => { lb.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key); };
    const key = e => { if (e.key === "Escape") close(); if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); };
    lb.addEventListener("click", e => {
      if (e.target.closest(".lb-prev")) return step(-1);
      if (e.target.closest(".lb-next")) return step(1);
      if (e.target === lb || e.target.closest(".lb-close")) close();
    });
    let x0 = null;
    lb.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); x0 = null; });
    document.addEventListener("keydown", key);
    document.body.appendChild(lb); document.body.style.overflow = "hidden";
    show();
  }

  /* ---------- Sponsor band (home page) ---------- */
  function initSponsors() {
    const box = $("#sponsors"), band = $("#sponsors-band"); if (!box || !band) return;
    const list = (D.sponsors || []).filter(x => x.show !== false && x.logo);
    band.hidden = !list.length; if (!list.length) return;
    box.innerHTML = list.map(x => {
      const url = MB.safeUrl(x.url), inner = MB.img(x.logo, x.name, 'loading="lazy"');
      return url ? `<a class="sponsor${x.featured ? " featured" : ""}" href="${esc(url)}" target="_blank" rel="noopener sponsored" title="${esc(x.name)}">${inner}</a>`
        : `<div class="sponsor${x.featured ? " featured" : ""}" title="${esc(x.name)}">${inner}</div>`;
    }).join("");
    MB.showLocalMedia(box);
  }

  /* ---------- Gallery ---------- */
  function initGallery() {
    const grid = $("#gallery"); if (!grid) return;
    const photos = [...(D.gallery || [])].filter(p => p.src).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.added || 0) - (a.added || 0));
    const albums = [...new Set(photos.map(p => p.album).filter(Boolean))];
    const sel = $("#album-filter"), more = $("#gallery-more");
    sel.innerHTML = `<option value="">All photos (${photos.length})</option>` + albums.map(a => `<option value="${esc(a)}">${esc(a)} (${photos.filter(p => p.album === a).length})</option>`).join("");
    if (!albums.length) sel.style.display = "none";
    if (params.get("album") && albums.includes(params.get("album"))) sel.value = params.get("album");
    const PAGE = 24;
    let shown = PAGE, list = [];
    function render() {
      list = photos.filter(p => !sel.value || p.album === sel.value);
      if (!list.length) { grid.innerHTML = `<div class="empty">${photos.length ? "No photos in this album." : "Photos are coming soon. Check back after game day!"}</div>`; more.hidden = true; return; }
      grid.innerHTML = list.slice(0, shown).map((p, i) => `<button class="photo" data-i="${i}" aria-label="Open photo${p.caption ? ": " + esc(p.caption) : ""}">
        ${MB.img(p.src, p.caption || p.album || "Metroball photo", `loading="lazy"${p.w && p.h ? ` width="${+p.w}" height="${+p.h}"` : ""}`)}
        ${p.caption ? `<span class="photo-cap">${esc(p.caption)}</span>` : ""}</button>`).join("");
      more.hidden = list.length <= shown;
      MB.showLocalMedia(grid);
    }
    sel.addEventListener("change", () => { shown = PAGE; const q = new URLSearchParams(location.search); sel.value ? q.set("album", sel.value) : q.delete("album"); history.replaceState(null, "", "?" + q.toString()); render(); });
    more.addEventListener("click", () => { shown += PAGE; render(); });
    grid.addEventListener("click", e => { const b = e.target.closest(".photo"); if (b) openLightbox(+b.dataset.i); });

    // full-size viewer
    let cur = 0, lb;
    function openLightbox(i) {
      if (!lb) {
        lb = document.createElement("div"); lb.className = "lightbox"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true");
        lb.innerHTML = `<button class="lb-close" aria-label="Close">✕</button><button class="lb-nav lb-prev" aria-label="Previous photo">‹</button>
          <figure><div class="lb-img"></div><figcaption></figcaption></figure><button class="lb-nav lb-next" aria-label="Next photo">›</button>`;
        document.body.appendChild(lb);
        lb.addEventListener("click", e => {
          if (e.target.closest(".lb-prev")) return step(-1);
          if (e.target.closest(".lb-next")) return step(1);
          if (e.target === lb || e.target.closest(".lb-close")) closeLightbox();
        });
        let x0 = null;
        lb.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
        lb.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); x0 = null; });
        document.addEventListener("keydown", e => {
          if (!lb.classList.contains("open")) return;
          if (e.key === "Escape") closeLightbox(); if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1);
        });
      }
      cur = i; show(); lb.classList.add("open"); document.body.style.overflow = "hidden";
    }
    function show() {
      const p = list[cur];
      $(".lb-img", lb).innerHTML = MB.img(p.src, p.caption || p.album || "Metroball photo");
      MB.showLocalMedia(lb);
      const meta = [p.album, p.date ? fmtDate(p.date, { month: "long", day: "numeric", year: "numeric" }) : ""].filter(Boolean).join(" · ");
      $("figcaption", lb).innerHTML = `${p.caption ? `<b>${esc(p.caption)}</b>` : ""}<span>${esc(meta)}${meta ? " · " : ""}${cur + 1} of ${list.length}</span>`;
      $(".lb-prev", lb).hidden = cur === 0; $(".lb-next", lb).hidden = cur === list.length - 1;
    }
    function step(d) { const n = cur + d; if (n < 0 || n >= list.length) return; cur = n; if (cur >= shown) { shown = cur + 1; render(); } show(); }
    function closeLightbox() { lb.classList.remove("open"); document.body.style.overflow = ""; }
    render();
  }

  /* ---------- Schedule ---------- */
  function initSchedule() {
    const out = $("#schedule"); if (!out) return;
    const sel = $("#team-filter");
    sel.innerHTML = `<option value="">All teams</option>` + D.teams.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("");
    let mode = "all";
    $$(".seg button").forEach(b => b.addEventListener("click", () => { $$(".seg button").forEach(x => x.classList.remove("on")); b.classList.add("on"); mode = b.dataset.mode; render(); }));
    sel.addEventListener("change", render);
    function render() {
      const team = sel.value;
      let games = seasonGames().filter(g => !team || g.home === team || g.away === team);
      if (mode === "upcoming") games = games.filter(g => !isPlayed(g));
      if (mode === "results") games = games.filter(isPlayed);
      if (!games.length) { out.innerHTML = `<div class="empty">No games match these filters.</div>`; return; }
      const weeks = {};
      games.forEach(g => (weeks[g.week || 0] = weeks[g.week || 0] || []).push(g));
      const order = Object.keys(weeks).map(Number).sort((a, b) => mode === "results" ? b - a : a - b);
      out.innerHTML = order.map(w => {
        const gs = weeks[w].sort((a, b) => (a.date || "").localeCompare(b.date || "") || a.id - b.id);
        return `<h2 class="week-title">${w ? "Week " + w : "Unscheduled"} <span>${fmtDate(gs[0].date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</span></h2><div class="games">${gs.map(gameCard).join("")}</div>`;
      }).join("");
    }
    if (params.get("team")) sel.value = params.get("team");
    render();
  }

  /* ---------- Standings ---------- */
  function initStandings() {
    const el = $("#standings"); if (!el) return;
    const divs = D.divisions.filter(d => D.teams.some(t => t.division === d.id));
    const unassigned = D.teams.filter(t => !D.divisions.some(d => d.id === t.division));
    const seg = $("#standings-view");
    let view = divs.length ? "div" : "all";
    if (!divs.length) seg.style.display = "none";
    seg.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b.dataset.view === view); b.onclick = () => { view = b.dataset.view; seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); render(); }; });
    // playoff spots for a division: its own number if set in the Admin, otherwise the league default
    const defSpots = +L.divisionPlayoffSpots || 0;
    const spotsFor = d => d && d.playoffSpots !== null && d.playoffSpots !== undefined && d.playoffSpots !== "" ? Math.max(0, +d.playoffSpots || 0) : defSpots;
    function render() {
      const note = $("#standings-note");
      if (view === "all") {
        el.innerHTML = standingsTable(MB.computeStandings(SID), { line: +L.playoffSpots || 0 });
        if (note) note.textContent = L.playoffSpots ? `Top ${L.playoffSpots} qualify for the playoffs (dashed line). ` : "";
        return;
      }
      const groups = divs.map(d => ({ name: d.name, ids: D.teams.filter(t => t.division === d.id).map(t => t.id), line: spotsFor(d) }));
      if (unassigned.length) groups.push({ name: "No Division", ids: unassigned.map(t => t.id), line: defSpots });
      el.innerHTML = groups.map(g => `<h2 class="week-title">${esc(g.name)}${g.line ? ` <span>Top ${g.line} make the playoffs</span>` : ""}</h2>${standingsTable(MB.computeStandings(SID, g.ids), { line: g.line })}`).join("");
      const lines = [...new Set(groups.map(g => g.line))];
      if (note) note.textContent = lines.length === 1 ? (lines[0] ? `Top ${lines[0]} in each division qualify for the playoffs (dashed line). ` : "")
        : groups.some(g => g.line) ? "The dashed line in each division shows who qualifies for the playoffs. " : "";
    }
    render();
  }

  /* ---------- Teams ---------- */
  function initTeams() {
    const grid = $("#teams"); if (!grid) return;
    const st = MB.computeStandings(SID);
    const recOf = id => st.find(r => r.team.id === id);
    const divName = id => (D.divisions.find(d => d.id === id) || {}).name || "";
    const roster = id => playersWithStats().filter(p => p.team.id === id);
    grid.innerHTML = D.teams.map(t => {
      const r = recOf(t.id), rank = st.indexOf(r) + 1;
      const top = roster(t.id).sort((a, b) => b.ppg - a.ppg)[0];
      return `<button class="card team-card" data-team="${esc(t.id)}">
        <span class="stripe" style="background:${esc(t.color)}"></span>
        <div class="top">${badge(t, "lg")}<div><h3>${esc(t.name)}</h3><div class="rec">${r.w}–${r.l} · ${ordinal(rank)} overall${divName(t.division) ? " · " + esc(divName(t.division)) : ""}</div></div></div>
        <div class="mini"><div><b>${(r.gp ? r.pf / r.gp : 0).toFixed(1)}</b>PPG</div><div><b>${(r.gp ? r.pa / r.gp : 0).toFixed(1)}</b>OPP PPG</div><div><b>${roster(t.id).length}</b>Players</div></div>
        ${top && top.ppg ? `<p style="margin:14px 0 0;font-size:14px;color:var(--muted)">Top scorer: <b style="color:var(--ink)">${esc(top.name)}</b></p>` : ""}
      </button>`;
    }).join("") || `<div class="empty">No teams yet.</div>`;
    grid.addEventListener("click", e => { const c = e.target.closest("[data-team]"); if (c) openTeam(c.dataset.team); });
    const modal = $("#team-modal");
    modal.addEventListener("click", e => { if (e.target === modal || e.target.closest(".close")) closeModal(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
    function closeModal() { modal.classList.remove("open"); document.body.style.overflow = ""; }
    function openTeam(id) {
      const t = teamOf(id), r = recOf(id);
      const rows = roster(id).sort((a, b) => a.num - b.num).map(p => `<tr><td>#${esc(p.num)}</td><td class="left"><b>${pname(p)}</b></td><td>${esc(p.pos)}</td><td>${p.gp}</td><td>${p.ppg.toFixed(1)}</td><td>${p.rpg.toFixed(1)}</td><td>${p.apg.toFixed(1)}</td></tr>`).join("") || `<tr><td colspan="7" style="text-align:center">No players on this roster yet.</td></tr>`;
      const nextG = seasonGames().filter(g => (g.home === id || g.away === id) && !isPlayed(g)).sort((a, b) => a.date.localeCompare(b.date))[0];
      $(".modal-box", modal).innerHTML = `
        <div class="modal-head" style="background:${esc(t.color)}">${badge(t, "lg")}<div><h3>${esc(t.name)}</h3><div>${r.w}–${r.l} · Streak ${r.streak}</div></div><button class="close" aria-label="Close">✕</button></div>
        <div class="modal-body">
          <h4 style="font-size:22px">Roster</h4>
          <div class="table-wrap"><table><thead><tr><th>#</th><th class="left">Player</th><th>Pos</th><th>GP</th><th>PPG</th><th>RPG</th><th>APG</th></tr></thead><tbody>${rows}</tbody></table></div>
          ${nextG ? `<h4 style="font-size:22px;margin-top:24px">Next game</h4><div class="games">${gameCard(nextG)}</div>` : ""}
          <p style="margin-top:20px"><a class="btn btn-blue" href="schedule.html?season=${esc(SID)}&team=${esc(id)}">Full team schedule</a></p>
        </div>`;
      modal.classList.add("open"); document.body.style.overflow = "hidden";
    }
  }

  /* ---------- Stats ---------- */
  function initStats() {
    const lead = $("#leaders"); if (!lead) return;
    const players = playersWithStats().filter(p => +p.gp > 0);
    const cats = [["ppg", "Points"], ["rpg", "Rebounds"], ["apg", "Assists"], ["tpg", "3-Pointers"]];
    lead.innerHTML = players.length ? cats.map(([k, label]) => {
      const top = [...players].sort((a, b) => b[k] - a[k]).slice(0, 5);
      return `<div class="leader"><h3>${label} / game</h3><ol>${top.map(p => `<li>${badge(p.team)}<span class="who">${pname(p)}<small>${esc(p.team.name)}</small></span><span class="val">${p[k].toFixed(1)}</span></li>`).join("")}</ol></div>`;
    }).join("") : `<div class="empty" style="grid-column:1/-1">No stats entered for this season yet.</div>`;
    const sel = $("#stats-team");
    sel.innerHTML = `<option value="">All teams</option>` + D.teams.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("");
    const search = $("#stats-search");
    let sortKey = "ppg", dir = -1;
    const cols = [["name", "Player", "left"], ["team", "Team", "left"], ["pos", "Pos"], ["gp", "GP"], ["pts", "PTS"], ["ppg", "PPG"], ["reb", "REB"], ["rpg", "RPG"], ["ast", "AST"], ["apg", "APG"], ["threes", "3PM"]];
    function render() {
      const q = search.value.trim().toLowerCase(), team = sel.value;
      const list = players.filter(p => (!team || p.team.id === team) && (!q || p.name.toLowerCase().includes(q)));
      list.sort((a, b) => {
        const va = sortKey === "team" ? a.team.name : a[sortKey], vb = sortKey === "team" ? b.team.name : b[sortKey];
        return (typeof va === "string" ? va.localeCompare(vb) : va - vb) * dir;
      });
      const head = cols.map(([k, l, c]) => `<th class="sortable ${c || ""} ${k === sortKey ? "sorted" : ""}" data-k="${k}">${l}${k === sortKey ? (dir < 0 ? " ▼" : " ▲") : ""}</th>`).join("");
      const body = list.map(p => `<tr><td><b>${pname(p)}</b></td><td class="left">${teamCell(p.team)}</td><td>${esc(p.pos)}</td><td>${p.gp}</td><td>${p.pts}</td><td><b>${p.ppg.toFixed(1)}</b></td><td>${p.reb}</td><td>${p.rpg.toFixed(1)}</td><td>${p.ast}</td><td>${p.apg.toFixed(1)}</td><td>${p.threes}</td></tr>`).join("");
      $("#stats-table").innerHTML = `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="11" style="text-align:center;padding:30px">No players found.</td></tr>`}</tbody></table></div>`;
    }
    $("#stats-table").addEventListener("click", e => {
      const th = e.target.closest("th[data-k]"); if (!th) return;
      const k = th.dataset.k;
      if (k === sortKey) dir *= -1; else { sortKey = k; dir = ["name", "team", "pos"].includes(k) ? 1 : -1; }
      render();
    });
    sel.addEventListener("change", render); search.addEventListener("input", render);
    render();
  }

  /* ---------- Register ---------- */
  function initRegister() {
    const form = $("#register-form"); if (!form) return;
    const seasonSel = $("#season");
    const upcoming = D.seasons.filter(s => s.id !== SID || true);
    seasonSel.innerHTML = upcoming.map(s => `<option>${esc(s.name)}</option>`).join("") + `<option>Next season</option>`;
    const teamFields = $("#team-fields");
    const sync = () => { const v = form.querySelector('input[name="type"]:checked').value; teamFields.style.display = v === "Team" ? "grid" : "none"; $("#team_name").required = v === "Team"; };
    $$('input[name="type"]', form).forEach(r => r.addEventListener("change", sync)); sync();
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const data = new FormData(form), msg = $("#form-msg");
      if (L.formEndpoint) {
        try {
          const res = await fetch(L.formEndpoint, { method: "POST", body: data, headers: { Accept: "application/json" } });
          if (!res.ok) throw new Error();
          msg.textContent = "Thanks! Your registration was received. We'll be in touch soon."; msg.style.display = "block"; form.reset(); sync();
        } catch { msg.textContent = "Something went wrong. Please email us at " + L.email; msg.style.background = "#ffecec"; msg.style.color = "#a50e13"; msg.style.display = "block"; }
      } else {
        const body = [...data.entries()].filter(([, v]) => v).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join("\n");
        location.href = `mailto:${L.email}?subject=${encodeURIComponent("Metroball Registration — " + (data.get("team_name") || data.get("name")))}&body=${encodeURIComponent(body)}`;
        msg.textContent = "Your email app should open with your registration filled in — just hit send!"; msg.style.display = "block";
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initShared(); initHome(); initGallery(); initSchedule(); initStandings(); initTeams(); initStats(); initRegister();
  });
})();
