/* =========================================================
   METROBALL WINNIPEG — DATA STORE (shared by site + admin)
   Loads js/data.js. If the Admin page has saved newer changes
   in this browser, those are used instead (preview mode).
   ========================================================= */
(function () {
  "use strict";
  const KEY = "metroball-admin-data";
  const FILE = window.LEAGUE_DATA;

  function readLocal() {
    try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
  }
  const local = readLocal();
  const fileTime = Date.parse(FILE.updated || 0) || 0;
  const usingLocal = !!(local && local.saved > fileTime && local.data);
  const data = usingLocal ? local.data : JSON.parse(JSON.stringify(FILE));

  // make sure every collection exists (older files / hand edits)
  ["seasons", "divisions", "teams", "players", "games", "news", "gallery", "sponsors"].forEach(k => { if (!Array.isArray(data[k])) data[k] = []; });
  data.league = data.league || {};
  // registration fees (edited in Admin → Registrations). Starting values for older data files:
  if (!Array.isArray(data.fees)) data.fees = [
    { id: "f-early", label: "Full team — early bird", for: "team", amount: 1200, start: "", end: "2027-01-31", note: "Up to 12 players" },
    { id: "f-team", label: "Full team — regular", for: "team", amount: 1400, start: "2027-02-01", end: "", note: "Up to 12 players" },
    { id: "f-player", label: "Free agent", for: "player", amount: 150, start: "", end: "", note: "" }
  ];

  const isPlayed = g => g.homeScore !== null && g.awayScore !== null && g.homeScore !== "" && g.awayScore !== "" && g.homeScore !== undefined && g.awayScore !== undefined;
  const emptyStats = () => ({ gp: 0, pts: 0, reb: 0, ast: 0, threes: 0 });

  function computeStandings(seasonId, teamIds) {
    const rows = {};
    data.teams.filter(t => !teamIds || teamIds.includes(t.id)).forEach(t => rows[t.id] = { team: t, gp: 0, w: 0, l: 0, pf: 0, pa: 0, results: [] });
    data.games.filter(g => g.season === seasonId && isPlayed(g)).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).forEach(g => {
      const hs = +g.homeScore, as = +g.awayScore;
      const h = rows[g.home], a = rows[g.away];
      if (h) { h.gp++; h.pf += hs; h.pa += as; if (hs > as) { h.w++; h.results.push("W"); } else { h.l++; h.results.push("L"); } }
      if (a) { a.gp++; a.pf += as; a.pa += hs; if (as > hs) { a.w++; a.results.push("W"); } else { a.l++; a.results.push("L"); } }
    });
    const list = Object.values(rows).map(r => {
      r.pct = r.gp ? r.w / r.gp : 0;
      r.diff = r.pf - r.pa;
      let s = 0; const last = r.results[r.results.length - 1];
      for (let i = r.results.length - 1; i >= 0 && r.results[i] === last; i--) s++;
      r.streak = last ? last + s : "—";
      r.last5 = r.results.slice(-5);
      return r;
    });
    list.sort((a, b) => b.pct - a.pct || b.w - a.w || b.diff - a.diff || a.team.name.localeCompare(b.team.name));
    const leader = list[0];
    list.forEach(r => { r.gb = leader ? ((leader.w - r.w) + (r.l - leader.l)) / 2 : 0; });
    return list;
  }

  /* Player stats come from each game's box score (game.lines).
     Each line: { p: playerId, t: teamId, pts, reb, ast, threes }.
     Older data with season totals (player.stats[season]) is still shown
     for players who have no game lines in that season. */
  function playerTotals(seasonId) {
    const out = {};
    const games = data.games.filter(g => g.season === seasonId && Array.isArray(g.lines))
      .sort((a, b) => (a.date || "").localeCompare(b.date || "") || a.id - b.id);
    games.forEach(g => g.lines.forEach(l => {
      const o = out[l.p] = out[l.p] || { ...emptyStats(), log: [] };
      o.gp++; ["pts", "reb", "ast", "threes"].forEach(k => o[k] += (+l[k] || 0));
      o.log.push({ game: g, line: l });
    }));
    data.players.forEach(p => {
      const old = p.stats && p.stats[seasonId];
      if (!out[p.id] && old && +old.gp > 0) out[p.id] = { ...emptyStats(), ...old, log: [], legacy: true };
    });
    return out;
  }

  /* ---------- Photos and logos added in the Admin page ----------
     New images are kept in this browser (IndexedDB) until they're
     published, so the admin can preview them right away. */
  const MEDIA_FLAG = "metroball-media";
  const media = (() => {
    // if the browser blocks storage (some private windows), images are kept in memory until the page closes
    const mem = new Map();
    let dbp, memoryOnly = false;
    const db = () => dbp || (dbp = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error("no indexedDB"));
      const r = indexedDB.open("metroball-media", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files");
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error("blocked"));
      setTimeout(() => rej(new Error("timeout")), 4000);
    }));
    async function run(mode, fn, fallback) {
      if (!memoryOnly) {
        try {
          const d = await db();
          return await new Promise((res, rej) => {
            const t = d.transaction("files", mode), q = fn(t.objectStore("files"));
            t.oncomplete = () => res(q ? q.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
          });
        } catch (e) { memoryOnly = true; }
      }
      return fallback();
    }
    const rec = path => run("readonly", s => s.get(path), () => mem.get(path)).catch(() => null);
    return {
      put(path, blob) { try { localStorage.setItem(MEDIA_FLAG, "1"); } catch {} const v = { blob, uploaded: false }; return run("readwrite", s => s.put(v, path), () => { mem.set(path, v); }); },
      rec,
      get: path => rec(path).then(r => r ? r.blob : null),
      markUploaded: path => rec(path).then(r => r && run("readwrite", s => s.put({ ...r, uploaded: true }, path), () => { mem.set(path, { ...r, uploaded: true }); })),
      del: path => run("readwrite", s => s.delete(path), () => { mem.delete(path); }).catch(() => {}),
      keys: () => run("readonly", s => s.getAllKeys(), () => [...mem.keys()]).catch(() => []),
      clearFlag() { try { localStorage.removeItem(MEDIA_FLAG); } catch {} },
      get memoryOnly() { return memoryOnly; }
    };
  })();
  const escA = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isLocalPath = p => !!p && !/^(https?:|data:|blob:)/i.test(p);
  // <img> for a gallery photo or sponsor logo
  const img = (path, alt = "", extra = "") => `<img src="${escA(path)}" alt="${escA(alt)}"${isLocalPath(path) ? ` data-media="${escA(path)}"` : ""} ${extra}>`;
  // swap in images that were added in the Admin page but aren't published yet
  const blobUrls = {};
  function showLocalMedia(root = document, force = false) {
    let flag = force; try { flag = flag || !!localStorage.getItem(MEDIA_FLAG); } catch {}
    if (!flag) return;
    root.querySelectorAll("img[data-media]").forEach(async el => {
      const p = el.dataset.media;
      if (!blobUrls[p]) { const b = await media.get(p).catch(() => null); if (!b) return; blobUrls[p] = URL.createObjectURL(b); }
      el.src = blobUrls[p];
    });
  }
  // links typed by the admin: add https:// and block anything that isn't a web link
  const safeUrl = u => { u = String(u || "").trim(); if (!u) return ""; if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u; return /^https?:\/\//i.test(u) ? u : ""; };

  window.MB = {
    media, img, showLocalMedia, isLocalPath, safeUrl,
    KEY, FILE, data, usingLocal, isPlayed, emptyStats, computeStandings,
    localSavedAt: local ? local.saved : null,
    localPublished: !!(local && local.published),
    save(d) { localStorage.setItem(KEY, JSON.stringify({ saved: Date.now(), data: d })); },
    clearLocal() { localStorage.removeItem(KEY); },
    team: id => data.teams.find(t => t.id === id),
    season: id => data.seasons.find(s => s.id === id),
    currentSeasonId: () => data.league.currentSeason || (data.seasons[data.seasons.length - 1] || {}).id,
    playerTotals,
  };
})();
