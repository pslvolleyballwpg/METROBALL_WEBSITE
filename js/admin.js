/* =========================================================
   METROBALL WINNIPEG — ADMIN PAGE
   ---------------------------------------------------------
   STARTER ADMIN PASSWORD:
   ========================================================= */
const ADMIN_PASSWORD = "metroball2026";
/* ---------------------------------------------------------
   This starter password is only used until you turn on
   "Remember publishing on every computer" (Admin → Dashboard).
   After that you log in with the NEW password you chose there,
   and the password above stops working. The new password is
   not written in any file: it unlocks the GitHub token saved
   (encrypted) in js/publish-key.js.
   ========================================================= */

(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);

  if (!MB.media) { document.addEventListener("DOMContentLoaded", () => alert("Your website has an old copy of js/store.js. Upload every file from the latest metroball.zip, then reload this page with Ctrl+Shift+R (Cmd+Shift+R on a Mac).")); }
  let D = JSON.parse(JSON.stringify(MB.data));
  D.gallery = D.gallery || []; D.sponsors = D.sponsors || [];
  let dirty = MB.usingLocal; // has changes not in the published data.js
  let tab = "publish";
  let ws = sessionStorage.getItem("mb-ws") || MB.currentSeasonId(); // working season
  if (!D.seasons.some(s => s.id === ws)) ws = MB.currentSeasonId();
  const ui = { gTeam: "", gShow: "all", pTeam: "", pSearch: "", galAlbum: "", galNewAlbum: "", galDate: "" };

  const content = $("#content");
  const find = (c, id) => D[c].find(x => String(x.id) === String(id));
  const teamName = id => (find("teams", id) || {}).name || "TBD";
  const isPlayed = MB.isPlayed;

  /* ---------- Login ---------- */
  function showApp() { $("#login").hidden = true; $("#login").style.display = "none"; $("#app").hidden = false; route(); refreshMedia(true); }
  // the encrypted GitHub details from js/publish-key.js (only there after "Remember publishing on every computer")
  const BOX = window.MB_PUBLISH_KEY && window.MB_PUBLISH_KEY.data ? window.MB_PUBLISH_KEY : null;
  $("#login-form").addEventListener("submit", async e => {
    e.preventDefault();
    const pass = $("#login-pass").value, err = $("#login-err"), btn = e.target.querySelector("button");
    const fail = msg => { err.textContent = msg; err.style.display = "block"; };
    err.style.display = "none";
    if (BOX) { // the password is right only if it unlocks the saved GitHub details
      if (!(window.crypto && crypto.subtle)) return fail("Open this page with https:// to log in.");
      btn.disabled = true; btn.textContent = "Checking…";
      try { const g = await openKeyBox(BOX, pass); sessionStorage.setItem(GH_SESSION, JSON.stringify(g)); sessionStorage.setItem("mb-admin", "1"); showApp(); }
      catch { fail("Wrong password."); }
      btn.disabled = false; btn.textContent = "Log In";
      return;
    }
    if (pass === ADMIN_PASSWORD) { sessionStorage.setItem("mb-admin", "1"); showApp(); }
    else fail("Wrong password.");
  });

  /* ---------- Save / status ---------- */
  function save(msg = "Saved") {
    MB.save(D); dirty = true; toast(msg); renderStatus();
  }
  let tt;
  function toast(msg) { const t = $("#toast"); t.textContent = "✓ " + msg; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 1600); }
  function renderStatus() {
    const s = $("#status");
    s.classList.toggle("show", (dirty || mediaState.pending > 0) && tab !== "publish");
    s.innerHTML = `⚠️ You have changes that aren't live yet. You can see them in this browser, but visitors can't. <a class="btn btn-red" href="#publish">Publish</a>`;
  }

  /* ---------- Routing ---------- */
  function route() {
    tab = (location.hash || "#publish").slice(1);
    if (!VIEWS[tab]) tab = "publish";
    Object.values(sel).forEach(s => s.clear());
    $$("#admin-nav a").forEach(a => a.classList.toggle("active", a.dataset.tab === tab));
    render();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  function render() {
    try { content.innerHTML = VIEWS[tab](); }
    catch (err) {
      console.error(err);
      content.innerHTML = `<h1>Something went wrong</h1><div class="panel"><p>This page couldn't open. This usually means some website files are old versions.</p>
        <ol class="steps"><li>Make sure you uploaded <b>every</b> file from the latest metroball.zip (including admin.html, js/store.js and js/admin.js).</li>
        <li>Then reload this page with <b>Ctrl+Shift+R</b> (Windows) or <b>Cmd+Shift+R</b> (Mac).</li></ol>
        <p class="hint">Details: ${esc(err && err.message)}</p></div>`;
    }
    renderStatus(); renderBulk(); if (MB.showLocalMedia) MB.showLocalMedia(content, true);
  }

  /* ---------- Small HTML helpers ---------- */
  const opt = (v, label, sel) => `<option value="${esc(v)}"${String(v) === String(sel ?? "") ? " selected" : ""}>${esc(label)}</option>`;
  const teamOpts = (sel, blank) => (blank !== undefined ? opt("", blank, sel) : "") + D.teams.map(t => opt(t.id, t.name, sel)).join("");
  /* team spots: how many teams each division (and the whole league) can hold. 0 or empty = no limit */
  const divCount = id => D.teams.filter(t => t.division === id).length;
  const divCap = d => Math.max(0, parseInt((d || {}).spots, 10) || 0);
  const leagueCap = () => Math.max(0, parseInt(D.league.teamSpots, 10) || 0);
  function spotsWarning(divId, n = 1, newTeams = false) {
    const out = [], d = divId ? find("divisions", divId) : null, cap = divCap(d), lc = leagueCap();
    if (d && cap && divCount(d.id) + n > cap) out.push(`${d.name} has ${cap} team spots and ${divCount(d.id)} are already filled.`);
    if (newTeams && lc && D.teams.length + n > lc) out.push(`The league has ${lc} team spots in total and ${D.teams.length} are already filled.`);
    return out.join("\n");
  }
  const okToFill = (divId, n = 1, newTeams = false) => { const w = spotsWarning(divId, n, newTeams); return !w || confirm(`${w}\n\nAdd anyway?`); };
  const spotsChip = (n, cap) => !cap ? `<span class="chip">${n} ${n === 1 ? "team" : "teams"} · no limit</span>`
    : n > cap ? `<span class="chip red">${n} / ${cap} · over by ${n - cap}</span>`
    : n === cap ? `<span class="chip gold">${n} / ${cap} · full</span>`
    : `<span class="chip" style="background:#e2f6ec;color:#0b6b48">${n} / ${cap} · ${cap - n} open</span>`;
  const divOpts = sel => opt("", "— No division —", sel) + D.divisions.map(d => opt(d.id, d.name + (divCap(d) ? ` (${divCount(d.id)}/${divCap(d)}${divCount(d.id) >= divCap(d) ? " full" : ""})` : ""), sel)).join("");
  const seasonOpts = sel => D.seasons.map(s => opt(s.id, s.name + (s.id === D.league.currentSeason ? " (current)" : ""), sel)).join("");
  const posOpts = sel => ["G", "F", "C", "G/F", "F/C"].map(p => opt(p, p, sel)).join("");
  // bound input: changes save straight into the data
  const bind = (c, id, f, val, o = {}) => {
    const attrs = `data-c="${c}" data-id="${esc(id)}" data-f="${f}" data-t="${o.t || "str"}"${o.rr ? " data-rr" : ""}${o.cls ? ` class="${o.cls}"` : ""}${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}${o.list ? ` list="${o.list}"` : ""}`;
    if (o.options !== undefined) return `<select ${attrs}>${o.options}</select>`;
    if (o.area) return `<textarea ${attrs}>${esc(val)}</textarea>`;
    return `<input type="${o.type || "text"}" ${attrs} value="${esc(val ?? "")}"${o.type === "number" ? ' min="0" inputmode="numeric"' : ""}>`;
  };
  /* multi-select: one set of selected ids per list */
  const sel = { games: new Set(), players: new Set(), teams: new Set(), news: new Set(), seasons: new Set(), divisions: new Set(), fees: new Set(), gallery: new Set(), sponsors: new Set() };
  const selBox = (c, id) => `<input type="checkbox" class="sel" data-sel="${c}" data-id="${esc(id)}" title="Select (Shift-click to select a range)"${sel[c].has(String(id)) ? " checked" : ""}>`;
  const selAll = (c, ids) => { ids = ids.map(String); const all = ids.length && ids.every(i => sel[c].has(i)); return `<input type="checkbox" class="sel-all" data-sel="${c}" data-ids="${esc(JSON.stringify(ids))}" title="Select all"${all ? " checked" : ""}>`; };
  const delBtn = (c, id, label = "Delete") => `<button class="icon-btn" title="${label}" data-act="del" data-c="${c}" data-id="${esc(id)}">🗑</button>`;
  // locations already used (plus the league venue), offered as suggestions in every location box
  const knownLocations = () => [...new Set([D.league.venue, ...D.games.map(g => g.location)].map(x => String(x || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const locList = (id = "loc-list") => `<datalist id="${id}">${knownLocations().map(x => `<option value="${esc(x)}">`).join("")}</datalist>`;
  const seasonPicker = () => `<label>Season<select data-ui="ws">${seasonOpts(ws)}</select></label>`;

  /* =========================================================
     VIEWS
     ========================================================= */
  const VIEWS = {};

  /* ---------- Dashboard & Publish ---------- */
  VIEWS.publish = () => {
    const sg = D.games.filter(g => g.season === ws);
    const cur = find("seasons", D.league.currentSeason);
    return `
      <h1>Dashboard</h1>
      <p class="sub">Current season: <b>${esc(cur ? cur.name : "none")}</b> · Registration: <a href="#registrations"><b>${F().regStatus(D.league).status === "open" ? "🟢 open" : "🔴 closed"}</b></a></p>
      <div class="stat-grid">
        <div class="stat-box"><b>${D.seasons.length}</b><span>Seasons</span></div>
        <div class="stat-box"><b>${D.divisions.length}</b><span>Divisions</span></div>
        <div class="stat-box"><b>${D.teams.length}</b><span>Teams</span></div>
        <div class="stat-box"><b>${D.players.length}</b><span>Players</span></div>
        <div class="stat-box"><b>${sg.filter(isPlayed).length}/${sg.length}</b><span>Games played</span></div>
        <div class="stat-box"><b>${D.gallery.length}</b><span>Photos</span></div>
        <div class="stat-box"><b>${D.sponsors.length}</b><span>Sponsors</span></div>
      </div>
      ${publishPanel()}
      <div class="panel">
        <h2>Quick start</h2>
        <ul class="steps">
          <li><a href="#games">Games &amp; Scores</a>: enter final scores. Standings update automatically.</li>
          <li><a href="#players">Players &amp; Stats</a>: add players and enter their stats after each game.</li>
          <li><a href="#teams">Teams &amp; Rosters</a>: rename teams, change colours and move players between rosters.</li>
          <li><a href="#seasons">Seasons</a>: start a new season, then build its schedule under Games.</li>
          <li><a href="#divisions">Divisions</a>: create divisions and assign teams to them.</li>
          <li><a href="#gallery">Gallery</a>: add game-day photos. They show on the website's Gallery page.</li>
          <li><a href="#sponsors">Sponsors</a>: add sponsor logos for the band on the home page.</li>
          <li><a href="#league">League Settings → Website pages</a>: turn pages on or off in the website's menu.</li>
          <li><a href="#registrations">Registrations</a>: set registration fees and their dates, see team and player sign-ups, update their status, and export them to Excel.</li>
        </ul>
      </div>`;
  };


  /* ---------- One-click publishing through GitHub ---------- */
  const GH_KEY = "metroball-github";            // saved on this computer only (Connect & test)
  const GH_SESSION = "metroball-github-session"; // unlocked at login from js/publish-key.js, gone when the browser closes
  const gh = () => { try { return JSON.parse(sessionStorage.getItem(GH_SESSION)) || JSON.parse(localStorage.getItem(GH_KEY)) || null; } catch { return null; } };

  /* ---------- Remember publishing on every computer ----------
     The GitHub details are encrypted with the admin password (PBKDF2 + AES-GCM)
     and saved to js/publish-key.js. Only the right password can unlock them. */
  const KEY_FILE = "js/publish-key.js";
  let keyOn = !!BOX;
  const keyPath = g => g.path.replace(/js\/data\.js$/, "") + KEY_FILE;
  const u8b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const b64u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function boxKey(pass, salt, iter) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function sealKeyBox(g, pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 600000;
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await boxKey(pass, salt, iter), new TextEncoder().encode(JSON.stringify(g))));
    return { v: 1, iter, salt: u8b64(salt), iv: u8b64(iv), data: u8b64(data) };
  }
  async function openKeyBox(box, pass) {
    const out = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64u8(box.iv) }, await boxKey(pass, b64u8(box.salt), +box.iter || 600000), b64u8(box.data));
    return JSON.parse(new TextDecoder().decode(out));
  }
  function rememberPanel() {
    if (keyOn) return `
      <div style="margin-top:18px;padding-top:16px;border-top:1px solid #e3e5ee">
        <h3 style="margin:0 0 6px">🔐 Publishing is remembered on every computer</h3>
        <p class="hint" style="margin:0 0 10px">Log in with your admin password on any computer and <b>Publish</b> works straight away. To change the admin password, type a new one here.</p>
        ${rememberForm("Change password")}
        <p class="hint" style="margin:10px 0 0"><button class="link-btn" style="color:var(--red)" data-act="ghForget">Turn this off</button> (you'll log in with the starter password in admin.js again, and connect GitHub on each computer).</p>
      </div>`;
    return `
      <div style="margin-top:18px;padding-top:16px;border-top:1px solid #e3e5ee">
        <h3 style="margin:0 0 6px">🔐 Remember publishing on every computer</h3>
        <p class="hint" style="margin:0 0 10px">Choose a <b>new admin password</b>. Your GitHub token is locked with it and saved to your website, so on any computer you just log in and press Publish. The old password stops working. Use at least 12 characters. A short sentence that's easy to remember works well.</p>
        ${rememberForm("Save for every computer")}
      </div>`;
  }
  const rememberForm = label => `<form class="form-row" data-form="ghRemember">
      <div class="f"><label>New admin password</label><input name="p1" type="password" required minlength="12" autocomplete="new-password"></div>
      <div class="f"><label>Type it again</label><input name="p2" type="password" required minlength="12" autocomplete="new-password"></div>
      <button class="btn btn-blue">${label}</button></form>`;
  function publishPanel() {
    const g = gh();
    const pend = mediaState.pending;
    const status = `<h2>${dirty || pend ? "⚠️ You have unpublished changes" : "✅ Everything is published"}</h2>
      ${pend ? `<p>📷 <b>${pend} new ${pend === 1 ? "image" : "images"}</b> (photos or sponsor logos) will be uploaded when you publish.</p>` : ""}
      ${dirty ? `<p>Your edits are saved in <b>this browser</b>. <b>Visitors won't see them until you publish.</b></p>` : `<p>The website is up to date. Make changes in the tabs on the left, then come back here and press Publish.</p>`}`;
    const tools = `<button class="btn btn-outline" data-act="backup">Save backup (.json)</button>
      <label class="btn btn-outline" style="cursor:pointer">Import data.js / backup<input type="file" id="import-file" accept=".js,.json" hidden></label>
      ${dirty ? `<button class="btn btn-outline" data-act="discard">Discard my changes</button>` : ""}`;
    if (g && g.token) return `
      <div class="panel" id="publish">
        ${status}
        <div class="form-row" style="margin-top:14px">
          <button class="btn btn-red" data-act="ghPublish" style="font-size:20px;padding:12px 30px">🚀 Publish now</button>
          ${tools}
        </div>
        <p class="hint" style="margin:14px 0 0">Connected to GitHub: <b>${esc(g.owner)}/${esc(g.repo)}</b> (${esc(g.branch)} · ${esc(g.path)}). After you publish, the live site updates within about 1–2 minutes. <button class="link-btn" style="color:var(--blue)" data-act="ghDisconnect">Disconnect</button></p>
        <p class="hint" id="gh-result" style="margin:8px 0 0"></p>
        ${rememberPanel()}
      </div>`;
    return `
      <div class="panel" id="publish">
        ${status}
        ${pend ? `<p><b>Publishing by hand:</b> download the update (.zip) and unzip it. Upload its <code>js</code> and <code>images</code> folders to your host, so the new <code>data.js</code> and the new images replace or join the old files.</p>
        <div class="form-row"><button class="btn btn-red" data-act="download">⬇ Download update (.zip)</button>${tools}</div>`
        : `<p><b>Publishing by hand:</b> download <code>data.js</code> and upload it to the <code>js/</code> folder on your host.</p>
        <div class="form-row"><button class="btn btn-red" data-act="download">⬇ Download data.js</button>${tools}</div>`}
      </div>
      <form class="panel" data-form="ghConnect">
        <h2>🚀 Turn on one-click publishing</h2>
        <p class="hint">Connect your site's GitHub repository once. After that, the <b>Publish</b> button updates the live website automatically, with nothing to download or upload. Setup steps are in the README.</p>
        <div class="form-row">
          <div class="f"><label>GitHub username</label><input name="owner" required placeholder="e.g. metroballwpg" value="${esc((g || {}).owner || "")}"></div>
          <div class="f"><label>Repository name</label><input name="repo" required placeholder="e.g. metroball" value="${esc((g || {}).repo || "")}"></div>
          <div class="f sm"><label>Branch</label><input name="branch" value="${esc((g || {}).branch || "main")}"></div>
          <div class="f"><label>Data file path</label><input name="path" value="${esc((g || {}).path || "js/data.js")}"></div>
        </div>
        <div class="form-row" style="margin-top:12px">
          <div class="f lg"><label>Access token (fine-grained, "Contents: Read and write")</label><input name="token" type="password" required placeholder="github_pat_…" autocomplete="off"></div>
          <button class="btn btn-blue">Connect &amp; test</button>
        </div>
        <p class="hint" style="margin:10px 0 0">🔒 The token is stored only in this browser on this computer. It is never put on the website or in data.js.</p>
        <p class="hint" id="gh-result" style="margin:8px 0 0"></p>
      </form>`;
  }
  const b64 = str => { const bytes = new TextEncoder().encode(str); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); };
  async function ghApi(g, method, body, path = g.path) {
    const url = `https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}/contents/${path.split("/").map(encodeURIComponent).join("/")}` + (method === "GET" ? `?ref=${encodeURIComponent(g.branch)}` : "");
    const res = await fetch(url, { method, cache: "no-store", headers: { Authorization: `Bearer ${g.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    let json = {}; try { json = await res.json(); } catch {}
    return { ok: res.ok, status: res.status, json };
  }
  const ghError = r => r.status === 401 ? "The token was rejected. Check that it's copied correctly and hasn't expired."
    : r.status === 403 ? "The token doesn't have permission. It needs \"Contents: Read and write\" on this repository."
    : r.status === 404 ? "Couldn't find that repository, branch or file. Check the username, repository name, branch and path (and that the token can access this repository)."
    : r.status === 409 || r.status === 422 ? "The file changed on GitHub while you were publishing. Press Publish again."
    : `GitHub said: ${r.json.message || "error " + r.status}`;
  const fileText = () => `/* =========================================================
   METROBALL WINNIPEG — LEAGUE DATA
   Published from the Admin page: ${new Date().toLocaleString("en-CA")}
   ========================================================= */
window.LEAGUE_DATA = ` + JSON.stringify(D, null, 2) + ";\n";
  async function ghPublish(btn) {
    const g = gh(), out = $("#gh-result");
    btn.disabled = true; btn.textContent = "Publishing…";
    try {
      // 1. new photos and logos, 2. images that were deleted, 3. the league data
      const root = g.path.replace(/js\/data\.js$/, "");
      const up = await pendingMedia();
      for (let i = 0; i < up.length; i++) {
        btn.textContent = `Uploading image ${i + 1} of ${up.length}…`;
        const r = await ghApi(g, "PUT", { message: `Add ${up[i].path}`, content: await blobB64(up[i].blob), branch: g.branch }, root + up[i].path);
        if (!r.ok && r.status !== 422) throw r; // 422: it's already there from an earlier try
        await MB.media.markUploaded(up[i].path);
      }
      for (const p of getTrash()) {
        btn.textContent = "Removing deleted images…";
        const cur = await ghApi(g, "GET", null, root + p);
        if (cur.ok && cur.json.sha) { const r = await ghApi(g, "DELETE", { message: `Remove ${p}`, sha: cur.json.sha, branch: g.branch }, root + p); if (!r.ok && r.status !== 404) throw r; }
        setTrash(getTrash().filter(x => x !== p));
      }
      btn.textContent = "Publishing…";
      const cur = await ghApi(g, "GET");
      if (!cur.ok && cur.status !== 404) throw cur;
      D.updated = new Date().toISOString();
      const res = await ghApi(g, "PUT", { message: `Update league data (${new Date().toLocaleString("en-CA")})`, content: b64(fileText()), branch: g.branch, ...(cur.ok ? { sha: cur.json.sha } : {}) });
      if (!res.ok) throw res;
      localStorage.setItem(MB.KEY, JSON.stringify({ saved: Date.parse(D.updated), data: D, published: true }));
      dirty = false; mediaState.pending = 0; render();
      $("#gh-result").innerHTML = `✅ <b>Published!</b> The live site will update in about 1–2 minutes.`;
      toast("Published!");
    } catch (r) {
      btn.disabled = false; btn.textContent = "🚀 Publish now";
      out.style.color = "var(--red)"; out.textContent = "❌ " + (r && r.status ? ghError(r) : "Couldn't reach GitHub. Check your internet connection and try again.");
    }
  }

  /* ---------- Seasons ---------- */
  VIEWS.seasons = () => `
    <h1>Seasons</h1>
    <p class="sub">Each season keeps its own schedule, scores, standings and player stats. The <b>current</b> season is what visitors see first.</p>
    <div class="panel">
      <h2>All seasons</h2>
      <div class="scroll-x"><table class="atable">
        <thead><tr><th>${selAll("seasons", D.seasons.map(s => s.id))}</th><th>Current</th><th>Season name</th><th>Start</th><th>End</th><th>Playoffs note</th><th>Games</th><th></th></tr></thead>
        <tbody>${D.seasons.map(s => `<tr>
          <td>${selBox("seasons", s.id)}</td>
          <td><input type="radio" name="cur" data-act="setCurrent" data-id="${esc(s.id)}" ${s.id === D.league.currentSeason ? "checked" : ""} style="width:auto"></td>
          <td>${bind("seasons", s.id, "name", s.name, { cls: "w-lg" })}</td>
          <td>${bind("seasons", s.id, "start", s.start, { type: "date" })}</td>
          <td>${bind("seasons", s.id, "end", s.end, { type: "date" })}</td>
          <td>${bind("seasons", s.id, "playoffs", s.playoffs, { cls: "w-lg", ph: "e.g. Playoffs begin Feb 7" })}</td>
          <td>${D.games.filter(g => g.season === s.id).length}</td>
          <td>${delBtn("seasons", s.id)}</td></tr>`).join("")}</tbody>
      </table></div>
    </div>
    <form class="panel" data-form="addSeason">
      <h2>➕ Add a season</h2>
      <div class="form-row">
        <div class="f lg"><label>Season name</label><input name="name" required placeholder="e.g. Spring 2027"></div>
        <div class="f"><label>Start date</label><input name="start" type="date"></div>
        <div class="f"><label>End date</label><input name="end" type="date"></div>
        <div class="f lg"><label>Playoffs note</label><input name="playoffs" placeholder="optional"></div>
      </div>
      <div class="form-row" style="margin-top:12px">
        <label class="chk"><input type="checkbox" name="makeCurrent" checked> Make this the current season</label>
        <label class="chk"><input type="checkbox" name="keepRosters" checked> Keep the same teams and rosters (stats start at zero)</label>
        <button class="btn btn-red">Add season</button>
      </div>
      <p class="hint" style="margin:10px 0 0">Next, go to <b>Games &amp; Scores</b> to add games one at a time or generate a full round-robin schedule.</p>
    </form>`;

  /* ---------- Divisions ---------- */
  VIEWS.divisions = () => {
    const lc = leagueCap(), total = D.teams.length;
    const divSum = D.divisions.reduce((s, d) => s + divCap(d), 0);
    const allCapped = D.divisions.length > 0 && D.divisions.every(d => divCap(d));
    const noDiv = D.teams.filter(t => !find("divisions", t.division)).length;
    const warns = [];
    if (lc && divSum > lc) warns.push(`The division spots add up to <b>${divSum}</b>, which is more than the league total of <b>${lc}</b>. The league total will stop new teams first.`);
    else if (lc && allCapped && divSum < lc) warns.push(`The division spots add up to only <b>${divSum}</b>, so ${lc - divSum} of the league's ${lc} spots can't be filled. Raise a division's spots or lower the league total.`);
    D.divisions.forEach(d => { const n = divCount(d.id), cap = divCap(d); if (cap && n > cap) warns.push(`<b>${esc(d.name)}</b> has ${n} teams but only ${cap} spots.`); });
    if (lc && total > lc) warns.push(`The league has ${total} teams but only ${lc} spots.`);
    return `
    <h1>Divisions</h1>
    <p class="sub">Group teams into divisions and set how many team spots each one has. When there are divisions, the Standings page shows a table for each one.</p>
    <div class="panel">
      ${D.divisions.length ? `<div class="scroll-x"><table class="atable"><thead><tr><th>${selAll("divisions", D.divisions.map(d => d.id))}</th><th>Division name</th><th>Team spots</th><th>Filled</th><th>Playoff spots</th><th>Teams</th><th></th></tr></thead><tbody>
        ${D.divisions.map(d => `<tr><td>${selBox("divisions", d.id)}</td><td>${bind("divisions", d.id, "name", d.name, { cls: "w-lg", rr: 1 })}</td>
          <td>${bind("divisions", d.id, "spots", divCap(d) || "", { type: "number", t: "int", cls: "w-sm", ph: "No limit", rr: 1 })}</td>
          <td style="white-space:nowrap">${spotsChip(divCount(d.id), divCap(d))}</td>
          <td>${bind("divisions", d.id, "playoffSpots", d.playoffSpots ?? "", { type: "number", t: "optint", cls: "w-sm", ph: `Default (${+D.league.divisionPlayoffSpots || 0})`, rr: 1 })}</td>
          <td>${D.teams.filter(t => t.division === d.id).map(t => esc(t.name)).join(", ") || "<i>none</i>"}</td><td>${delBtn("divisions", d.id)}</td></tr>`).join("")}
      </tbody></table></div>` : `<p>No divisions yet.</p>`}
    </div>
    <div class="panel">
      <h2>Team spots (whole league)</h2>
      <div class="form-row" style="align-items:flex-end">
        <div class="f"><label>Total team spots</label>${bind("league", "", "teamSpots", lc || "", { type: "number", t: "int", ph: "No limit", rr: 1 })}</div>
        <div style="padding-bottom:10px">${spotsChip(total, lc)}</div>
        <div class="hint" style="padding-bottom:10px;margin:0">Division spots add up to <b>${D.divisions.length && allCapped ? divSum : divSum ? divSum + " + unlimited" : "no limit"}</b>${noDiv ? ` · ${noDiv} ${noDiv === 1 ? "team has" : "teams have"} no division` : ""}</div>
      </div>
      <p class="hint" style="margin:8px 0 0">Set each division's spots in the table above and the league's overall limit here. Leave a box empty (or 0) for no limit. When a division or the league is full, you'll be asked before a team is added or moved into it.</p>
      ${warns.map(w => `<p style="color:var(--red);font-weight:600;margin:10px 0 0">⚠️ ${w}</p>`).join("")}
    </div>
    <div class="panel">
      <h2>Assign teams</h2>
      <table class="atable"><thead><tr><th>Team</th><th>Division</th></tr></thead><tbody>
        ${D.teams.map(t => `<tr><td><b>${esc(t.name)}</b></td><td>${bind("teams", t.id, "division", t.division, { options: divOpts(t.division), rr: 1 })}</td></tr>`).join("")}
      </tbody></table>
    </div>
    <div class="panel" style="display:flex;gap:30px;flex-wrap:wrap">
      <form data-form="addDivision" style="flex:1 1 300px">
        <h2>➕ Add a division</h2>
        <div class="form-row"><div class="f lg"><label>Division name</label><input name="name" required placeholder="e.g. East Division"></div><div class="f sm"><label>Team spots</label><input name="spots" type="number" min="0" inputmode="numeric" placeholder="No limit"></div><div class="f sm"><label>Playoff spots</label><input name="playoffSpots" type="number" min="0" inputmode="numeric" placeholder="Default"></div><button class="btn btn-red">Add</button></div>
      </form>
      <form data-form="playoffSpots" style="flex:1 1 300px">
        <h2>Playoff spots</h2>
        <div class="form-row">
          <div class="f"><label>Per division (default)</label>${bind("league", "", "divisionPlayoffSpots", D.league.divisionPlayoffSpots, { type: "number", t: "int", rr: 1 })}</div>
          <div class="f"><label>Overall</label>${bind("league", "", "playoffSpots", D.league.playoffSpots, { type: "number", t: "int" })}</div>
        </div>
        <p class="hint" style="margin:8px 0 0">Sets where the dashed playoff line appears. Use 0 to hide it. To give one division a different number, type it in that division's <b>Playoff spots</b> box above. Leave that box empty to use the default.</p>
      </form>
    </div>`;
  };

  /* ---------- Teams & Rosters ---------- */
  VIEWS.teams = () => {
    const fa = D.players.filter(p => !find("teams", p.team));
    const rosterRows = list => list.sort((a, b) => a.num - b.num).map(p => `<tr>
        <td>${selBox("players", p.id)}</td>
        <td>${bind("players", p.id, "num", p.num, { type: "number", t: "int", cls: "w-xs" })}</td>
        <td>${bind("players", p.id, "name", p.name, { cls: "w-lg" })}</td>
        <td>${bind("players", p.id, "pos", p.pos, { options: posOpts(p.pos) })}</td>
        <td>${bind("players", p.id, "team", p.team, { options: teamOpts(p.team, "Free agent (no team)"), rr: 1 })}</td>
        <td>${delBtn("players", p.id, "Delete player")}</td></tr>`).join("");
    const head = list => `<thead><tr><th>${selAll("players", list.map(p => p.id))}</th><th>#</th><th>Name</th><th>Pos</th><th>Team (move player)</th><th></th></tr></thead>`;
    const addRow = tid => `<form class="form-row" data-form="addPlayer" style="margin-top:10px">
        <input type="hidden" name="team" value="${esc(tid)}">
        <div class="f xs"><label>#</label><input name="num" type="number" min="0"></div>
        <div class="f lg"><label>New player name</label><input name="name" required></div>
        <div class="f sm"><label>Pos</label><select name="pos">${posOpts("G")}</select></div>
        <button class="btn btn-blue btn-sm">+ Add to roster</button></form>`;
    return `
      <h1>Teams &amp; Rosters</h1>
      <p class="sub">Edit team names, abbreviations, colours and divisions. Change the "Team" dropdown on any player to move them to another roster. Tick the boxes to move or delete several players (or teams) at once.</p>
      <form class="panel" data-form="addTeam">
        <h2>➕ Add a team</h2>
        <div class="form-row">
          <div class="f lg"><label>Team name</label><input name="name" required placeholder="e.g. Wolseley Wolves"></div>
          <div class="f sm"><label>Short (3 letters)</label><input name="short" maxlength="4" required placeholder="WOL"></div>
          <div class="f xs"><label>Colour</label><input name="color" type="color" value="#1b2ad6" style="height:40px;padding:2px"></div>
          <div class="f"><label>Division</label><select name="division">${divOpts("")}</select></div>
          <button class="btn btn-red">Add team</button>
        </div>
      </form>
      ${D.teams.length ? `<div class="form-row" style="margin:-6px 0 12px"><label class="chk">${selAll("teams", D.teams.map(t => t.id))} Select all teams</label>
        <button class="btn btn-outline btn-sm" data-act="expandAll">Open all</button><button class="btn btn-outline btn-sm" data-act="collapseAll">Close all</button></div>` : ""}
      ${D.teams.map(t => {
        const roster = D.players.filter(p => p.team === t.id);
        return `<details class="panel team-panel" style="border-left-color:${esc(t.color)}" data-open-key="${esc(t.id)}"${openTeams.has(t.id) ? " open" : ""}>
          <summary>${esc(t.name)} <span class="chip">${roster.length} players</span></summary>
          <div class="team-head">
            <label class="chk" style="padding-bottom:10px">${selBox("teams", t.id)} Select team</label>
            <div class="f" style="display:grid;gap:4px"><label style="font-size:13px;color:var(--muted)">Team name</label>${bind("teams", t.id, "name", t.name, { cls: "w-lg", rr: 1 })}</div>
            <div style="display:grid;gap:4px"><label style="font-size:13px;color:var(--muted)">Short</label>${bind("teams", t.id, "short", t.short, { t: "upper", cls: "w-sm" })}</div>
            <div style="display:grid;gap:4px"><label style="font-size:13px;color:var(--muted)">Colour</label>${bind("teams", t.id, "color", t.color, { type: "color", rr: 1 })}</div>
            <div style="display:grid;gap:4px"><label style="font-size:13px;color:var(--muted)">Division</label>${bind("teams", t.id, "division", t.division, { options: divOpts(t.division) })}</div>
            <button class="btn btn-outline btn-sm" data-act="del" data-c="teams" data-id="${esc(t.id)}">Delete team</button>
          </div>
          <div class="scroll-x"><table class="atable">${head(roster)}<tbody>${rosterRows(roster) || `<tr><td colspan="6"><i>No players yet.</i></td></tr>`}</tbody></table></div>
          ${addRow(t.id)}
        </details>`;
      }).join("")}
      <details class="panel" data-open-key="__fa"${openTeams.has("__fa") ? " open" : ""}>
        <summary>Free agents <span class="chip gold">${fa.length}</span></summary>
        <p class="hint">Players without a team. Choose a team to add them to its roster.</p>
        <div class="scroll-x"><table class="atable">${head(fa)}<tbody>${rosterRows(fa) || `<tr><td colspan="6"><i>No free agents.</i></td></tr>`}</tbody></table></div>
        ${addRow("")}
      </details>`;
  };
  const openTeams = new Set();
  content.addEventListener("toggle", e => { const d = e.target; if (d.dataset && d.dataset.openKey) d.open ? openTeams.add(d.dataset.openKey) : openTeams.delete(d.dataset.openKey); }, true);

  /* ---------- Players & Stats ---------- */
  VIEWS.players = () => {
    const q = ui.pSearch.toLowerCase();
    const list = D.players.filter(p => (!ui.pTeam || p.team === ui.pTeam || (ui.pTeam === "__fa" && !find("teams", p.team))) && (!q || p.name.toLowerCase().includes(q)))
      .sort((a, b) => teamName(a.team).localeCompare(teamName(b.team)) || a.num - b.num);
    const tot = playerTotalsWS();
    const st = p => tot[p.id] || { ...MB.emptyStats(), log: [] };
    return `
      <h1>Players &amp; Stats</h1>
      <p class="sub">Stats are entered <b>game by game</b>. Season totals and averages add up automatically from every game's box score.</p>
      ${gamePickerPanel()}
      <div class="panel">
        <div class="toolbar">
          ${seasonPicker()}
          <label>Team<select data-ui="pTeam">${opt("", "All teams", ui.pTeam)}${D.teams.map(t => opt(t.id, t.name, ui.pTeam)).join("")}${opt("__fa", "Free agents", ui.pTeam)}</select></label>
          <label>Search<input data-ui="pSearch" value="${esc(ui.pSearch)}" placeholder="Player name"></label>
        </div>
        <p class="hint">Edit a player's number, name, position or team here. Click <b>Game log</b> to see and fix their stats game by game.</p>
        <div class="scroll-x"><table class="atable">
          <thead><tr><th>${selAll("players", list.map(p => p.id))}</th><th>#</th><th>Name</th><th>Pos</th><th>Team</th><th>GP</th><th>PTS</th><th>REB</th><th>AST</th><th>3PM</th><th>PPG</th><th></th><th></th></tr></thead>
          <tbody>${list.map(p => { const s = st(p), open = openLogs.has(p.id); return `<tr>
            <td>${selBox("players", p.id)}</td>
            <td>${bind("players", p.id, "num", p.num, { type: "number", t: "int", cls: "w-xs" })}</td>
            <td>${bind("players", p.id, "name", p.name, { cls: "w-md" })}</td>
            <td>${bind("players", p.id, "pos", p.pos, { options: posOpts(p.pos) })}</td>
            <td>${bind("players", p.id, "team", p.team, { options: teamOpts(p.team, "Free agent") })}</td>
            <td>${s.gp}</td><td>${s.pts}</td><td>${s.reb}</td><td>${s.ast}</td><td>${s.threes}</td>
            <td><b>${s.gp ? (s.pts / s.gp).toFixed(1) : "0.0"}</b>${s.legacy ? ` <span class="chip gold" title="Old season totals with no game-by-game stats">totals only</span>` : ""}</td>
            <td><button class="btn btn-outline btn-sm" data-act="toggleLog" data-id="${esc(p.id)}">${open ? "Hide" : "Game log"}</button></td>
            <td>${delBtn("players", p.id)}</td></tr>
            ${open ? `<tr><td colspan="13" style="background:#f7f8fc;padding:10px 14px">${s.log.length ? `<table class="atable" style="background:#fff">
              <thead><tr><th>Date</th><th>Game</th><th>PTS</th><th>REB</th><th>AST</th><th>3PM</th><th></th></tr></thead><tbody>
              ${s.log.map(({ game: g, line: l }) => `<tr><td>${esc(g.date)}</td><td>${esc(teamShort(g.away))} @ ${esc(teamShort(g.home))}</td><td>${l.pts}</td><td>${l.reb}</td><td>${l.ast}</td><td>${l.threes}</td>
                <td><button class="btn btn-blue btn-sm" data-act="box" data-id="${g.id}">Edit box score</button></td></tr>`).join("")}</tbody></table>`
              : `<i>No game stats yet this season.</i>`}</td></tr>` : ""}`; }).join("") || `<tr><td colspan="13"><i>No players found.</i></td></tr>`}</tbody>
        </table></div>
      </div>
      <form class="panel" data-form="addPlayer">
        <h2>➕ Add a player</h2>
        <div class="form-row">
          <div class="f xs"><label>#</label><input name="num" type="number" min="0"></div>
          <div class="f lg"><label>Name</label><input name="name" required></div>
          <div class="f sm"><label>Pos</label><select name="pos">${posOpts("G")}</select></div>
          <div class="f"><label>Team</label><select name="team">${teamOpts(ui.pTeam && ui.pTeam !== "__fa" ? ui.pTeam : "", "Free agent")}</select></div>
          <button class="btn btn-red">Add player</button>
        </div>
      </form>`;
  };
  const openLogs = new Set();
  const teamShort = id => (find("teams", id) || {}).short || "TBD";
  // totals for the working season, calculated from the admin's current data
  function playerTotalsWS() {
    const out = {};
    D.games.filter(g => g.season === ws && Array.isArray(g.lines)).sort((a, b) => (a.date || "").localeCompare(b.date || "") || a.id - b.id)
      .forEach(g => g.lines.forEach(l => { const o = out[l.p] = out[l.p] || { ...MB.emptyStats(), log: [] }; o.gp++; ["pts", "reb", "ast", "threes"].forEach(k => o[k] += +l[k] || 0); o.log.push({ game: g, line: l }); }));
    D.players.forEach(p => { const old = p.stats && p.stats[ws]; if (!out[p.id] && old && +old.gp > 0) out[p.id] = { ...MB.emptyStats(), ...old, log: [], legacy: true }; });
    return out;
  }
  function gamePickerPanel() {
    const gs = D.games.filter(g => g.season === ws && find("teams", g.home) && find("teams", g.away))
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.id - a.id);
    const label = g => `${g.date || "No date"} · ${teamName(g.away)} @ ${teamName(g.home)}${isPlayed(g) ? ` (${g.awayScore}–${g.homeScore})` : ""}${g.lines && g.lines.length ? " ✓ stats entered" : ""}`;
    return `<div class="panel">
        <h2>📋 Enter stats for a game</h2>
        <p class="hint">Pick a game to fill in every player's points, rebounds, assists and 3-pointers. You can also use the <b>Stats</b> button next to any game in Games &amp; Scores.</p>
        <div class="form-row">
          <div class="f lg"><select id="pick-game">${opt("", "Choose a game…")}${gs.map(g => opt(g.id, label(g))).join("")}</select></div>
          <button class="btn btn-red" data-act="boxPick">Enter stats</button>
        </div>
      </div>`;
  }

  /* ---------- Games & Scores ---------- */
  VIEWS.games = () => {
    let games = D.games.filter(g => g.season === ws && (!ui.gTeam || g.home === ui.gTeam || g.away === ui.gTeam));
    if (ui.gShow === "upcoming") games = games.filter(g => !isPlayed(g));
    if (ui.gShow === "played") games = games.filter(isPlayed);
    games.sort((a, b) => (a.week || 0) - (b.week || 0) || (a.date || "").localeCompare(b.date || "") || a.id - b.id);
    const nextWeek = Math.max(0, ...D.games.filter(g => g.season === ws).map(g => +g.week || 0)) + 1;
    return `
      <h1>Games &amp; Scores</h1>
      ${locList()}
      <p class="sub">Type in a final score and the standings update automatically. Leave <b>Location</b> empty to use the league venue from League Settings. Click <b>📋 Stats</b> on a game to enter each player's stats for that game. Leave both scores empty for games that haven't been played. Red rows have a problem, such as a team playing itself.</p>
      <div class="panel">
        <div class="toolbar">
          ${seasonPicker()}
          <label>Team<select data-ui="gTeam">${opt("", "All teams", ui.gTeam)}${D.teams.map(t => opt(t.id, t.name, ui.gTeam)).join("")}</select></label>
          <label>Show<select data-ui="gShow">${opt("all", "All games", ui.gShow)}${opt("upcoming", "Upcoming only", ui.gShow)}${opt("played", "Played only", ui.gShow)}</select></label>
        </div>
        <div class="scroll-x"><table class="atable">
          <thead><tr><th>${selAll("games", games.map(g => g.id))}</th><th>Wk</th><th>Date</th><th>Time</th><th>Location</th><th>Court</th><th>Away team</th><th>Away</th><th>Home</th><th>Home team</th><th></th><th>Player stats</th><th></th></tr></thead>
          <tbody>${games.map(g => `<tr class="${g.home === g.away || !find("teams", g.home) || !find("teams", g.away) ? "warn" : ""} ${isPlayed(g) ? "played" : ""}">
            <td>${selBox("games", g.id)}</td>
            <td>${bind("games", g.id, "week", g.week, { type: "number", t: "int", cls: "w-xs" })}</td>
            <td>${bind("games", g.id, "date", g.date, { type: "date" })}</td>
            <td>${bind("games", g.id, "time", g.time, { cls: "w-sm" })}</td>
            <td>${bind("games", g.id, "location", g.location, { cls: "w-lg", list: "loc-list", ph: D.league.venue || "Location" })}</td>
            <td>${bind("games", g.id, "court", g.court, { cls: "w-sm" })}</td>
            <td>${bind("games", g.id, "away", g.away, { options: teamOpts(g.away, "TBD"), rr: 1 })}</td>
            <td>${bind("games", g.id, "awayScore", g.awayScore, { type: "number", t: "score", cls: "w-xs", rr: 1 })}</td>
            <td>${bind("games", g.id, "homeScore", g.homeScore, { type: "number", t: "score", cls: "w-xs", rr: 1 })}</td>
            <td>${bind("games", g.id, "home", g.home, { options: teamOpts(g.home, "TBD"), rr: 1 })}</td>
            <td>${isPlayed(g) ? `<span class="chip red">Final</span>` : `<span class="chip">Upcoming</span>`}</td>
            <td><button class="btn btn-sm ${g.lines && g.lines.length ? "btn-outline" : "btn-blue"}" data-act="box" data-id="${g.id}">${g.lines && g.lines.length ? "✓ Edit stats" : "📋 Stats"}</button></td>
            <td style="white-space:nowrap">${isPlayed(g) ? `<button class="icon-btn ok" title="Clear score" data-act="clearScore" data-id="${g.id}">↺</button>` : ""}${delBtn("games", g.id)}</td>
          </tr>`).join("") || `<tr><td colspan="13"><i>No games in this season yet. Add one below or generate a schedule.</i></td></tr>`}</tbody>
        </table></div>
      </div>
      <form class="panel" data-form="addGame">
        <h2>➕ Add a game</h2>
        <div class="form-row">
          <div class="f xs"><label>Week</label><input name="week" type="number" min="1" value="${nextWeek}"></div>
          <div class="f"><label>Date</label><input name="date" type="date" required></div>
          <div class="f sm"><label>Time</label><input name="time" placeholder="7:00 PM"></div>
          <div class="f lg"><label>Location</label><input name="location" list="loc-list" placeholder="${esc(D.league.venue || "e.g. Maples Collegiate Gym")}"></div>
          <div class="f sm"><label>Court</label><input name="court" placeholder="Court 1"></div>
          <div class="f"><label>Away team</label><select name="away" required>${teamOpts("", "Choose…")}</select></div>
          <div class="f xs"><label>Score</label><input name="awayScore" type="number" min="0"></div>
          <div class="f xs"><label>Score</label><input name="homeScore" type="number" min="0"></div>
          <div class="f"><label>Home team</label><select name="home" required>${teamOpts("", "Choose…")}</select></div>
          <button class="btn btn-red">Add game</button>
        </div>
      </form>
      <details class="panel">
        <summary>⚡ Generate a full schedule (round robin)</summary>
        <form data-form="genSchedule">
          <p class="hint">Creates games where every selected team plays every other team once (or twice). They're added to <b>${esc((find("seasons", ws) || {}).name)}</b> after any existing games.</p>
          <div class="form-row" style="margin-bottom:12px">${D.teams.map(t => `<label class="chk"><input type="checkbox" name="t" value="${esc(t.id)}" checked> ${esc(t.name)}</label>`).join("")}</div>
          <div class="form-row">
            <div class="f"><label>First game day</label><input name="start" type="date" required></div>
            <div class="f sm"><label>Days between</label><input name="every" type="number" min="1" value="7"></div>
            <div class="f lg"><label>Time slots (comma separated)</label><input name="times" value="6:00 PM, 7:15 PM, 8:30 PM, 9:45 PM"></div>
            <div class="f"><label>Courts (comma separated)</label><input name="courts" value="Court 1, Court 2"></div>
            <div class="f lg"><label>Location</label><input name="location" list="loc-list" placeholder="${esc(D.league.venue || "Leave empty for the league venue")}"></div>
            <label class="chk"><input type="checkbox" name="double"> Play each team twice</label>
            <button class="btn btn-blue">Generate</button>
          </div>
        </form>
      </details>`;
  };

  /* ---------- Gallery ---------- */
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const albumsOf = () => [...new Set(D.gallery.map(p => String(p.album || "").trim()).filter(Boolean))];
  const sortPhotos = list => [...list].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.added || 0) - (a.added || 0));
  VIEWS.gallery = () => {
    const albums = albumsOf();
    if (ui.galAlbum && ui.galAlbum !== "__none" && !albums.includes(ui.galAlbum)) ui.galAlbum = "";
    const list = sortPhotos(D.gallery.filter(p => !ui.galAlbum || (ui.galAlbum === "__none" ? !p.album : p.album === ui.galAlbum)));
    const dl = `<datalist id="album-list">${albums.map(a => `<option value="${esc(a)}">`).join("")}</datalist>`;
    return `
      <h1>Gallery</h1>
      <p class="sub">Photos show on the website's <a href="gallery.html" target="_blank">Gallery page</a>, newest first. Group them into albums (for example one per game day) so visitors can filter them.</p>
      ${MB.media && MB.media.memoryOnly ? `<div class="panel" style="background:#fff6d6;border:1px solid #f0d67a">⚠️ This browser isn't letting the admin page save photos (this happens in private/incognito windows). You can still add photos and logos, but <b>publish before you close or reload this page</b>, or they'll be lost.</div>` : ""}
      ${dl}
      <div class="panel">
        <h2>➕ Add photos</h2>
        <div class="form-row" style="margin-bottom:12px">
          <div class="f lg"><label>Album (optional)</label><input id="gal-album" list="album-list" value="${esc(ui.galNewAlbum)}" placeholder="e.g. Week 5 · Oct 18"></div>
          <div class="f"><label>Date</label><input id="gal-date" type="date" value="${esc(ui.galDate || today())}"></div>
        </div>
        <label class="dropzone" id="gal-drop">
          <input type="file" id="gal-files" accept="image/*" multiple hidden>
          <b>📷 Choose photos</b><span>or drag them here. You can pick many at once.</span>
          <small>Big photos are made smaller automatically (up to 1600 pixels wide) so the website stays fast. Location data from phones is removed.</small>
        </label>
        <p class="hint" id="gal-progress" style="margin:10px 0 0"></p>
        <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Or add a photo by link</summary>
          <form class="form-row" data-form="addPhotoUrl" style="margin-top:10px">
            <div class="f lg"><label>Image link (https://…)</label><input name="url" required placeholder="https://…/photo.jpg"></div>
            <div class="f lg"><label>Caption</label><input name="caption"></div>
            <button class="btn btn-blue btn-sm">Add</button>
          </form>
        </details>
      </div>
      <div class="panel">
        <div class="toolbar">
          <label>Album<select data-ui="galAlbum">${opt("", `All photos (${D.gallery.length})`, ui.galAlbum)}${albums.map(a => opt(a, `${a} (${D.gallery.filter(p => p.album === a).length})`, ui.galAlbum)).join("")}${D.gallery.some(p => !p.album) ? opt("__none", "No album", ui.galAlbum) : ""}</select></label>
          ${list.length ? `<span style="display:flex;gap:8px;align-items:center;font-weight:600;padding-bottom:10px">${selAll("gallery", list.map(p => p.id))} Select all</span>` : ""}
        </div>
        ${list.length ? `<div class="admin-photos">${list.map(p => `<div class="admin-photo">
            <div class="admin-photo-img">${MB.img(p.src, p.caption || "", 'loading="lazy"')}<span class="admin-photo-sel">${selBox("gallery", p.id)}</span></div>
            ${bind("gallery", p.id, "caption", p.caption, { ph: "Caption (optional)" })}
            ${bind("gallery", p.id, "album", p.album, { ph: "Album (optional)", list: "album-list", rr: 1 })}
            <div class="admin-photo-row">${bind("gallery", p.id, "date", p.date, { type: "date" })}${delBtn("gallery", p.id, "Delete photo")}</div>
          </div>`).join("")}</div>` : `<p><i>No photos${ui.galAlbum ? " in this album" : " yet. Add some above"}.</i></p>`}
      </div>`;
  };

  /* ---------- Sponsors ---------- */
  VIEWS.sponsors = () => {
    const list = D.sponsors;
    return `
      <h1>Sponsors</h1>
      <p class="sub">Sponsor logos show in a band on the <a href="index.html" target="_blank">home page</a>, in the order below. Visitors can click a logo to open the sponsor's website. <b>Featured</b> sponsors get a bigger logo.</p>
      ${MB.media && MB.media.memoryOnly ? `<div class="panel" style="background:#fff6d6;border:1px solid #f0d67a">⚠️ This browser isn't letting the admin page save photos (this happens in private/incognito windows). You can still add photos and logos, but <b>publish before you close or reload this page</b>, or they'll be lost.</div>` : ""}
      <form class="panel" data-form="addSponsor">
        <h2>➕ Add a sponsor</h2>
        <div class="form-row">
          <div class="f lg"><label>Sponsor name</label><input name="name" required placeholder="e.g. Seafood City Winnipeg"></div>
          <div class="f lg"><label>Website or Facebook page (optional)</label><input name="url" placeholder="www.example.ca"></div>
        </div>
        <div class="form-row" style="margin-top:12px">
          <div class="f lg"><label>Logo file (PNG with a clear background works best)</label><input name="logo" type="file" accept="image/*"></div>
          <div class="f lg"><label>…or a link to the logo</label><input name="logoUrl" placeholder="https://…/logo.png"></div>
          <label class="chk"><input type="checkbox" name="featured"> Featured</label>
          <button class="btn btn-red">Add sponsor</button>
        </div>
      </form>
      <div class="panel">
        <h2>Sponsors on the home page</h2>
        ${list.length ? `<div class="scroll-x"><table class="atable">
          <thead><tr><th>${selAll("sponsors", list.map(x => x.id))}</th><th>Order</th><th>Logo</th><th>Name</th><th>Website</th><th>Featured</th><th>Show</th><th></th></tr></thead>
          <tbody>${list.map((x, i) => `<tr class="${x.show === false ? "sp-hidden" : ""}">
            <td>${selBox("sponsors", x.id)}</td>
            <td style="white-space:nowrap"><button class="icon-btn ok" title="Move up" data-act="spMove" data-id="${esc(x.id)}" data-dir="-1"${i ? "" : " disabled"}>↑</button> <button class="icon-btn ok" title="Move down" data-act="spMove" data-id="${esc(x.id)}" data-dir="1"${i < list.length - 1 ? "" : " disabled"}>↓</button></td>
            <td><div class="sp-logo">${x.logo ? MB.img(x.logo, x.name) : "<i>no logo</i>"}</div>
              <label class="link-btn" style="color:var(--blue);font-size:13px">Change<input type="file" accept="image/*" data-relogo="${esc(x.id)}" hidden></label></td>
            <td>${bind("sponsors", x.id, "name", x.name, { cls: "w-md" })}</td>
            <td>${bind("sponsors", x.id, "url", x.url, { cls: "w-lg", t: "url", ph: "optional" })}</td>
            <td><input type="checkbox" data-chk="sponsors" data-id="${esc(x.id)}" data-f="featured"${x.featured ? " checked" : ""} style="width:auto"></td>
            <td><input type="checkbox" data-chk="sponsors" data-id="${esc(x.id)}" data-f="show"${x.show !== false ? " checked" : ""} style="width:auto"></td>
            <td>${delBtn("sponsors", x.id, "Delete sponsor")}</td></tr>`).join("")}</tbody></table></div>
          <p class="hint" style="margin:10px 0 0">Untick <b>Show</b> to hide a sponsor without deleting it. When no sponsors are shown, the band is hidden.</p>`
        : `<p><i>No sponsors yet. Add one above.</i></p>`}
      </div>`;
  };

  /* ---------- Images (photos and logos) ---------- */
  const mediaState = { pending: 0 };
  const TRASH_KEY = "metroball-media-trash";
  const getTrash = () => { try { return JSON.parse(localStorage.getItem(TRASH_KEY)) || []; } catch { return []; } };
  const setTrash = list => localStorage.setItem(TRASH_KEY, JSON.stringify([...new Set(list)]));
  const usedPaths = () => new Set([...D.gallery.map(p => p.src), ...D.sponsors.map(x => x.logo), ...D.news.flatMap(n => (n.photos || []).map(p => p.src))].filter(p => MB.isLocalPath(p)));
  const blobB64 = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.onerror = rej; fr.readAsDataURL(b); });
  async function pendingMedia() {
    const used = usedPaths(), out = [];
    for (const k of await MB.media.keys()) { const rc = await MB.media.rec(k); if (rc && !rc.uploaded && used.has(k)) out.push({ path: k, blob: rc.blob }); }
    return out;
  }
  // tidy the browser's image store and count what still needs publishing
  async function refreshMedia(checkLive) {
    try {
      const used = usedPaths(), keys = await MB.media.keys();
      for (const k of keys) {
        if (!used.has(k)) { await MB.media.del(k); continue; }
        if (checkLive && location.protocol.startsWith("http")) {
          try { const res = await fetch(k, { method: "HEAD", cache: "no-store" }); if (res.ok && /^image\//.test(res.headers.get("content-type") || "")) await MB.media.del(k); } catch {}
        }
      }
      if (!(await MB.media.keys()).length) MB.media.clearFlag();
      const n = (await pendingMedia()).length;
      if (n !== mediaState.pending) { mediaState.pending = n; if (tab === "publish") render(); renderStatus(); }
    } catch {}
  }
  // after a photo or logo is removed: forget it here, and delete it from the live site at the next publish
  async function forgetMedia(path) {
    if (!MB.isLocalPath(path) || usedPaths().has(path)) return;
    const rc = await MB.media.rec(path);
    if (rc) await MB.media.del(path);
    if ((!rc || rc.uploaded) && /^images\/(gallery|sponsors|news)\//.test(path)) setTrash([...getTrash(), path]);
    refreshMedia();
  }
  function loadImg(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("decode")); im.src = u; }); }
  // makes big images smaller; logos keep their clear background
  async function shrink(file, max, kind) {
    if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) return { blob: file, ext: "svg" };
    const im = await loadImg(file);
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"), alpha = kind === "logo" && file.type !== "image/jpeg";
    if (!alpha) { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); }
    x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, w, h);
    const blob = await new Promise(r => c.toBlob(r, alpha ? "image/png" : "image/jpeg", 0.84));
    if (!blob) throw new Error("encode");
    return { blob, ext: alpha ? "png" : "jpg", w, h };
  }
  const rand = () => Math.random().toString(36).slice(2, 6);
  const baseName = f => slug(String(f.name || "").replace(/\.[^.]+$/, ""));
  async function addPhotos(files) {
    files = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name));
    if (!files.length) return alert("Those don't look like photos. Choose JPG, PNG or WebP images.");
    const album = ($("#gal-album") || {}).value?.trim() || "", date = ($("#gal-date") || {}).value || today();
    ui.galNewAlbum = album; ui.galDate = date;
    const prog = $("#gal-progress"), bad = [];
    let ok = 0;
    for (let i = 0; i < files.length; i++) {
      if (prog) prog.textContent = `Adding photo ${i + 1} of ${files.length}…`;
      try {
        const { blob, ext, w, h } = await shrink(files[i], 1600, "photo");
        const path = `images/gallery/${date}-${baseName(files[i]) || "photo"}-${rand()}.${ext}`;
        await MB.media.put(path, blob);
        D.gallery.push({ id: uid("g"), src: path, caption: "", album, date, w, h, added: Date.now() + i });
        ok++;
      } catch { bad.push(files[i].name); }
    }
    if (ok) { if (album && ui.galAlbum && ui.galAlbum !== album) ui.galAlbum = ""; save(`${ok} ${ok === 1 ? "photo" : "photos"} added`); refreshMedia(); }
    render();
    if (bad.length) alert(`These couldn't be read, so they weren't added:\n\n• ${bad.join("\n• ")}\n\niPhone HEIC photos may need to be saved as JPG first (or set the camera to "Most Compatible").`);
  }
  // photos for a news post: made smaller, saved in this browser until publishing
  async function newsPhotoFiles(files, title) {
    files = [...(files || [])].filter(f => f && f.size && (/^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name)));
    const out = [], bad = [];
    for (const f of files) {
      try {
        const { blob, ext, w, h } = await shrink(f, 1600, "photo");
        const path = `images/news/${today()}-${slug(title || baseName(f)) || "news"}-${rand()}.${ext}`;
        await MB.media.put(path, blob);
        out.push({ src: path, w, h });
      } catch { bad.push(f.name); }
    }
    if (bad.length) alert(`These couldn't be read, so they weren't added:\n\n• ${bad.join("\n• ")}\n\niPhone HEIC photos may need to be saved as JPG first (or set the camera to "Most Compatible").`);
    return out;
  }
  async function newLogo(file, name) {
    const { blob, ext } = await shrink(file, 600, "logo");
    const path = `images/sponsors/${slug(name) || "sponsor"}-${rand()}.${ext}`;
    await MB.media.put(path, blob);
    return path;
  }

  /* ---------- News ---------- */
  const newsThumbs = n => `<div class="news-photo-row">
      ${(n.photos || []).map((p, i) => `<div class="news-thumb">${MB.img(p.src, "", 'loading="lazy"')}<button type="button" class="news-thumb-x" title="Remove this photo" data-act="newsPhotoDel" data-id="${esc(n.id)}" data-i="${i}">✕</button></div>`).join("")}
      <label class="btn btn-outline btn-sm news-add-photo">📷 ${(n.photos || []).length ? "Add more photos" : "Add photos"}<input type="file" accept="image/*" multiple data-newsphotos="${esc(n.id)}" hidden></label>
    </div>`;
  VIEWS.news = () => `
    <style>
      .news-photo-row { display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-top:10px; }
      .news-thumb { position:relative; width:120px; height:90px; border-radius:8px; overflow:hidden; background:#eef0f6; }
      .news-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
      .news-thumb-x { position:absolute; top:4px; right:4px; width:24px; height:24px; border:0; border-radius:50%; background:rgba(0,0,0,.65); color:#fff; cursor:pointer; font-size:12px; line-height:24px; padding:0; }
      .news-thumb-x:hover { background:var(--red, #d7141a); }
      .news-add-photo { cursor:pointer; }
    </style>
    <h1>News</h1>
    <p class="sub">The four newest posts appear on the home page. Add photos to a post and they show under its story.</p>
    ${MB.media && MB.media.memoryOnly ? `<div class="panel" style="background:#fff6d6;border:1px solid #f0d67a">⚠️ This browser isn't letting the admin page save photos (this happens in private/incognito windows). You can still add photos, but <b>publish before you close or reload this page</b>, or they'll be lost.</div>` : ""}
    <form class="panel" data-form="addNews">
      <h2>➕ Post news</h2>
      <div class="form-row">
        <div class="f"><label>Date</label><input name="date" type="date" value="${today()}" required></div>
        <div class="f lg"><label>Headline</label><input name="title" required></div>
      </div>
      <div class="form-row" style="margin-top:10px"><div class="f lg"><label>Story</label><textarea name="body" required></textarea></div></div>
      <div class="form-row" style="margin-top:10px"><div class="f lg"><label>Photos (optional, you can pick several)</label><input name="photos" type="file" accept="image/*" multiple></div></div>
      <p class="hint" style="margin:6px 0 0">Big photos are made smaller automatically so the website stays fast.</p>
      <div class="form-row" style="margin-top:10px"><button class="btn btn-red">Post</button></div>
    </form>
    ${D.news.length ? `<div class="form-row" style="margin:0 0 12px"><label class="chk">${selAll("news", D.news.map(n => n.id))} Select all posts</label></div>` : ""}
    ${[...D.news].sort((a, b) => (b.date || "").localeCompare(a.date || "")).map(n => `<div class="panel">
      <div class="form-row">
        <label class="chk" style="padding-bottom:10px">${selBox("news", n.id)}</label>
        <div class="f"><label>Date</label>${bind("news", n.id, "date", n.date, { type: "date" })}</div>
        <div class="f lg"><label>Headline</label>${bind("news", n.id, "title", n.title)}</div>
        ${delBtn("news", n.id)}
      </div>
      <div class="form-row" style="margin-top:10px"><div class="f lg">${bind("news", n.id, "body", n.body, { area: 1 })}</div></div>
      ${newsThumbs(n)}
    </div>`).join("")}`;

  /* the home page's "How It Works" points, as they are in index.html */
  const HOW_DEFAULT = ["14-week regular season, games every Sunday evening", "Certified referees and a scorekeeper at every game", "Full stats tracked and posted after every week", "Top 4 teams battle it out in the playoffs", "Team and free-agent registration available"].join("\n");

  /* pages that can be turned off: [file name without .html, label] */
  const SITE_PAGES = [["schedule", "Schedule"], ["standings", "Standings"], ["teams", "Teams"], ["stats", "Stats"], ["gallery", "Gallery"], ["register", "Register"]];

  /* ---------- League settings ---------- */
  VIEWS.league = () => {
    const f = (k, label, o = {}) => `<div class="f ${o.size || ""}"><label>${label}</label>${bind("league", "", k, D.league[k], o)}</div>`;
    return `
      <h1>League Settings</h1>
      <p class="sub">Contact info and links used across the website.</p>
      <div class="panel">
        <div class="form-row">${f("name", "League name", { size: "lg" })}${f("tagline", "Tagline", { size: "lg" })}</div>
        <div class="form-row" style="margin-top:12px">${f("email", "Email", { type: "email" })}${f("phone", "Phone")}</div>
        <div class="form-row" style="margin-top:12px">${f("venue", "Venue", { size: "lg" })}${f("address", "Address", { size: "lg" })}</div>
        <div class="form-row" style="margin-top:12px">${f("instagram", "Instagram link", { size: "lg" })}${f("facebook", "Facebook link", { size: "lg" })}</div>
        <div class="form-row" style="margin-top:12px">${f("formEndpoint", "Registration form endpoint (optional, e.g. Formspree URL)", { size: "lg", ph: "Leave blank to send sign-ups by email" })}</div>
      </div>
      <div class="panel">
        <h2>Home page: How It Works</h2>
        <div class="form-row">
          <div class="f lg"><label>Heading</label>${bind("league", "", "howTitle", D.league.howTitle || "", { ph: "How It Works" })}</div>
        </div>
        <div class="form-row" style="margin-top:12px">
          <div class="f lg"><label>Points (one per line)</label>${bind("league", "", "howItWorks", typeof D.league.howItWorks === "string" ? D.league.howItWorks : HOW_DEFAULT, { area: 1 })}</div>
        </div>
        <p class="hint" style="margin:8px 0 0">Each line becomes one ✓ point in the "How It Works" box on the home page. Delete a line to remove it, or add a new line to add a point. Changes go live when you <a href="#publish">publish</a>.</p>
      </div>
      <div class="panel">
        <h2>Website pages</h2>
        <p class="hint">Untick a page to turn it off. It disappears from the website's menu (and from any other links to it), and visitors who go to it are sent to the home page. Tick it again to bring it back. The home page is always on. Changes go live when you <a href="#publish">publish</a>.</p>
        <div class="form-row">${SITE_PAGES.map(([k, l]) => `<label class="chk"><input type="checkbox" data-pagetoggle="${k}"${(D.league.hiddenPages || []).includes(k) ? "" : " checked"}> ${l}</label>`).join("")}</div>
      </div>
      <div class="panel">
        <h2>Admin password</h2>
        ${keyOn ? `<p>Your admin password is set under <a href="#publish">Dashboard → Remember publishing on every computer</a>. Change it there. It isn't written in any file, so if it's forgotten, delete <code>js/publish-key.js</code> from GitHub and log in with the starter password in <code>js/admin.js</code>.</p>`
          : `<p>To set a password that also remembers publishing on every computer, use <a href="#publish">Dashboard → Remember publishing on every computer</a>. Until then, the starter password is <code>ADMIN_PASSWORD</code> on the first lines of <code>js/admin.js</code>.</p>`}
      </div>`;
  };

  /* ---------- Registrations (sign-ups stored in a Google Sheet) ---------- */
  const REG_KEY = "metroball-registrations";
  const regConn = () => { try { return JSON.parse(localStorage.getItem(REG_KEY)) || null; } catch { return null; } };
  const REG_STATUSES = ["New", "Contacted", "Approved", "Waitlist", "Declined", "Added to league"];
  const REG = { data: null, sheetUrl: "", loading: false, err: "", tried: false, at: null, open: new Set() };
  ui.regForm = "team"; ui.regQ = ""; ui.regStatus = "";
  const F = () => window.MBForms;
  async function regCall(body, conn = regConn()) {
    let j;
    try {
      const res = await fetch(conn.url, { method: "POST", body: JSON.stringify({ ...body, key: conn.key }) }); // plain-text body: no CORS preflight
      j = await res.json();
    } catch { throw new Error("Couldn't reach your Google Sheet. Check the web app URL (it ends in /exec) and that the web app is deployed with access set to \"Anyone\"."); }
    if (!j.ok) throw new Error(j.error === "auth" ? "The admin key was rejected. It must match ADMIN_KEY in the Apps Script exactly." : j.error === "setup" ? j.message : j.error || "Something went wrong.");
    return j;
  }
  async function regLoad() {
    REG.loading = true; REG.err = ""; REG.tried = true; if (tab === "registrations") render();
    try { const j = await regCall({ action: "list" }); REG.data = j.forms; REG.sheetUrl = j.sheetUrl || ""; REG.at = new Date(); }
    catch (e) { REG.err = e.message; }
    REG.loading = false; if (tab === "registrations") render();
  }
  const regRows = k => ((REG.data || {})[k] || { rows: [] }).rows;
  const regHeaders = k => ((REG.data || {})[k] || { headers: [] }).headers.filter(h => h !== "Roster (JSON)");
  const regRoster = r => { try { return JSON.parse(r["Roster (JSON)"] || "[]"); } catch { return []; } };
  const fmtWhen = s => { const d = new Date(s); return isNaN(d) ? esc(s) : d.toLocaleString("en-CA", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }); };
  const regFiltered = k => {
    const q = ui.regQ.trim().toLowerCase();
    return regRows(k).filter(r => (!ui.regStatus || (r.Status || "New") === ui.regStatus) &&
      (!q || Object.entries(r).some(([h, v]) => h !== "Roster (JSON)" && String(v).toLowerCase().includes(q)) || (q && regRoster(r).some(p => String(p.name).toLowerCase().includes(q)))))
      .sort((a, b) => String(b.Submitted).localeCompare(String(a.Submitted)));
  };

  VIEWS.registrations = () => {
    const conn = regConn(), FM = F().FORMS, k = ui.regForm, s = F().settings();
    if (conn && !REG.data && !REG.loading && !REG.tried) setTimeout(regLoad);
    const settingsPanel = `
      <details class="panel"${conn ? "" : " open"}>
        <summary>⚙️ Form settings</summary>
        <div class="form-row">
          <div class="f lg"><label>Season shown on the forms</label>${bind("league", "", "regSeason", D.league.regSeason || "", { ph: "Metroball Season 6" })}</div>
          <div class="f sm"><label>Min players</label>${bind("league", "", "regRosterMin", D.league.regRosterMin || 5, { type: "number", t: "int" })}</div>
          <div class="f sm"><label>Max players</label>${bind("league", "", "regRosterMax", D.league.regRosterMax || 15, { type: "number", t: "int" })}</div>
        </div>
        <div class="form-row" style="margin-top:12px"><div class="f lg"><label>Divisions to choose from (comma separated)</label>${bind("league", "", "regDivisions", D.league.regDivisions || "", { ph: F().DEFAULT_DIVISIONS.join(", ") })}</div></div>
        <p class="hint" style="margin:8px 0 0">Changes show on the Register page after you publish. Leave a box empty to use the default.</p>
      </details>`;
    const connectPanel = `
      <details class="panel"${conn ? "" : " open"}>
        <summary>🔗 ${conn ? "Google Sheet connection" : "Connect your Google Sheet"}</summary>
        <p class="hint">Sign-ups are saved in a free Google Sheet that you own. Follow <b>README → Registration forms</b> to set it up once (about 10 minutes), then paste the web app URL and your admin key here.</p>
        <form data-form="regConnect">
          <div class="form-row">
            <div class="f lg"><label>Web app URL</label><input name="url" required placeholder="https://script.google.com/macros/s/…/exec" value="${esc((conn || {}).url || D.league.regEndpoint || "")}"></div>
            <div class="f"><label>Admin key</label><input name="key" type="password" required autocomplete="off" placeholder="ADMIN_KEY from the script"></div>
            <button class="btn btn-blue">${conn ? "Reconnect" : "Connect &amp; test"}</button>
            ${conn ? `<button type="button" class="btn btn-outline" data-act="regDisconnect">Disconnect</button>` : ""}
          </div>
          <p class="hint" style="margin:10px 0 0">🔒 The admin key is stored only in this browser. The web app URL is saved in your league data so the website's forms know where to send sign-ups.</p>
        </form>
      </details>`;
    const warn = conn && D.league.regEndpoint !== conn.url ? `<div class="panel" style="background:#fff6d6;border:1px solid #f0d67a">⚠️ The website's forms aren't sending to this sheet yet. <a href="#publish">Publish</a> your changes so new sign-ups arrive here.</div>` : "";
    if (!conn) return `<h1>Registrations</h1><p class="sub">Team registrations, team interest and player interest from the website's <a href="register.html" target="_blank">Register page</a>.</p>${regOpenPanel()}${feesPanel()}${connectPanel}${settingsPanel}`;

    const rows = regFiltered(k), all = regRows(k), cols = (FM[k].adminCols || []).filter(c => regHeaders(k).includes(c));
    const useCols = cols.length ? cols : regHeaders(k).filter(h => !["ID", "Submitted", "Status", "Season"].includes(h)).slice(0, 4);
    const counts = st => all.filter(r => (r.Status || "New") === st).length;
    const detail = r => {
      const hs = regHeaders(k).filter(h => h !== "ID");
      const roster = k === "team" ? regRoster(r) : [];
      return `<tr><td colspan="${useCols.length + 4}" style="background:#f7f8fc;padding:14px 16px">
        <div class="reg-detail">${hs.map(h => `<div><span>${esc(h)}</span><b>${h === "Submitted" ? fmtWhen(r[h]) : esc(r[h] === "" ? "—" : r[h])}</b></div>`).join("")}<div><span>Reference</span><b>${esc(r.ID)}</b></div></div>
        ${roster.length ? `<h3 style="margin:16px 0 8px">Roster · ${roster.length} players</h3><table class="atable" style="background:#fff"><thead><tr><th>#</th><th>Jersey</th><th>Player</th><th>Classification</th><th>Province/region of origin</th><th>Year of birth</th><th>Place of birth</th></tr></thead><tbody>
          ${roster.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.num)}</td><td><b>${esc(p.name)}</b></td><td>${esc(p.cls)}</td><td>${esc(p.origin)}</td><td>${esc(p.yob)}</td><td>${esc(p.pob || "")}</td></tr>`).join("")}</tbody></table>` : ""}
      </td></tr>`;
    };
    const addLabel = k === "player" ? "Add as free agent" : "Add to league";
    const table = rows.length ? `<div class="scroll-x"><table class="atable">
        <thead><tr><th>Submitted</th>${useCols.map(c => `<th>${esc(c)}</th>`).join("")}<th>Status</th><th></th><th></th></tr></thead>
        <tbody>${rows.map(r => { const open = REG.open.has(r.ID); return `<tr>
          <td style="white-space:nowrap">${fmtWhen(r.Submitted)}</td>
          ${useCols.map((c, i) => `<td>${i === 0 ? `<b>${esc(r[c])}</b>` : esc(r[c])}</td>`).join("")}
          <td><select data-regstatus="${esc(r.ID)}" class="reg-status s-${esc(String(r.Status || "New").replace(/\W+/g, "-").toLowerCase())}">${REG_STATUSES.map(x => opt(x, x, r.Status || "New")).join("")}</select></td>
          <td><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-outline btn-sm" data-act="regView" data-id="${esc(r.ID)}">${open ? "Hide" : "View"}</button>
            <button class="btn btn-blue btn-sm" data-act="regAdd" data-id="${esc(r.ID)}" title="Creates it in Teams &amp; Rosters">${addLabel}</button></div></td>
          <td><button class="icon-btn" title="Delete" data-act="regDel" data-id="${esc(r.ID)}">🗑</button></td></tr>${open ? detail(r) : ""}`; }).join("")}</tbody></table></div>`
      : `<p><i>${all.length ? "No sign-ups match these filters." : "No sign-ups yet for this form."}</i></p>`;
    return `
      <h1>Registrations</h1>
      <p class="sub">Sign-ups from the website's <a href="register.html" target="_blank">Register page</a>. They're stored in your Google Sheet${REG.sheetUrl ? ` (<a href="${esc(REG.sheetUrl)}" target="_blank" rel="noopener">open it ↗</a>)` : ""}.</p>
      ${warn}
      ${regOpenPanel()}
      <div class="panel">
        <div class="seg" style="margin-bottom:16px;flex-wrap:wrap">${F().ORDER.map(x => `<button class="${x === k ? "on" : ""}" data-act="regTab" data-form="${x}">${esc(FM[x].title)} <span class="chip${x === k ? "" : " gold"}">${regRows(x).length}</span></button>`).join("")}</div>
        <div class="toolbar">
          <label>Search<input data-ui="regQ" value="${esc(ui.regQ)}" placeholder="Name, team, email…"></label>
          <label>Status<select data-ui="regStatus">${opt("", "All statuses", ui.regStatus)}${REG_STATUSES.map(x => opt(x, `${x} (${counts(x)})`, ui.regStatus)).join("")}</select></label>
          <button class="btn btn-outline" data-act="regRefresh"${REG.loading ? " disabled" : ""}>${REG.loading ? "Loading…" : "↻ Refresh"}</button>
          <button class="btn btn-red" data-act="regCsv"${rows.length ? "" : " disabled"}>⬇ Export ${rows.length === all.length ? "all" : rows.length} to CSV</button>
          ${k === "team" ? `<button class="btn btn-outline" data-act="regRosterCsv"${rows.length ? "" : " disabled"}>⬇ Rosters CSV</button>` : ""}
          <button class="btn btn-outline" data-act="regXls"${REG.data ? "" : " disabled"}>⬇ Everything (Excel)</button>
        </div>
        ${REG.err ? `<p style="color:var(--red);font-weight:600">❌ ${esc(REG.err)}</p>` : ""}
        ${REG.data ? table : REG.loading ? "<p><i>Loading sign-ups…</i></p>" : ""}
        ${REG.at ? `<p class="hint" style="margin:12px 0 0">Loaded ${REG.at.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" })}. New sign-ups appear when you press Refresh.</p>` : ""}
      </div>
      ${feesPanel()}${settingsPanel}${connectPanel}`;
  };

  /* open / close registration */
  function regOpenPanel() {
    const st = F().regStatus(D.league), d = F().fmtDay, on = st.status === "open";
    const why = st.status === "closed" ? "You closed it." : st.status === "notyet" ? `It opens automatically on ${d(st.opens)}.` : st.status === "ended" ? `It closed automatically on ${d(st.closes)}.` : st.closes ? `It closes automatically after ${d(st.closes)}.` : "It stays open until you close it.";
    return `<div class="panel reg-gate ${on ? "is-open" : "is-closed"}">
      <div class="reg-gate-head">
        <div><h2 style="margin:0">${on ? "🟢 Registration is OPEN" : "🔴 Registration is CLOSED"}</h2><p class="hint" style="margin:4px 0 0">${esc(why)}${on ? "" : " Visitors see the message below instead of the forms."}</p></div>
        ${D.league.regClosed === true
          ? `<button class="btn btn-blue" data-act="regReopen">🔓 Reopen registration</button>`
          : `<button class="btn btn-red" data-act="regCloseAll">🔒 Close all registrations</button>`}
      </div>
      <div class="form-row" style="margin-top:16px">
        <div class="f"><label>Opens on (optional)</label>${bind("league", "", "regOpens", D.league.regOpens || "", { type: "date", rr: 1 })}</div>
        <div class="f"><label>Closes after (optional)</label>${bind("league", "", "regCloses", D.league.regCloses || "", { type: "date", rr: 1 })}</div>
        <div class="f lg"><label>Message while closed (optional)</label>${bind("league", "", "regClosedMsg", D.league.regClosedMsg || "", { ph: "e.g. Season 6 is full. Spring registration opens March 1.", rr: 1 })}</div>
      </div>
      ${st.opens && st.closes && st.closes < st.opens ? `<p style="color:var(--red);font-weight:600;margin:10px 0 0">⚠️ The close date is before the open date, so registration will never open.</p>` : ""}
      <div class="form-row" style="margin-top:14px">
        <span class="hint" style="margin:0 6px 10px 0;font-weight:700">While open, show:</span>
        ${[["regOpenTeam", "Team Registration"], ["regOpenInterest", "Team League Interest"], ["regOpenPlayer", "Player Interest"]].map(([f, l]) => `<label class="chk"><input type="checkbox" data-regopen="${f}"${D.league[f] !== false ? " checked" : ""}> ${l}</label>`).join("")}
      </div>
      <p class="hint" style="margin:6px 0 0">Changes reach the website when you <a href="#publish">publish</a>. Dates switch the forms on and off by themselves, with no need to publish on the day.</p>
    </div>`;
  }

  /* registration fees, each with its own dates */
  function feesPanel() {
    const FM = F(), fees = D.fees || (D.fees = []);
    const forOpts = v => [["team", "Teams"], ["player", "Players"], ["all", "Everyone"]].map(([k, l]) => opt(k, l, v)).join("");
    const chip = f => { const s = FM.feeState(f); return s === "active" ? `<span class="chip" style="background:#e2f6ec;color:#0b6b48">Showing now</span>`
      : s === "upcoming" ? `<span class="chip gold">Starts ${esc(FM.fmtDay(f.start))}</span>` : s === "ended" ? `<span class="chip" style="background:#f1f2f7;color:var(--muted)">Ended</span>`
      : `<span class="chip red">End is before start</span>`; };
    const rows = [...fees].sort((a, b) => (a.for || "").localeCompare(b.for || "") || (a.start || "").localeCompare(b.start || "")).map(f => `<tr class="${FM.feeState(f) === "bad" ? "warn" : ""}">
      <td>${bind("fees", f.id, "label", f.label, { cls: "w-md", ph: "e.g. Full team — early bird" })}</td>
      <td>${bind("fees", f.id, "for", f.for, { options: forOpts(f.for), cls: "w-sm", rr: 1 })}</td>
      <td><input type="number" min="0" step="0.01" inputmode="decimal" class="w-sm" data-c="fees" data-id="${esc(f.id)}" data-f="amount" data-t="money" data-rr value="${esc(f.amount)}"></td>
      <td>${bind("fees", f.id, "start", f.start, { type: "date", rr: 1 })}</td>
      <td>${bind("fees", f.id, "end", f.end, { type: "date", rr: 1 })}</td>
      <td>${bind("fees", f.id, "note", f.note, { cls: "w-sm", ph: "optional" })}</td>
      <td>${chip(f)}</td>
      <td>${delBtn("fees", f.id, "Delete fee")}</td></tr>`).join("");
    const now = t => FM.currentFees(t, fees).map(f => `<b>${esc(FM.money(f.amount))}</b> ${esc(f.label)}`).join(", ") || "<i>none</i>";
    return `<div class="panel">
      <h2>💲 Registration fees</h2>
      <p class="hint">These prices show on the Register page and on each form. A fee only shows between its <b>start</b> and <b>end</b> dates (both days included), so you can set an early-bird price and the regular price that follows it ahead of time. Leave a date empty for no limit.</p>
      <div class="scroll-x"><table class="atable">
        <thead><tr><th>Fee name</th><th>For</th><th>Amount ($)</th><th>Starts</th><th>Ends</th><th>Note</th><th>Today (${esc(FM.fmtDay(FM.today()))})</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="8"><i>No fees yet. The Register page will say "Fees will be posted soon."</i></td></tr>`}</tbody>
      </table></div>
      <div class="form-row" style="margin-top:12px;align-items:center">
        <button class="btn btn-blue btn-sm" data-act="feeAdd">＋ Add a fee</button>
        <span class="hint" style="margin:0">Visitors see right now: teams ${now("team")} · players ${now("player")}</span>
      </div>
    </div>`;
  }

  /* exports */
  const cell = v => { let s = String(v ?? ""); if (/^[=+@\t\r]/.test(s) || /^-[^\d]/.test(s)) s = "'" + s; return s; };
  const csv = (headers, rows) => "﻿" + [headers, ...rows].map(r => r.map(v => { const s = cell(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\r\n");
  const stamp = () => new Date().toISOString().slice(0, 10);
  const fileSlug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const tableOf = (k, rows) => { const hs = regHeaders(k); return [hs, rows.map(r => hs.map(h => h === "Submitted" ? fmtWhen(r[h]) : r[h]))]; };
  const rosterTable = rows => [["Registration ID", "Team", "Division", "Jersey #", "Player", "Classification", "Province/region of origin", "Year of birth", "Place of birth"],
    rows.flatMap(r => regRoster(r).map(p => [r.ID, r["Team name"], r.Division, p.num, p.name, p.cls, p.origin, p.yob, p.pob || ""]))];
  function regXls() {
    const xml = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
    const sheet = (name, [hs, rows]) => `<Worksheet ss:Name="${xml(name.slice(0, 31))}"><Table>${[hs, ...rows].map((r, i) => `<Row>${r.map(v => { const n = i > 0 && v !== "" && v !== null && /^-?\d+(\.\d+)?$/.test(String(v)) && String(v).length < 12; return `<Cell${i === 0 ? ' ss:StyleID="h"' : ""}><Data ss:Type="${n ? "Number" : "String"}">${xml(v)}</Data></Cell>`; }).join("")}</Row>`).join("")}</Table></Worksheet>`;
    const FM = F().FORMS;
    const body = F().ORDER.map(k => sheet(FM[k].title, tableOf(k, regRows(k)))).join("") + sheet("Team Rosters", rosterTable(regRows("team")));
    dl(`metroball-registrations-${stamp()}.xls`, `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/></Style></Styles>${body}</Workbook>`, "application/vnd.ms-excel");
    toast("Excel file downloaded");
  }

  /* add a sign-up to the league data */
  function regAdd(id) {
    const k = ui.regForm, r = regRows(k).find(x => String(x.ID) === String(id)); if (!r) return;
    if (k === "player") {
      const name = String(r["Player name"] || "").trim(); if (!name) return alert("This sign-up has no player name.");
      if (D.players.some(p => p.name.toLowerCase() === name.toLowerCase()) && !confirm(`A player named ${name} already exists. Add another one?`)) return;
      D.players.push({ id: uid("p"), team: "", num: 0, name, pos: "G", stats: {} });
      openTeams.add("__fa"); save(`${name} added as a free agent`);
    } else {
      const name = String(r["Team name"] || "").trim(); if (!name) return alert("This sign-up has no team name.");
      const roster = k === "team" ? regRoster(r) : [];
      if (D.teams.some(t => t.name.toLowerCase() === name.toLowerCase()) && !confirm(`A team named ${name} already exists. Add another one?`)) return;
      const div = D.divisions.find(d => d.name.trim().toLowerCase() === String(r.Division || "").trim().toLowerCase());
      if (!okToFill(div ? div.id : "", 1, true)) return;
      if (!confirm(`Add ${name} to Teams & Rosters${roster.length ? ` with ${roster.length} players` : ""}?`)) return;
      const words = name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean);
      const short = (words.length > 1 ? words.map(w => w[0]).join("") : (words[0] || "NEW")).slice(0, 3).toUpperCase();
      const colors = ["#1b2ad6", "#d7141a", "#0f8a5f", "#5b2bb5", "#e0631d", "#118ab2", "#f2b705", "#4a4f5c"];
      const tid = slug(short) + "-" + Date.now().toString(36).slice(-3);
      D.teams.push({ id: tid, name, short, color: colors[D.teams.length % colors.length], division: div ? div.id : "" });
      roster.forEach(p => D.players.push({ id: uid("p"), team: tid, num: parseInt(p.num, 10) || 0, name: String(p.name || "").trim() || "Unnamed", pos: "G", stats: {} }));
      openTeams.add(tid); save(`${name} added${roster.length ? ` with ${roster.length} players` : ""}`);
    }
    regSetStatus(k, id, "Added to league");
  }
  async function regSetStatus(k, id, status) {
    const r = regRows(k).find(x => String(x.ID) === String(id)); if (!r) return;
    const old = r.Status; r.Status = status; render();
    try { await regCall({ action: "status", form: k, id, status }); toast("Status updated"); }
    catch (e) { r.Status = old; render(); alert(e.message); }
  }
  async function regDelete(id) {
    const k = ui.regForm, r = regRows(k).find(x => String(x.ID) === String(id)); if (!r) return;
    const label = r[(F().FORMS[k].adminCols || [])[0]] || id;
    if (!confirm(`Delete this sign-up from your Google Sheet?\n\n• ${label}\n\nThis can't be undone. Export first if you want a copy.`)) return;
    try { await regCall({ action: "delete", form: k, id }); REG.data[k].rows = REG.data[k].rows.filter(x => x !== r); toast("Sign-up deleted"); render(); }
    catch (e) { alert(e.message); }
  }

  /* =========================================================
     EVENTS
     ========================================================= */
  // Inline edits save immediately
  content.addEventListener("change", e => {
    const el = e.target;
    if (el.dataset.ui) {
      if (el.dataset.ui === "ws") { ws = el.value; sessionStorage.setItem("mb-ws", ws); } else ui[el.dataset.ui] = el.value;
      return render();
    }
    if (el.dataset.regopen) { D.league[el.dataset.regopen] = el.checked; return save(); }
    if (el.dataset.pagetoggle) {
      const k = el.dataset.pagetoggle, h = new Set(D.league.hiddenPages || []);
      el.checked ? h.delete(k) : h.add(k);
      D.league.hiddenPages = [...h];
      return save(el.checked ? "Page turned on" : "Page turned off");
    }
    if (el.dataset.chk) { const o = find(el.dataset.chk, el.dataset.id); if (!o) return; o[el.dataset.f] = el.checked; save(); return render(); }
    if (el.dataset.regstatus) return regSetStatus(ui.regForm, el.dataset.regstatus, el.value);
    if (!el.dataset.c) return;
    const { c, id, f, t } = el.dataset;
    let v = el.value;
    if (t === "int") v = v === "" ? 0 : Math.max(0, parseInt(v, 10) || 0);
    if (t === "optint") v = v.trim() === "" ? null : Math.max(0, parseInt(v, 10) || 0); // empty = use the default
    if (t === "score") v = v === "" ? null : (isNaN(parseInt(v, 10)) ? null : parseInt(v, 10));
    if (t === "upper") v = v.toUpperCase().slice(0, 4);
    if (t === "url") { v = MB.safeUrl(v); el.value = v; }
    if (t === "money") v = v === "" ? 0 : Math.max(0, Math.round(parseFloat(v) * 100) / 100 || 0);
    if (c === "league") D.league[f] = v;
    else if (c === "stats") {
      const p = find("players", id); if (!p) return;
      p.stats = p.stats || {}; p.stats[ws] = { ...MB.emptyStats(), ...(p.stats[ws] || {}) }; p.stats[ws][f] = v;
    } else {
      const o = find(c, id); if (!o) return;
      if (c === "teams" && f === "division" && v && v !== o.division && !okToFill(v, 1)) { el.value = o.division || ""; return; }
      o[f] = v;
      if (c === "games" && (f === "homeScore" || f === "awayScore") && v !== null && o.homeScore !== null && o.awayScore !== null && +o.homeScore === +o.awayScore) toast("Heads up: basketball games can't end in a tie");
    }
    save();
    if (el.hasAttribute("data-rr")) render();
  });
  content.addEventListener("input", e => {
    const k = e.target.dataset.ui;
    if (k === "pSearch" || k === "regQ") { ui[k] = e.target.value; const pos = e.target.selectionStart; render(); const s = $(`[data-ui="${k}"]`); s.focus(); s.setSelectionRange(pos, pos); }
  });

  // Buttons
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const act = b.dataset.act;
    if (act === "logout") { sessionStorage.removeItem("mb-admin"); sessionStorage.removeItem(GH_SESSION); location.reload(); }
    if (act === "ghForget") return ghForget(b);
    if (act === "download") return download();
    if (act === "ghPublish") return ghPublish(b);
    if (act === "ghDisconnect") { if (confirm(keyOn ? "Disconnect GitHub in this browser until you log in again?\n\nOther computers aren't affected. To stop remembering publishing everywhere, use \"Turn this off\" instead." : "Disconnect GitHub? You can reconnect any time.")) { localStorage.removeItem(GH_KEY); sessionStorage.removeItem(GH_SESSION); render(); } return; }
    if (act === "backup") return backup();
    if (act === "discard") { if (confirm("Throw away all changes you haven't published, and go back to the live data?")) { MB.clearLocal(); localStorage.removeItem(TRASH_KEY); location.reload(); } return; }
    if (act === "setCurrent") { D.league.currentSeason = b.dataset.id; save("Current season updated"); return render(); }
    if (act === "clearScore") { const g = find("games", b.dataset.id); g.homeScore = null; g.awayScore = null; save("Score cleared"); return render(); }
    if (act === "del") return del(b.dataset.c, b.dataset.id);
    if (act === "bulk") return bulk(b.dataset.c, b.dataset.do);
    if (act === "bulkClear") { sel[b.dataset.c].clear(); $$(`input.sel[data-sel="${b.dataset.c}"]`).forEach(x => x.checked = false); return renderBulk(); }
    if (act === "expandAll" || act === "collapseAll") { const o = act === "expandAll"; $$("details[data-open-key]").forEach(d => { d.open = o; o ? openTeams.add(d.dataset.openKey) : openTeams.delete(d.dataset.openKey); }); return; }
    if (act === "toggleLog") { openLogs.has(b.dataset.id) ? openLogs.delete(b.dataset.id) : openLogs.add(b.dataset.id); return render(); }
    if (act === "box") return openBoxEditor(b.dataset.id);
    if (act === "boxPick") { const v = $("#pick-game").value; return v ? openBoxEditor(v) : alert("Choose a game first."); }
    if (act === "boxClose") return closeBoxEditor();
    if (act === "boxSave") return saveBoxEditor(b.dataset.score === "1");
    if (act === "spMove") { const i = D.sponsors.findIndex(x => String(x.id) === b.dataset.id), j = i + +b.dataset.dir; if (i < 0 || j < 0 || j >= D.sponsors.length) return; [D.sponsors[i], D.sponsors[j]] = [D.sponsors[j], D.sponsors[i]]; save("Order updated"); return render(); }
    if (act === "newsPhotoDel") {
      const n = find("news", b.dataset.id), i = +b.dataset.i; if (!n || !n.photos || !n.photos[i]) return;
      if (!confirm("Remove this photo from the post?")) return;
      const [gone] = n.photos.splice(i, 1);
      save("Photo removed"); forgetMedia(gone.src); return render();
    }
    if (act === "feeAdd") { D.fees = D.fees || []; D.fees.push({ id: uid("f"), label: "New fee", for: "team", amount: 0, start: "", end: "", note: "" }); save("Fee added"); return render(); }
    if (act === "regCloseAll") { if (!confirm("Close ALL registration forms?\n\nAfter you publish, visitors will see your closed message instead of the forms. You can reopen any time.")) return; D.league.regClosed = true; save("All registrations closed"); return render(); }
    if (act === "regReopen") { D.league.regClosed = false; save("Registration reopened"); return render(); }
    if (act === "regTab") { ui.regForm = b.dataset.form; return render(); }
    if (act === "regRefresh") return regLoad();
    if (act === "regView") { REG.open.has(b.dataset.id) ? REG.open.delete(b.dataset.id) : REG.open.add(b.dataset.id); return render(); }
    if (act === "regAdd") return regAdd(b.dataset.id);
    if (act === "regDel") return regDelete(b.dataset.id);
    if (act === "regCsv") { const k = ui.regForm, [hs, rows] = tableOf(k, regFiltered(k)); dl(`metroball-${fileSlug(F().FORMS[k].title)}-${stamp()}.csv`, csv(hs, rows), "text/csv"); return toast("CSV downloaded"); }
    if (act === "regRosterCsv") { const [hs, rows] = rosterTable(regFiltered("team")); dl(`metroball-team-rosters-${stamp()}.csv`, csv(hs, rows), "text/csv"); return toast("Rosters CSV downloaded"); }
    if (act === "regXls") return regXls();
    if (act === "regDisconnect") { if (confirm("Disconnect the Google Sheet from this browser? Sign-ups stay in the sheet, and the website keeps sending to it.")) { localStorage.removeItem(REG_KEY); REG.data = null; REG.tried = false; render(); } return; }
  });

  /* Delete one or many items, with one confirmation */
  const NOUN = { gallery: ["photo", "photos"], sponsors: ["sponsor", "sponsors"], fees: ["fee", "fees"], games: ["game", "games"], players: ["player", "players"], teams: ["team", "teams"], news: ["news post", "news posts"], seasons: ["season", "seasons"], divisions: ["division", "divisions"] };
  const itemName = (c, o) => c === "games" ? `${o.date || "no date"}: ${teamName(o.away)} @ ${teamName(o.home)}` : c === "news" ? o.title : c === "fees" ? `${o.label} (${F().money(o.amount)})` : c === "gallery" ? (o.caption || String(o.src).split("/").pop()) : o.name;
  function removeItems(c, ids) {
    ids = ids.map(String);
    const items = D[c].filter(x => ids.includes(String(x.id))); if (!items.length) return false;
    const n = items.length, noun = NOUN[c][n === 1 ? 0 : 1];
    const names = items.slice(0, 6).map(o => "• " + itemName(c, o)).join("\n") + (n > 6 ? `\n…and ${n - 6} more` : "");
    let extra = "";
    if (c === "seasons") {
      if (n >= D.seasons.length) { alert("You need to keep at least one season."); return false; }
      const g = D.games.filter(x => ids.includes(x.season)).length;
      extra = `\n\nThis also deletes ${g} games and all player stats in ${n === 1 ? "that season" : "those seasons"}. This can't be undone.`;
    }
    if (c === "teams") extra = "\n\nTheir players become free agents. Their games stay on the schedule as \"TBD\" until you change or delete them.";
    if (c === "divisions") extra = "\n\nTheir teams will have no division.";
    if (c === "players") extra = "\n\nTheir game-by-game stats will be removed too.";
    if (c === "games") extra = "\n\nTheir scores and player stats are deleted too.";
    if (!confirm(`Delete ${n} ${noun}?\n\n${names}${extra}`)) return false;
    if (c === "seasons") {
      D.games = D.games.filter(g => !ids.includes(g.season));
      D.players.forEach(p => { if (p.stats) ids.forEach(id => delete p.stats[id]); });
      D.seasons = D.seasons.filter(s => !ids.includes(s.id));
      if (ids.includes(D.league.currentSeason)) D.league.currentSeason = D.seasons[D.seasons.length - 1].id;
      if (ids.includes(ws)) { ws = D.league.currentSeason; sessionStorage.setItem("mb-ws", ws); }
    } else {
      if (c === "teams") D.players.forEach(p => { if (ids.includes(p.team)) p.team = ""; });
      if (c === "divisions") D.teams.forEach(t => { if (ids.includes(t.division)) t.division = ""; });
      if (c === "players") D.games.forEach(g => { if (g.lines) g.lines = g.lines.filter(l => !ids.includes(l.p)); });
      D[c] = D[c].filter(x => !ids.includes(String(x.id)));
      if (c === "gallery" || c === "sponsors") items.forEach(o => forgetMedia(c === "gallery" ? o.src : o.logo));
      if (c === "news") items.forEach(o => (o.photos || []).forEach(p => forgetMedia(p.src)));
    }
    ids.forEach(id => sel[c].delete(id));
    save(`Deleted ${n} ${noun}`); render();
    return true;
  }
  const del = (c, id) => removeItems(c, [id]);

  /* ---------- Bulk action bar ---------- */
  function renderBulk() {
    let bar = $("#bulk");
    if (!bar) { bar = document.createElement("div"); bar.id = "bulk"; bar.className = "bulk-bar"; document.body.appendChild(bar); }
    const groups = [];
    Object.keys(sel).forEach(c => {
      sel[c].forEach(id => { if (!find(c, id)) sel[c].delete(id); });
      const n = sel[c].size; if (!n) return;
      let acts = `<button class="bb danger" data-act="bulk" data-c="${c}" data-do="delete">🗑 Delete</button>`;
      if (c === "games") acts += `<button class="bb" data-act="bulk" data-c="games" data-do="clearScores">Clear scores</button><button class="bb" data-act="bulk" data-c="games" data-do="clearStats">Clear player stats</button>
        <span class="bb-pair"><input id="bulk-week" type="number" min="1" placeholder="Wk"><button class="bb" data-act="bulk" data-c="games" data-do="week">Set week</button></span>
        <span class="bb-pair"><input id="bulk-date" type="date"><button class="bb" data-act="bulk" data-c="games" data-do="date">Set date</button></span>
        <span class="bb-pair"><input id="bulk-loc" list="loc-list-bulk" placeholder="Location" style="width:170px"><button class="bb" data-act="bulk" data-c="games" data-do="location">Set location</button></span>`;
      if (c === "gallery") acts += `<span class="bb-pair"><input id="bulk-album" list="album-list-bulk" placeholder="Album" style="width:170px"><button class="bb" data-act="bulk" data-c="gallery" data-do="album">Move to album</button></span><datalist id="album-list-bulk">${albumsOf().map(a => `<option value="${esc(a)}">`).join("")}</datalist>`;
      if (c === "sponsors") acts += `<button class="bb" data-act="bulk" data-c="sponsors" data-do="show">Show</button><button class="bb" data-act="bulk" data-c="sponsors" data-do="hide">Hide</button>`;
      if (c === "players") acts += `<span class="bb-pair"><select id="bulk-team">${opt("__none", "Move to…", "__none")}${opt("", "Free agent (no team)")}${D.teams.map(t => opt(t.id, t.name)).join("")}</select><button class="bb" data-act="bulk" data-c="players" data-do="move">Move</button></span>`;
      if (c === "teams") acts += `<span class="bb-pair"><select id="bulk-div">${opt("__none", "Set division…", "__none")}${opt("", "No division")}${D.divisions.map(d => opt(d.id, d.name)).join("")}</select><button class="bb" data-act="bulk" data-c="teams" data-do="division">Apply</button></span>`;
      groups.push(`<div class="bulk-group"><b>${n} ${NOUN[c][n === 1 ? 0 : 1]} selected</b>${acts}<button class="bb ghost" data-act="bulkClear" data-c="${c}" title="Unselect">✕</button></div>`);
    });
    bar.innerHTML = groups.join("") + (sel.games.size ? locList("loc-list-bulk") : "");
    bar.classList.toggle("show", groups.length > 0);
    document.body.classList.toggle("has-bulk", groups.length > 0);
    $$(".sel-all").forEach(h => {
      const ids = JSON.parse(h.dataset.ids), s = sel[h.dataset.sel], k = ids.filter(i => s.has(i)).length;
      h.checked = ids.length > 0 && k === ids.length; h.indeterminate = k > 0 && k < ids.length;
    });
  }
  function bulk(c, what) {
    const ids = [...sel[c]]; if (!ids.length) return;
    const items = D[c].filter(x => ids.includes(String(x.id))), n = items.length, noun = NOUN[c][n === 1 ? 0 : 1];
    if (what === "delete") return removeItems(c, ids);
    if (what === "clearScores") { if (!confirm(`Clear the final score of ${n} ${noun}? They'll show as upcoming again.`)) return; items.forEach(g => { g.homeScore = null; g.awayScore = null; }); }
    if (what === "clearStats") { if (!confirm(`Remove all player stats from ${n} ${noun}?`)) return; items.forEach(g => { g.lines = []; }); }
    if (what === "week") { const w = parseInt($("#bulk-week").value, 10); if (!(w > 0)) return alert("Type a week number first."); items.forEach(g => g.week = w); }
    if (what === "location") { const l = $("#bulk-loc").value.trim(); if (!l && !confirm(`Clear the location of ${n} ${noun}? They'll show the league venue.`)) return; items.forEach(g => g.location = l); }
    if (what === "date") { const d = $("#bulk-date").value; if (!d) return alert("Pick a date first."); items.forEach(g => g.date = d); }
    if (what === "move") { const t = $("#bulk-team").value; if (t === "__none") return alert("Choose a team to move them to."); items.forEach(p => p.team = t); if (t) openTeams.add(t); else openTeams.add("__fa"); }
    if (what === "album") { const a = $("#bulk-album").value.trim(); items.forEach(p => p.album = a); }
    if (what === "show" || what === "hide") items.forEach(x => x.show = what === "show");
    if (what === "division") {
      const d = $("#bulk-div").value; if (d === "__none") return alert("Choose a division first.");
      const moving = items.filter(t => t.division !== d).length;
      if (d && moving && !okToFill(d, moving)) return;
      items.forEach(t => t.division = d);
    }
    sel[c].clear();
    save(`Updated ${n} ${noun}`); render();
  }
  let lastSel = { c: null, i: -1 };
  document.addEventListener("click", e => {
    const cb = e.target.closest("input.sel, input.sel-all"); if (!cb) return;
    const c = cb.dataset.sel, s = sel[c];
    if (cb.classList.contains("sel-all")) {
      const ids = JSON.parse(cb.dataset.ids);
      ids.forEach(id => cb.checked ? s.add(id) : s.delete(id));
      $$(`input.sel[data-sel="${c}"]`).forEach(x => { if (ids.includes(x.dataset.id)) x.checked = cb.checked; });
    } else {
      const all = $$(`input.sel[data-sel="${c}"]`), idx = all.indexOf(cb);
      if (e.shiftKey && lastSel.c === c && lastSel.i >= 0 && lastSel.i < all.length) {
        const [a, b] = [Math.min(idx, lastSel.i), Math.max(idx, lastSel.i)];
        for (let i = a; i <= b; i++) { all[i].checked = cb.checked; cb.checked ? s.add(all[i].dataset.id) : s.delete(all[i].dataset.id); }
      } else cb.checked ? s.add(cb.dataset.id) : s.delete(cb.dataset.id);
      lastSel = { c, i: idx };
    }
    renderBulk();
  });

  // Remember publishing on every computer: lock the GitHub details with a new admin password and save them to the site
  content.addEventListener("submit", async e => {
    const form = e.target.closest('[data-form="ghRemember"]'); if (!form) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(form), p1 = String(fd.get("p1") || ""), p2 = String(fd.get("p2") || ""), btn = form.querySelector("button"), label = btn.textContent;
    if (p1.length < 12) return alert("Use at least 12 characters. A short sentence works well, for example: sunday hoops at maples");
    if (p1 !== p2) return alert("The two passwords don't match. Type them again.");
    if (p1 === ADMIN_PASSWORD) return alert("Choose a new password. The starter password is written inside admin.js, where anyone can read it.");
    if (!(window.crypto && crypto.subtle)) return alert("This only works when the admin page is opened with https://.");
    const g = gh(); if (!g || !g.token) return alert("Connect GitHub first.");
    btn.disabled = true; btn.textContent = "Saving…";
    try {
      const box = await sealKeyBox({ owner: g.owner, repo: g.repo, branch: g.branch, path: g.path, token: g.token }, p1);
      const text = `/* =========================================================\n   METROBALL ADMIN — GitHub publishing details, locked with the\n   admin password. Safe to be public: without the password it\n   can't be read. Delete this file to turn the feature off.\n   ========================================================= */\nwindow.MB_PUBLISH_KEY = ${JSON.stringify(box)};\n`;
      const p = keyPath(g), cur = await ghApi(g, "GET", null, p);
      if (!cur.ok && cur.status !== 404) throw cur;
      const r = await ghApi(g, "PUT", { message: "Update admin publishing key", content: b64(text), branch: g.branch, ...(cur.ok ? { sha: cur.json.sha } : {}) }, p);
      if (!r.ok) throw r;
      keyOn = true; sessionStorage.setItem(GH_SESSION, JSON.stringify(g)); render();
      toast("Saved for every computer");
      alert("Done!\n\nIn about 1–2 minutes, log in on any computer with your NEW admin password and Publish will work straight away.\n\nThe old password stops working once the update is live. Write the new password down somewhere safe: it can't be recovered.");
    } catch (r) {
      btn.disabled = false; btn.textContent = label;
      alert("❌ " + (r && r.status ? ghError(r) : "Couldn't reach GitHub. Check your internet connection and try again."));
    }
  });
  async function ghForget(btn) {
    const g = gh(); if (!g || !g.token) return alert("Connect GitHub first.");
    if (!confirm("Stop remembering publishing on every computer?\n\nYou'll log in with the starter password written in admin.js again, and connect GitHub on each computer to publish.")) return;
    btn.disabled = true;
    try {
      const p = keyPath(g), cur = await ghApi(g, "GET", null, p);
      if (cur.ok && cur.json.sha) { const r = await ghApi(g, "DELETE", { message: "Remove admin publishing key", sha: cur.json.sha, branch: g.branch }, p); if (!r.ok && r.status !== 404) throw r; }
      else if (!cur.ok && cur.status !== 404) throw cur;
      keyOn = false; render(); toast("Turned off");
    } catch (r) { btn.disabled = false; alert("❌ " + (r && r.status ? ghError(r) : "Couldn't reach GitHub.")); }
  }

  // Connect GitHub
  content.addEventListener("submit", async e => {
    const form = e.target.closest('[data-form="ghConnect"]'); if (!form) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(form), out = $("#gh-result"), btn = form.querySelector("button");
    const g = { owner: String(fd.get("owner")).trim(), repo: String(fd.get("repo")).trim(), branch: String(fd.get("branch")).trim() || "main", path: String(fd.get("path")).trim().replace(/^\/+/, "") || "js/data.js", token: String(fd.get("token")).trim() };
    btn.disabled = true; btn.textContent = "Testing…"; out.style.color = ""; out.textContent = "";
    try {
      const r = await ghApi(g, "GET");
      if (!r.ok) throw r;
      localStorage.setItem(GH_KEY, JSON.stringify(g));
      toast("GitHub connected"); render();
      $("#gh-result").innerHTML = "✅ Connected. Press <b>Publish now</b> whenever you want your changes to go live.";
    } catch (r) {
      btn.disabled = false; btn.textContent = "Connect & test";
      out.style.color = "var(--red)"; out.textContent = "❌ " + (r && r.status ? ghError(r) : "Couldn't reach GitHub. Check your internet connection.");
    }
  });

  // Connect the registrations Google Sheet
  content.addEventListener("submit", async e => {
    const form = e.target.closest('[data-form="regConnect"]'); if (!form) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(form), btn = form.querySelector("button");
    const conn = { url: String(fd.get("url")).trim(), key: String(fd.get("key")).trim() };
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(conn.url)) return alert("That doesn't look like a Google Apps Script web app URL. It should start with https://script.google.com/macros/s/ and end in /exec.");
    btn.disabled = true; btn.textContent = "Testing…";
    try {
      const j = await regCall({ action: "list" }, conn);
      localStorage.setItem(REG_KEY, JSON.stringify(conn));
      REG.data = j.forms; REG.sheetUrl = j.sheetUrl || ""; REG.at = new Date(); REG.err = ""; REG.tried = true;
      if (D.league.regEndpoint !== conn.url) { D.league.regEndpoint = conn.url; save("Google Sheet connected"); } else toast("Google Sheet connected");
      render();
    } catch (err) { btn.disabled = false; btn.textContent = "Connect & test"; alert("❌ " + err.message); }
  });

  // Post news with photos (needs to read files, so it's handled here)
  content.addEventListener("submit", async e => {
    const form = e.target.closest('[data-form="addNews"]'); if (!form) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(form), v = k => String(fd.get(k) || "").trim(), btn = form.querySelector("button");
    const files = fd.getAll("photos").filter(f => f && f.size);
    let photos = [];
    if (files.length) {
      btn.disabled = true; btn.textContent = `Adding ${files.length} ${files.length === 1 ? "photo" : "photos"}…`;
      photos = await newsPhotoFiles(files, v("title"));
    }
    D.news.push({ id: uid("n"), date: v("date"), title: v("title"), body: v("body"), photos });
    save(photos.length ? `News posted with ${photos.length} ${photos.length === 1 ? "photo" : "photos"}` : "News posted");
    refreshMedia(); render();
  });

  // Sponsors and photo links (need to read files, so they're handled here)
  content.addEventListener("submit", async e => {
    const form = e.target.closest('[data-form="addSponsor"], [data-form="addPhotoUrl"]'); if (!form) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(form), v = k => String(fd.get(k) || "").trim();
    if (form.dataset.form === "addPhotoUrl") {
      const url = MB.safeUrl(v("url")); if (!url) return alert("Paste a full link to the image, starting with https://");
      const album = ($("#gal-album") || {}).value?.trim() || "", date = ($("#gal-date") || {}).value || today();
      D.gallery.push({ id: uid("g"), src: url, caption: v("caption"), album, date, added: Date.now() });
      save("Photo added"); return render();
    }
    const btn = form.querySelector("button"), file = fd.get("logo");
    let logo = "";
    if (file && file.size) {
      btn.disabled = true; btn.textContent = "Adding…";
      try { logo = await newLogo(file, v("name")); } catch { btn.disabled = false; btn.textContent = "Add sponsor"; return alert("That logo couldn't be read. Try a PNG, JPG or SVG file."); }
    } else if (v("logoUrl")) {
      logo = MB.safeUrl(v("logoUrl")); if (!logo) return alert("The logo link should start with https://");
    } else return alert("Choose a logo file, or paste a link to the logo.");
    D.sponsors.push({ id: uid("sp"), name: v("name"), url: MB.safeUrl(v("url")), logo, featured: !!fd.get("featured"), show: true });
    save("Sponsor added"); refreshMedia(); render();
  });
  content.addEventListener("change", async e => {
    const el = e.target;
    if (el.id === "gal-files") { await addPhotos(el.files); el.value = ""; return; }
    if (el.dataset.newsphotos) {
      const n = find("news", el.dataset.newsphotos); if (!n || !el.files.length) return;
      const lbl = el.closest("label"); if (lbl) lbl.firstChild.textContent = "Adding… ";
      const added = await newsPhotoFiles(el.files, n.title); el.value = "";
      if (added.length) { n.photos = [...(n.photos || []), ...added]; save(`${added.length} ${added.length === 1 ? "photo" : "photos"} added to the post`); refreshMedia(); }
      return render();
    }
    if (el.dataset.relogo) {
      const sp = find("sponsors", el.dataset.relogo), file = el.files[0]; if (!sp || !file) return;
      try { const old = sp.logo; sp.logo = await newLogo(file, sp.name); save("Logo updated"); forgetMedia(old); refreshMedia(); render(); }
      catch { alert("That logo couldn't be read. Try a PNG, JPG or SVG file."); }
    }
  });
  // drag photos onto the drop area
  ["dragenter", "dragover"].forEach(t => content.addEventListener(t, e => { const z = e.target.closest && e.target.closest("#gal-drop"); if (!z) return; e.preventDefault(); z.classList.add("over"); }));
  content.addEventListener("dragleave", e => { const z = e.target.closest && e.target.closest("#gal-drop"); if (z && !z.contains(e.relatedTarget)) z.classList.remove("over"); });
  content.addEventListener("drop", e => { const z = e.target.closest && e.target.closest("#gal-drop"); if (!z) return; e.preventDefault(); z.classList.remove("over"); addPhotos(e.dataTransfer.files); });

  // Forms
  content.addEventListener("submit", e => {
    const form = e.target.closest("[data-form]"); if (!form) return;
    e.preventDefault();
    const fd = new FormData(form), v = k => (fd.get(k) || "").toString().trim();
    const int = (k, d = 0) => v(k) === "" ? d : Math.max(0, parseInt(v(k), 10) || 0);
    switch (form.dataset.form) {
      case "addSeason": {
        let id = slug(v("name")) || uid("s"); if (find("seasons", id)) id += "-" + Date.now().toString(36).slice(-3);
        D.seasons.push({ id, name: v("name"), start: v("start"), end: v("end"), playoffs: v("playoffs") });
        if (!fd.get("keepRosters")) D.players.forEach(p => { if (p.team) p.team = ""; });
        if (fd.get("makeCurrent")) D.league.currentSeason = id;
        ws = id; sessionStorage.setItem("mb-ws", ws);
        save("Season added"); break;
      }
      case "addDivision": D.divisions.push({ id: slug(v("name")) + "-" + Date.now().toString(36).slice(-3), name: v("name"), spots: int("spots"), playoffSpots: v("playoffSpots") === "" ? null : int("playoffSpots") }); save("Division added"); break;
      case "addTeam": {
        if (!okToFill(v("division"), 1, true)) return;
        const id = slug(v("short") || v("name")) + "-" + Date.now().toString(36).slice(-3);
        D.teams.push({ id, name: v("name"), short: v("short").toUpperCase(), color: v("color") || "#1b2ad6", division: v("division") });
        openTeams.add(id); save("Team added"); break;
      }
      case "addPlayer": {
        D.players.push({ id: uid("p"), team: v("team"), num: int("num"), name: v("name"), pos: v("pos") || "G", stats: {} });
        if (v("team")) openTeams.add(v("team")); else openTeams.add("__fa");
        save("Player added"); break;
      }
      case "addGame": {
        if (v("home") === v("away")) return alert("A team can't play itself. Pick two different teams.");
        const id = Math.max(0, ...D.games.map(g => +g.id || 0)) + 1;
        const sc = k => v(k) === "" ? null : int(k);
        D.games.push({ id, season: ws, week: int("week", 1), date: v("date"), time: v("time"), location: v("location"), court: v("court"), home: v("home"), away: v("away"), homeScore: sc("homeScore"), awayScore: sc("awayScore") });
        save("Game added"); break;
      }
      case "genSchedule": {
        const ids = fd.getAll("t");
        if (ids.length < 2) return alert("Pick at least two teams.");
        const times = v("times").split(",").map(s => s.trim()).filter(Boolean), courts = v("courts").split(",").map(s => s.trim()).filter(Boolean);
        const every = int("every", 7) || 7;
        const rounds = roundRobin(ids, !!fd.get("double"));
        const n = rounds.reduce((s, r) => s + r.length, 0);
        if (!confirm(`This will add ${n} games over ${rounds.length} weeks. Continue?`)) return;
        let id = Math.max(0, ...D.games.map(g => +g.id || 0));
        const startWeek = Math.max(0, ...D.games.filter(g => g.season === ws).map(g => +g.week || 0));
        const [y, m, d] = v("start").split("-").map(Number);
        rounds.forEach((round, r) => {
          const day = new Date(y, m - 1, d + r * every);
          const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
          round.forEach(([home, away], i) => D.games.push({ id: ++id, season: ws, week: startWeek + r + 1, date, time: times[i % (times.length || 1)] || "", court: courts[i % (courts.length || 1)] || "", location: v("location"), home, away, homeScore: null, awayScore: null }));
        });
        save(`${n} games added`); break;
      }
      default: return;
    }
    render();
  });

  function roundRobin(ids, double) {
    const a = ids.slice(); if (a.length % 2) a.push(null);
    const rounds = [];
    for (let r = 0; r < a.length - 1; r++) {
      const games = [];
      for (let i = 0; i < a.length / 2; i++) {
        const x = a[i], y = a[a.length - 1 - i];
        if (x && y) games.push(r % 2 ? [y, x] : [x, y]);
      }
      rounds.push(games);
      a.splice(1, 0, a.pop());
    }
    return double ? rounds.concat(rounds.map(rd => rd.map(([h, aw]) => [aw, h]))) : rounds;
  }

  /* ---------- Box score editor (per-game player stats) ---------- */
  let boxId = null;
  function boxModal() {
    let m = $("#box-modal");
    if (!m) {
      m = document.createElement("div"); m.id = "box-modal"; m.className = "modal";
      m.innerHTML = `<div class="modal-box" style="width:min(1000px,100%)"></div>`;
      document.body.appendChild(m);
      m.addEventListener("click", e => { if (e.target === m) closeBoxEditor(); });
      m.addEventListener("input", e => {
        const inp = e.target; if (!inp.classList.contains("bx")) return;
        const row = inp.closest("tr");
        if (+inp.value > 0) row.querySelector(".bx-played").checked = true;
        updateBoxTotals();
      });
      m.addEventListener("change", e => { if (e.target.classList.contains("bx-played")) updateBoxTotals(); });
    }
    return m;
  }
  function openBoxEditor(id) {
    const g = find("games", id); if (!g) return;
    boxId = g.id;
    const lines = g.lines || [];
    const side = (tid, label, score) => {
      const t = find("teams", tid) || { name: "TBD", short: "TBD", color: "#888" };
      const ids = new Set(D.players.filter(p => p.team === tid).map(p => p.id));
      lines.filter(l => l.t === tid).forEach(l => ids.add(l.p)); // players who've since moved teams
      const players = [...ids].map(pid => find("players", pid)).filter(Boolean).sort((a, b) => a.num - b.num);
      const rows = players.map(p => { const l = lines.find(x => x.p === p.id && x.t === tid);
        const n = k => `<input class="bx w-xs" type="number" min="0" inputmode="numeric" data-k="${k}" value="${l ? l[k] : ""}" placeholder="0">`;
        return `<tr data-p="${esc(p.id)}" data-t="${esc(tid)}"><td><input type="checkbox" class="bx-played" style="width:auto" ${l ? "checked" : ""}></td><td><b>#${esc(p.num)} ${esc(p.name)}</b>${p.team !== tid ? ` <span class="chip gold">moved</span>` : ""}</td><td>${n("pts")}</td><td>${n("reb")}</td><td>${n("ast")}</td><td>${n("threes")}</td></tr>`; }).join("")
        || `<tr><td colspan="6"><i>No players on this roster. Add players under Teams &amp; Rosters first.</i></td></tr>`;
      return `<div class="box-side" data-side="${esc(tid)}" data-score="${score ?? ""}">
        <h3 style="display:flex;align-items:center;gap:10px;border-left:6px solid ${esc(t.color)};padding-left:10px">${esc(t.name)} <small style="font-family:var(--body);font-style:normal;text-transform:none;color:var(--muted);font-size:14px">${label}</small></h3>
        <div class="scroll-x"><table class="atable"><thead><tr><th title="Played">✓</th><th>Player</th><th>PTS</th><th>REB</th><th>AST</th><th>3PM</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="box-total hint" style="margin:8px 0 0"></p></div>`;
    };
    const m = boxModal();
    $(".modal-box", m).innerHTML = `
      <div class="modal-head" style="background:var(--ink)"><div><h3>Box score</h3><div>${esc(g.date || "")} · ${esc(teamName(g.away))} @ ${esc(teamName(g.home))}${g.location ? " · " + esc(g.location) : ""}${isPlayed(g) ? ` · Final ${g.awayScore}–${g.homeScore}` : ""}</div></div><button class="close" data-act="boxClose" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <p class="hint" style="margin:0 0 14px">Tick ✓ for every player who played (it ticks itself when you type a number). Players left unticked count as "did not play" and don't get a game played added.</p>
        <div class="box-grid">${side(g.away, "Away", g.awayScore)}${side(g.home, "Home", g.homeScore)}</div>
        <div class="form-row" style="margin-top:18px;justify-content:flex-end">
          <button class="btn btn-outline" data-act="boxClose">Cancel</button>
          <button class="btn btn-blue" data-act="boxSave" data-score="1" title="Saves the stats and sets the final score to each team's total points">Save + use points as final score</button>
          <button class="btn btn-red" data-act="boxSave">Save stats</button>
        </div>
      </div>`;
    m.classList.add("open"); document.body.style.overflow = "hidden";
    updateBoxTotals();
  }
  function readBox() {
    const lines = [];
    $$("#box-modal tr[data-p]").forEach(r => {
      const v = k => Math.max(0, parseInt(r.querySelector(`[data-k="${k}"]`).value, 10) || 0);
      if (r.querySelector(".bx-played").checked) lines.push({ p: r.dataset.p, t: r.dataset.t, pts: v("pts"), reb: v("reb"), ast: v("ast"), threes: v("threes") });
    });
    return lines;
  }
  function updateBoxTotals() {
    const lines = readBox();
    $$("#box-modal .box-side").forEach(sd => {
      const ls = lines.filter(l => l.t === sd.dataset.side), pts = ls.reduce((s, l) => s + l.pts, 0), score = sd.dataset.score;
      const el = $(".box-total", sd);
      el.innerHTML = `${ls.length} played · <b>${pts} points</b>` + (score !== "" ? (pts === +score ? ` <span class="chip">matches the final score ✓</span>` : ` <span class="chip red">final score is ${score}</span>`) : "");
    });
  }
  function closeBoxEditor() { const m = $("#box-modal"); if (m) m.classList.remove("open"); document.body.style.overflow = ""; boxId = null; }
  function saveBoxEditor(setScore) {
    const g = find("games", boxId); if (!g) return closeBoxEditor();
    const lines = readBox();
    g.lines = lines;
    if (setScore) {
      const sum = t => lines.filter(l => l.t === t).reduce((s, l) => s + l.pts, 0);
      g.awayScore = sum(g.away); g.homeScore = sum(g.home);
      if (g.awayScore === g.homeScore) alert("Note: both teams have the same total points. Basketball games can't end in a tie, so please double-check the stats.");
    }
    closeBoxEditor();
    save(setScore ? "Stats and final score saved" : "Stats saved"); render();
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape" && boxId !== null) closeBoxEditor(); });

  // Import
  content.addEventListener("change", e => {
    if (e.target.id !== "import-file") return;
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        let txt = String(r.result);
        if (!txt.trim().startsWith("{")) txt = txt.slice(txt.indexOf("{", txt.indexOf("LEAGUE_DATA")), txt.lastIndexOf("}") + 1);
        const obj = JSON.parse(txt);
        if (!obj.teams || !obj.league) throw new Error("not league data");
        if (!confirm("Replace everything in the admin with the imported file?")) return;
        D = obj; ["seasons", "divisions", "teams", "players", "games", "news", "fees", "gallery", "sponsors"].forEach(k => { if (!Array.isArray(D[k])) D[k] = []; });
        ws = D.league.currentSeason || (D.seasons[0] || {}).id;
        save("Imported"); render();
      } catch { alert("Sorry, that file couldn't be read. Choose a data.js file or a backup .json file from this admin page."); }
    };
    r.readAsText(file);
  });

  /* ---------- Download ---------- */
  function dl(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  /* small .zip maker (no compression) for publishing by hand */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = ~0; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (~c) >>> 0; };
  function makeZip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    files.forEach(f => {
      const name = enc.encode(f.name), d = f.data, crc = crc32(d);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, name.length, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      parts.push(h, name, d); central.push(c, name); off += 30 + name.length + d.length;
    });
    const size = central.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, e], { type: "application/zip" });
  }
  async function download() {
    const up = await pendingMedia();
    if (!up.length) return downloadDataJs();
    D.updated = new Date().toISOString();
    const files = [{ name: "js/data.js", data: new TextEncoder().encode(fileText()) }];
    for (const m of up) files.push({ name: m.path, data: new Uint8Array(await m.blob.arrayBuffer()) });
    dl(`metroball-update-${new Date().toISOString().slice(0, 10)}.zip`, makeZip(files), "application/zip");
    localStorage.setItem(MB.KEY, JSON.stringify({ saved: Date.parse(D.updated), data: D }));
    toast("Update downloaded. Unzip it and upload the js and images folders");
  }
  function downloadDataJs() {
    D.updated = new Date().toISOString();
    const header = `/* =========================================================
   METROBALL WINNIPEG — LEAGUE DATA
   Made with the Admin page on ${new Date().toLocaleString("en-CA")}.
   Upload this file to the js/ folder of your website
   (replacing the old data.js) to publish your changes.
   ========================================================= */
`;
    dl("data.js", header + "window.LEAGUE_DATA = " + JSON.stringify(D, null, 2) + ";\n", "text/javascript");
    localStorage.setItem(MB.KEY, JSON.stringify({ saved: Date.parse(D.updated), data: D }));
    toast("data.js downloaded. Now upload it to your site");
  }
  function backup() {
    dl(`metroball-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(D, null, 2), "application/json");
    toast("Backup saved");
  }
  // already logged in this session: open the admin straight away
  if (sessionStorage.getItem("mb-admin") === "1") showApp();
})();
