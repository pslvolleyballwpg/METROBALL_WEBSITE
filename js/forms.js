/* =========================================================
   METROBALL WINNIPEG — REGISTRATION FORMS
   ---------------------------------------------------------
   Three forms, shown on register.html:
     • team      Team Registration (team info, roster, eligibility)
     • interest  Team League Interest
     • player    Player Interest (free agents)
   Sign-ups are sent to your Google Sheet (see README →
   "Registration forms"). The Admin page reads them back,
   so you can view, update and export every sign-up.
   You can change labels and text below. Field labels (or "col",
   where given) are the column names in the Google Sheet.
   ========================================================= */
(function () {
  "use strict";

  const DEFAULT_DIVISIONS = ["Open Division", "Collegiate 22U", "Seniors 35 & Up", "Masters 45 & Up", "Grand Masters 50 & Up"];
  const CLASSES = ["Homegrown", "Reg. Player", "Import"];

  const FORMS = {
    team: {
      title: "Team Registration",
      tag: "Register one full team with its roster",
      icon: "🏀",
      intro: "Register one team for {season}, including team details, roster information, eligibility confirmations, and captain approval.",
      button: "Submit Team Registration",
      adminCols: ["Team name", "Division", "Captain's name", "Captain's email", "Players"],
      steps: [
        { title: "Team Information", fields: [
          { k: "team", label: "Team name", req: 1 },
          { k: "division", label: "Division", type: "division", req: 1, half: 1 },
          { k: "region", label: "Province or region represented", req: 1, half: 1 },
          { k: "captain", label: "Captain's name", type: "name", req: 1 },
          { k: "captainEmail", label: "Captain's email", type: "email", req: 1 },
          { k: "manager", label: "Manager's name", type: "name" },
          { k: "managerContact", label: "Manager's contact information", ph: "Phone number or email", half: 1 },
          { k: "sponsor", label: "Sponsor (if you have one)", half: 1 }
        ] },
        { title: "Player Registration", roster: true },
        { title: "Eligibility & Submission", fields: [
          { k: "cHomegrown", col: "Confirms 5+ Homegrown", type: "check", req: 1, label: "I confirm that this team has at least five Homegrown players." },
          { k: "cImport", col: "Confirms max 3 Imports (22U)", type: "check", req: 1, showIf: v => /collegiate/i.test(v.division || ""), label: "For Collegiate 22U, I confirm that this team has no more than three Import players." },
          { k: "cRules", col: "Agrees to league rules", type: "check", req: 1, label: "I acknowledge and agree to follow the Metroball league rules." },
          { k: "cComplete", col: "Confirms one complete submission", type: "check", req: 1, label: "I confirm that this registration is complete and that this is the team's one submission." },
          { k: "cId", col: "Agrees to ID verification", type: "check", req: 1, label: "I confirm that all divisions are subject to ID verification, with the exception of the Open Division." },
          { k: "signature", col: "Approved by (captain/manager)", label: "Captain/manager's name", type: "name", req: 1, help: "Typing your name here is your approval of this registration as the team's captain or manager." }
        ] }
      ],
      // extra checks, run on the last step
      check(v, roster) {
        const n = c => roster.filter(p => p.cls === c).length;
        if (v.cHomegrown && n("Homegrown") < 5) return `You confirmed at least five Homegrown players, but your roster lists ${n("Homegrown")}. Go back to Player Registration to fix it.`;
        if (/collegiate/i.test(v.division || "") && n("Import") > 3) return `Collegiate 22U teams can have at most three Import players. Your roster lists ${n("Import")}.`;
        return "";
      }
    },

    interest: {
      title: "Team League Interest",
      tag: "Tell us your team wants in",
      icon: "📣",
      intro: "Submit your team's interest in joining the league.",
      button: "Submit Team Interest",
      adminCols: ["Team name", "Division", "Team captain/manager name", "Captain/manager contact number", "Captain/manager email"],
      steps: [{ fields: [
        { k: "team", label: "Team name", req: 1 },
        { k: "region", label: "Province or region represented", req: 1 },
        { k: "captain", label: "Team captain/manager name", type: "name", req: 1 },
        { k: "phone", label: "Captain/manager contact number", type: "tel", req: 1, half: 1 },
        { k: "email", label: "Captain/manager email", type: "email", req: 1, half: 1 },
        { k: "division", label: "Division", type: "division", req: 1 }
      ] }]
    },

    player: {
      title: "Player Interest",
      tag: "No team? We'll help you find one",
      icon: "👤",
      intro: "Submit your player interest form, and our league organizers will help connect you with teams looking for players. Please note: submitting this form does not guarantee team placement. Final team selection and placement will be determined by team availability.",
      button: "Submit Player Interest",
      adminCols: ["Player name", "Division", "Year of birth", "Place of birth", "Email address", "Facebook Messenger contact"],
      steps: [{ fields: [
        { k: "name", label: "Player name", type: "name", req: 1 },
        { k: "email", label: "Email address", type: "email", half: 1, ph: "name@example.com", help: "Optional if you give your Facebook Messenger contact." },
        { k: "messenger", label: "Facebook Messenger contact", half: 1, ph: "Facebook profile name", help: "Optional if you give your email." },
        { k: "yob", label: "Year of birth", type: "year", req: 1, half: 1 },
        { k: "pob", label: "Place of birth", req: 1, half: 1, ph: "City, province/state, country" },
        { k: "division", label: "Division", type: "division", req: 1 },
        { type: "note", text: "Disclaimer: By submitting this form, I acknowledge that I am willing to pay or share the team fee. Signing up does not guarantee that Metroball will find a team for me." },
        { k: "agree", col: "Agrees to disclaimer", type: "check", req: 1, label: "I have read and agree to the disclaimer above." }
      ] }],
      check(v) { return (v.email || "").trim() || (v.messenger || "").trim() ? "" : "Please give an email address or a Facebook Messenger contact so we can reach you."; }
    }
  };
  const ORDER = ["team", "interest", "player"];

  /* ---------- Fees (with start/end dates) ---------- */
  const pad = n => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const money = n => (+n || 0).toLocaleString("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: (+n || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const fmtDay = s => { if (!s) return ""; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }); };
  // "active" | "upcoming" | "ended" | "bad" (end before start)
  const feeState = (f, t = today()) => f.start && f.end && f.end < f.start ? "bad" : f.start && t < f.start ? "upcoming" : f.end && t > f.end ? "ended" : "active";
  const feeWhen = f => { const st = feeState(f); return st === "upcoming" ? `Starts ${fmtDay(f.start)}${f.end ? ", ends " + fmtDay(f.end) : ""}` : st === "ended" ? `Ended ${fmtDay(f.end)}` : f.end ? `Until ${fmtDay(f.end)}` : f.start ? `Since ${fmtDay(f.start)}` : ""; };
  const allFees = () => ((window.MB && MB.data.fees) || []);
  // fees that apply right now to "team" or "player" sign-ups ("all" fees apply to both)
  const currentFees = (who, list = allFees()) => list.filter(f => feeState(f) === "active" && (!who || f.for === who || f.for === "all"));
  const FEE_FOR = { team: "team", interest: "team", player: "player" };

  /* ---------- Open / closed (Admin → Registrations) ----------
     status: "open" | "closed" (switched off by the admin) | "notyet" (before the open date) | "ended" (after the close date) */
  function regStatus(l) {
    const t = today(), opens = l.regOpens || "", closes = l.regCloses || "";
    const status = l.regClosed === true ? "closed" : opens && t < opens ? "notyet" : closes && t > closes ? "ended" : "open";
    const auto = status === "notyet" ? `Registration opens ${fmtDay(opens)}.` : status === "ended" ? `Registration closed on ${fmtDay(closes)}.` : status === "closed" ? "Registration is closed right now." : "";
    return { status, opens, closes, closedMsg: status === "open" ? "" : (String(l.regClosedMsg || "").trim() || auto) };
  }

  /* ---------- Settings (from League data, changed in Admin → Registrations) ---------- */
  function settings() {
    const l = (window.MB && MB.data.league) || {};
    const divs = String(l.regDivisions || "").split(",").map(s => s.trim()).filter(Boolean);
    return {
      season: l.regSeason || "Metroball Season 6",
      divisions: divs.length ? divs : DEFAULT_DIVISIONS,
      rosterMin: +l.regRosterMin || 5,
      rosterMax: +l.regRosterMax || 15,
      ...regStatus(l),
      open: (() => { const on = regStatus(l).status === "open"; return { team: on && l.regOpenTeam !== false, interest: on && l.regOpenInterest !== false, player: on && l.regOpenPlayer !== false }; })(),
      endpoint: l.regEndpoint || "",
      formspree: l.formEndpoint || "",
      email: l.email || ""
    };
  }

  window.MBForms = { FORMS, ORDER, CLASSES, DEFAULT_DIVISIONS, settings, regStatus, money, fmtDay, feeState, feeWhen, currentFees, today };

  /* Home page call-to-action follows the open/closed setting */
  (function homeCta() {
    const box = document.querySelector("[data-reg-cta]"); if (!box) return;
    const s = settings(), p = box.querySelector("p"), a = box.querySelector("a");
    if (s.status === "open") p.textContent = `${s.season} registration is open for full teams and free agents${s.closes ? ` until ${fmtDay(s.closes)}` : ""}.`;
    else { p.textContent = s.closedMsg; a.textContent = "Registration details"; }
  })();

  /* =========================================================
     PUBLIC REGISTER PAGE
     ========================================================= */
  const app = document.getElementById("reg-app");
  if (!app) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const S = settings();
  const YEAR = new Date().getFullYear();
  const blankPlayer = () => ({ first: "", last: "", num: "", cls: "", origin: "", yob: "", pob: "" });
  const nameStr = v => v && typeof v === "object" ? [v.first, v.last].map(s => (s || "").trim()).filter(Boolean).join(" ") : String(v || "").trim();
  const filled = p => ["first", "last", "num", "cls", "origin", "yob", "pob"].some(k => String(p[k] || "").trim());

  const fromUrl = new URLSearchParams(location.search).get("form") || location.hash.slice(1);
  let key = FORMS[fromUrl] ? fromUrl : "team";
  let st; // state of the open form
  const DRAFT = k => "metroball-reg-draft-" + k;

  function freshState(k) {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DRAFT(k))); } catch {}
    const roster = d && Array.isArray(d.roster) && d.roster.length ? d.roster : Array.from({ length: S.rosterMin }, blankPlayer);
    return { step: 0, v: (d && d.v) || {}, roster, done: null, sending: false, err: "" };
  }
  function saveDraft() { try { localStorage.setItem(DRAFT(key), JSON.stringify({ v: st.v, roster: st.roster })); } catch {} }
  function clearDraft() { try { localStorage.removeItem(DRAFT(key)); } catch {} }

  /* ---------- Picker ---------- */
  function renderPicker() {
    $("#reg-picker").innerHTML = ORDER.map(k => {
      const f = FORMS[k];
      return `<button type="button" class="reg-pick${k === key ? " on" : ""}" data-pick="${k}">
        <span class="reg-pick-icon">${f.icon}</span>
        <span><b>${esc(f.title)}</b><small>${S.open[k] ? esc(f.tag) : "Closed right now"}</small></span></button>`;
    }).join("");
  }

  /* ---------- Fields ---------- */
  function fieldHtml(f) {
    if (f.type === "note") return `<div class="field full"><div class="reg-note">${esc(f.text)}</div></div>`;
    const v = st.v[f.k], id = "f-" + f.k, star = f.req ? ` <span class="req" aria-hidden="true">*</span>` : "";
    const help = f.help ? `<small class="reg-help">${esc(f.help)}</small>` : "";
    const wrap = inner => `<div class="field ${f.half ? "" : "full"}" data-field="${f.k}">${inner}${help}</div>`;
    const req = f.req ? " required" : "";
    switch (f.type) {
      case "name": {
        const n = v || {};
        return wrap(`<label for="${id}-first">${esc(f.label)}${star}</label>
          <div class="name-row"><input id="${id}-first" data-k="${f.k}" data-part="first" placeholder="First" value="${esc(n.first)}" autocomplete="given-name"${req}>
          <input data-k="${f.k}" data-part="last" placeholder="Last" aria-label="${esc(f.label)}: last name" value="${esc(n.last)}" autocomplete="family-name"${req}></div>`);
      }
      case "division":
        return wrap(`<label for="${id}">${esc(f.label)}${star}</label><select id="${id}" data-k="${f.k}"${req}><option value="">Choose a division…</option>${S.divisions.map(d => `<option${d === v ? " selected" : ""}>${esc(d)}</option>`).join("")}</select>`);
      case "check":
        return `<div class="field full" data-field="${f.k}"><label class="reg-check"><input type="checkbox" data-k="${f.k}"${v ? " checked" : ""}${req}><span>${esc(f.label)}${star}</span></label>${help}</div>`;
      case "year":
        return wrap(`<label for="${id}">${esc(f.label)}${star}</label><input id="${id}" data-k="${f.k}" type="number" inputmode="numeric" min="1940" max="${YEAR}" placeholder="e.g. 1998" value="${esc(v)}"${req}>`);
      default: {
        const type = f.type === "email" ? "email" : f.type === "tel" ? "tel" : "text";
        const ac = type === "email" ? ' autocomplete="email"' : type === "tel" ? ' autocomplete="tel"' : "";
        return wrap(`<label for="${id}">${esc(f.label)}${star}</label><input id="${id}" data-k="${f.k}" type="${type}"${ac} placeholder="${esc(f.ph || "")}" value="${esc(v)}"${req}>`);
      }
    }
  }
  const visible = f => !f.showIf || f.showIf(st.v);

  /* ---------- Roster ---------- */
  function rosterSummary() {
    const ps = st.roster.filter(filled), c = k => ps.filter(p => p.cls === k).length;
    return `<b>${ps.length}</b> player${ps.length === 1 ? "" : "s"} · ${c("Homegrown")} Homegrown · ${c("Reg. Player")} Reg. Player · ${c("Import")} Import`;
  }
  function rosterHtml() {
    const rows = st.roster.map((p, i) => `<tr data-r="${i}">
      <td class="r-num">${i + 1}</td>
      <td><input data-rk="first" value="${esc(p.first)}" placeholder="First" aria-label="Player ${i + 1} first name"></td>
      <td><input data-rk="last" value="${esc(p.last)}" placeholder="Last" aria-label="Player ${i + 1} last name"></td>
      <td><input data-rk="num" value="${esc(p.num)}" type="number" inputmode="numeric" min="0" max="99" placeholder="Jersey #" aria-label="Player ${i + 1} jersey number"></td>
      <td><select data-rk="cls" aria-label="Player ${i + 1} classification"><option value="">Choose…</option>${CLASSES.map(c => `<option${c === p.cls ? " selected" : ""}>${c}</option>`).join("")}</select></td>
      <td><input data-rk="origin" value="${esc(p.origin)}" placeholder="Province/region of origin" aria-label="Player ${i + 1} province or region of origin"></td>
      <td><input data-rk="yob" value="${esc(p.yob)}" type="number" inputmode="numeric" min="1940" max="${YEAR}" placeholder="Birth year" aria-label="Player ${i + 1} year of birth"></td>
      <td><input data-rk="pob" value="${esc(p.pob || "")}" placeholder="City, country" aria-label="Player ${i + 1} place of birth"></td>
      <td><button type="button" class="r-del" data-rdel="${i}" title="Remove player" aria-label="Remove player ${i + 1}">✕</button></td></tr>`).join("");
    return `<div class="field full">
      <p class="reg-help" style="margin:0 0 10px">Add every player on your roster (${S.rosterMin} to ${S.rosterMax} players). Full legal names, please. Players may be asked for ID.</p>
      <div class="roster-wrap"><table class="roster"><thead><tr><th></th><th>First name *</th><th>Last name *</th><th>Jersey #</th><th>Classification *</th><th>Province/region of origin</th><th>Year of birth *</th><th>Place of birth *</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="roster-foot"><button type="button" class="btn btn-ghost-dark" data-radd${st.roster.length >= S.rosterMax ? " disabled" : ""}>＋ Add player</button><span id="roster-sum">${rosterSummary()}</span></div>
    </div>`;
  }

  /* ---------- Form ---------- */
  function render() {
    renderPicker();
    const f = FORMS[key], box = $("#reg-form-box");
    if (S.status !== "open") {
      $("#reg-picker").hidden = true;
      box.innerHTML = `<div class="reg-success"><div class="reg-tick" style="background:var(--ink)">🔒</div><h2>${S.status === "notyet" ? "Registration opens soon" : "Registration is closed"}</h2>
        <p>${esc(S.closedMsg)}</p><p>Questions? Email <a href="mailto:${esc(S.email)}">${esc(S.email)}</a>.</p></div>`;
      return;
    }
    if (!S.open[key]) {
      box.innerHTML = `<h2>${esc(f.title)}</h2><div class="reg-closed">This form is closed right now. Questions? Email <a href="mailto:${esc(S.email)}">${esc(S.email)}</a>.</div>`;
      return;
    }
    if (st.done) {
      box.innerHTML = `<div class="reg-success"><div class="reg-tick">✓</div><h2>Thanks! You're in.</h2>
        <p>${esc(st.done.msg)}</p>${st.done.id ? `<p class="reg-ref">Reference: <b>${esc(st.done.id)}</b></p>` : ""}
        <button type="button" class="btn btn-red" data-again>Submit another</button></div>`;
      return;
    }
    const steps = f.steps, step = steps[st.step], multi = steps.length > 1, last = st.step === steps.length - 1;
    const bar = multi ? `<ol class="reg-steps">${steps.map((s, i) => `<li class="${i === st.step ? "on" : i < st.step ? "done" : ""}"><span>${i < st.step ? "✓" : i + 1}</span>${esc(s.title)}</li>`).join("")}</ol>` : "";
    const body = step.roster ? rosterHtml() : step.fields.filter(visible).map(fieldHtml).join("");
    box.innerHTML = `
      <div class="eyebrow" style="color:var(--red);margin-bottom:6px">${esc(S.season)}</div>
      <h2 style="font-size:36px;margin-bottom:6px">${esc(f.title)}</h2>
      <p class="reg-intro">${esc(f.intro.replace("{season}", S.season))}</p>
      ${feeBanner()}
      ${bar}
      <form id="reg-form" novalidate>
        ${multi ? `<h3 class="reg-step-title">${esc(step.title)}</h3>` : ""}
        <div class="reg-errors" id="reg-errors" role="alert"${st.err ? "" : " hidden"}>${esc(st.err)}</div>
        <div class="form-grid">${body}</div>
        <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="reg-nav">
          ${st.step > 0 ? `<button type="button" class="btn btn-ghost-dark" data-back>← Back</button>` : ""}
          <button type="submit" class="btn btn-red"${st.sending ? " disabled" : ""}>${st.sending ? "Sending…" : last ? esc(f.button) : "Next →"}</button>
        </div>
        <p class="form-note" style="margin:14px 0 0"><span class="req">*</span> Required</p>
      </form>`;
  }

  function feeBanner() {
    const fs = currentFees(FEE_FOR[key]);
    if (!fs.length) return "";
    return `<div class="reg-fee">${fs.map(x => `<div><b>${esc(money(x.amount))}</b> <span>${esc(x.label)}${feeWhen(x) ? ` · ${esc(feeWhen(x))}` : ""}</span></div>`).join("")}</div>`;
  }
  function renderFees() {
    const el = document.getElementById("reg-fees"); if (!el) return;
    const fs = allFees().filter(x => ["active", "upcoming"].includes(feeState(x)))
      .sort((a, b) => (a.for || "").localeCompare(b.for || "") || (a.start || "").localeCompare(b.start || ""));
    el.innerHTML = fs.map(x => { const up = feeState(x) === "upcoming", w = feeWhen(x), sub = [x.note, w].filter(Boolean).join(" · ");
      return `<li class="${up ? "fee-upcoming" : ""}"><span>${esc(x.label)}${sub ? `<br><small style="color:var(--muted)">${esc(sub)}</small>` : ""}</span><b>${esc(money(x.amount))}</b></li>`; }).join("")
      || `<li><span style="color:var(--muted)">Fees will be posted soon.</span></li>`;
  }

  /* ---------- Validation ---------- */
  function showErrors(list, els) {
    $$("#reg-form .invalid").forEach(x => x.classList.remove("invalid"));
    els.forEach(x => x && x.classList.add("invalid"));
    st.err = list.length ? list[0] : "";
    const box = $("#reg-errors");
    box.hidden = !list.length;
    box.innerHTML = list.length > 1 ? `<b>Please fix these:</b><ul>${list.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : esc(list[0] || "");
    if (list.length) (els.find(Boolean) || box).scrollIntoView({ behavior: "smooth", block: "center" });
  }
  const emailOk = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  const yearOk = y => /^\d{4}$/.test(String(y)) && +y >= 1940 && +y <= YEAR;

  function validateStep() {
    const f = FORMS[key], step = f.steps[st.step], errs = [], bad = [];
    if (step.roster) {
      const rows = st.roster.map((p, i) => ({ p, i })).filter(x => filled(x.p));
      if (rows.length < S.rosterMin) errs.push(`Add at least ${S.rosterMin} players (you have ${rows.length}).`);
      if (rows.length > S.rosterMax) errs.push(`A roster can have at most ${S.rosterMax} players.`);
      const seen = {};
      rows.forEach(({ p, i }) => {
        const tr = $(`tr[data-r="${i}"]`), cell = k => tr && tr.querySelector(`[data-rk="${k}"]`);
        const miss = [];
        if (!p.first.trim()) { miss.push("first name"); bad.push(cell("first")); }
        if (!p.last.trim()) { miss.push("last name"); bad.push(cell("last")); }
        if (!p.cls) { miss.push("classification"); bad.push(cell("cls")); }
        if (!yearOk(p.yob)) { miss.push("year of birth"); bad.push(cell("yob")); }
        if (!String(p.pob || "").trim()) { miss.push("place of birth"); bad.push(cell("pob")); }
        if (miss.length) errs.push(`Player ${i + 1}: add ${miss.join(", ")}.`);
        if (String(p.num).trim() !== "") {
          if (seen[p.num] !== undefined) { errs.push(`Players ${seen[p.num] + 1} and ${i + 1} both wear #${p.num}.`); bad.push(cell("num")); }
          else seen[p.num] = i;
        }
      });
    } else {
      step.fields.filter(visible).forEach(fd => {
        if (!fd.k) return;
        const v = st.v[fd.k], el = $(`[data-field="${fd.k}"] input, [data-field="${fd.k}"] select`);
        if (fd.type === "name") {
          const n = v || {};
          if (fd.req && (!(n.first || "").trim() || !(n.last || "").trim())) { errs.push(`${fd.label}: enter a first and last name.`); bad.push(...$$(`[data-field="${fd.k}"] input`).filter(x => !x.value.trim())); }
          return;
        }
        if (fd.type === "check") { if (fd.req && !v) { errs.push(`Please tick: "${fd.label}"`); bad.push(el); } return; }
        const s = String(v || "").trim();
        if (fd.req && !s) { errs.push(`${fd.label} is required.`); bad.push(el); return; }
        if (s && fd.type === "email" && !emailOk(s)) { errs.push(`${fd.label}: that email address doesn't look right.`); bad.push(el); }
        if (s && fd.type === "year" && !yearOk(s)) { errs.push(`${fd.label}: enter a 4-digit year.`); bad.push(el); }
        if (s && fd.type === "tel" && s.replace(/\D/g, "").length < 7) { errs.push(`${fd.label}: enter a full phone number.`); bad.push(el); }
      });
      if (!errs.length && st.step === f.steps.length - 1 && f.check) { const m = f.check(st.v, st.roster.filter(filled)); if (m) errs.push(m); }
    }
    showErrors(errs, bad);
    return !errs.length;
  }

  /* ---------- Submit ---------- */
  function payload() {
    const f = FORMS[key], data = [];
    f.steps.forEach(s => (s.fields || []).forEach(fd => {
      if (!fd.k) return;
      if (!visible(fd)) return;
      const v = st.v[fd.k];
      data.push([fd.col || fd.label, fd.type === "name" ? nameStr(v) : fd.type === "check" ? (v ? "Yes" : "No") : String(v || "").trim()]);
    }));
    if (key !== "interest") { const fs = currentFees(FEE_FOR[key]); if (fs.length) data.push(["Fee at sign-up", fs.map(x => `${money(x.amount)} (${x.label})`).join("; ")]); }
    const roster = key === "team" ? st.roster.filter(filled).map(p => ({ name: nameStr(p), num: String(p.num).trim(), cls: p.cls, origin: p.origin.trim(), yob: String(p.yob).trim(), pob: String(p.pob || "").trim() })) : null;
    return { form: key, formTitle: f.title, season: S.season, data, roster };
  }
  const asText = p => p.data.map(([k, v]) => `${k}: ${v}`).join("\n") +
    (p.roster ? `\n\nROSTER (${p.roster.length} players)\n` + p.roster.map((r, i) => `${i + 1}. ${r.name}${r.num ? " #" + r.num : ""} · ${r.cls} · ${r.origin || "-"} · born ${r.yob}${r.pob ? " in " + r.pob : ""}`).join("\n") : "");

  async function send() {
    const p = payload();
    if ($("#reg-form .hp").value) { st.done = { msg: "Your submission was received." }; return render(); }
    st.sending = true; render();
    try {
      if (S.endpoint) {
        const res = await fetch(S.endpoint, { method: "POST", body: JSON.stringify(p) }); // plain-text body: no CORS preflight
        const j = await res.json();
        if (!j.ok) throw new Error(j.error || "error");
        st.done = { id: j.id, msg: "We received your submission. A league organizer will be in touch soon." };
      } else if (S.formspree) {
        const body = { _subject: `${p.formTitle} — ${p.data[0][1]}`, form: p.formTitle, season: p.season };
        p.data.forEach(([k, v]) => body[k] = v);
        if (p.roster) body.Roster = asText({ data: [], roster: p.roster }).trim();
        const res = await fetch(S.formspree, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", Accept: "application/json" } });
        if (!res.ok) throw new Error();
        st.done = { msg: "We received your submission. A league organizer will be in touch soon." };
      } else {
        location.href = `mailto:${S.email}?subject=${encodeURIComponent(`${p.formTitle} — ${p.data[0][1]}`)}&body=${encodeURIComponent(asText(p))}`;
        st.done = { msg: "Your email app should open with everything filled in. Just press send to finish." };
      }
      clearDraft();
    } catch (e) {
      st.err = `Sorry, something went wrong sending your form. Please try again, or email ${S.email}.`;
    }
    st.sending = false; render();
  }

  /* ---------- Events ---------- */
  app.addEventListener("input", e => {
    const el = e.target;
    if (el.dataset.rk) {
      const i = +el.closest("tr").dataset.r;
      st.roster[i][el.dataset.rk] = el.value;
      $("#roster-sum").innerHTML = rosterSummary();
    } else if (el.dataset.k) {
      const k = el.dataset.k;
      if (el.dataset.part) st.v[k] = { ...(st.v[k] || {}), [el.dataset.part]: el.value };
      else st.v[k] = el.type === "checkbox" ? el.checked : el.value;
    } else return;
    el.classList.remove("invalid");
    saveDraft();
  });
  app.addEventListener("change", e => {
    if (e.target.dataset.k === "division") { st.v.division = e.target.value; saveDraft(); }
  });
  app.addEventListener("click", e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.pick) { key = t.dataset.pick; st = freshState(key); history.replaceState(null, "", "?form=" + key); render(); $("#reg-form-box").scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (t.hasAttribute("data-radd")) { if (st.roster.length < S.rosterMax) { st.roster.push(blankPlayer()); render(); const r = $$("tr[data-r]").pop(); r && r.querySelector("input").focus(); } }
    else if (t.dataset.rdel !== undefined) {
      const i = +t.dataset.rdel;
      if (filled(st.roster[i]) && !confirm(`Remove player ${i + 1} (${nameStr(st.roster[i]) || "unnamed"})?`)) return;
      st.roster.splice(i, 1); if (!st.roster.length) st.roster.push(blankPlayer()); saveDraft(); render();
    }
    else if (t.hasAttribute("data-back")) { st.step--; st.err = ""; render(); $("#reg-form-box").scrollIntoView({ block: "start" }); }
    else if (t.hasAttribute("data-again")) { st = freshState(key); render(); }
  });
  app.addEventListener("submit", e => {
    e.preventDefault();
    if (!validateStep()) return;
    st.err = "";
    if (st.step < FORMS[key].steps.length - 1) { st.step++; render(); $("#reg-form-box").scrollIntoView({ behavior: "smooth", block: "start" }); }
    else send();
  });

  st = freshState(key);
  render();
  renderFees();
})();
