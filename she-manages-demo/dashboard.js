// She Manages dashboard
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(t) { var el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("show"); }, 3200); }
  var hasChrome = !!(window.chrome && chrome.storage && chrome.storage.local);
  var SM = { comms: [], cur: "", data: {}, welcomed: {}, celebrated: {}, pts: {}, contests: {}, tab: "welcome" };
  var removeAsk = null, refRange = "month";

  function save() { if (hasChrome) chrome.storage.local.set({ sm: SM }); syncSoon(); }
  // Safety net: your own setup (not member lists, those re-read from Skool) is also saved to Chrome sync,
  // so it comes back on its own if She Manages is ever removed and added again on this Google account.
  var KEEP = ["comms", "cur", "welcomed", "celebrated", "pts", "contests", "perks", "goals", "notepad", "top3", "wheelUrl", "sounds", "notify", "autoOff", "home", "homeV", "homeRange", "startHidden", "seenVer", "alertsSeen", "alertsSeenBy", "togetherView", "badgeSeenAt", "upAt", "backupAt", "notes", "rems"];
  var syncT = null, restored = false;
  function syncSoon() { if (!hasChrome || !chrome.storage.sync) return; clearTimeout(syncT); syncT = setTimeout(syncNow, 4000); }
  function syncNow() {
    try {
      var keep = { at: Date.now() }; KEEP.forEach(function (k) { if (SM[k] !== undefined) keep[k] = SM[k]; });
      var str = JSON.stringify(keep), parts = {}, n = 0;
      for (var i = 0; i < str.length; i += 7000) { parts["smb" + n] = str.slice(i, i + 7000); n++; }
      if (str.length > 95000) return;   // too big for Chrome sync; the Back up file still works
      parts.smbN = n;
      chrome.storage.sync.get("smbN").then(function (o) {
        var old = o.smbN || 0, drop = []; for (var j = n; j < old; j++) drop.push("smb" + j);
        return chrome.storage.sync.set(parts).then(function () { if (drop.length) return chrome.storage.sync.remove(drop); });
      }).catch(function () {});
    } catch (e) {}
  }
  function restoreFromSync() {
    if (!hasChrome || !chrome.storage.sync) return Promise.resolve(false);
    return chrome.storage.sync.get(null).then(function (o) {
      if (!o || !o.smbN) return false;
      var str = ""; for (var i = 0; i < o.smbN; i++) str += o["smb" + i] || "";
      var b = JSON.parse(str); if (!b || !b.comms || !b.comms.length) return false;
      KEEP.forEach(function (k) { if (b[k] !== undefined) SM[k] = b[k]; });
      chrome.storage.local.set({ sm: SM }); restored = true; return true;
    }).catch(function () { return false; });
  }
  function load() {
    if (!hasChrome) return Promise.resolve();
    return chrome.storage.local.get("sm").then(function (o) {
      if (o && o.sm) SM = Object.assign(SM, o.sm);
      if (!SM.comms || !SM.comms.length) return restoreFromSync();
    });
  }

  function D() { return SM.data[SM.cur] || null; }
  function bag(k) { SM[k][SM.cur] = SM[k][SM.cur] || {}; return SM[k][SM.cur]; }
  function full(m) { return (m.first + " " + m.last).trim() || m.handle; }
  function isStaff(m) { return m.role === "owner" || m.role === "admin" || m.role === "group-admin"; }
  function ago(iso) {
    if (!iso) return "";
    var d = (Date.now() - new Date(iso).getTime()) / 86400000;
    if (d < 1) { var h = Math.round(d * 24); return h <= 1 ? "just now" : h + " hours ago"; }
    d = Math.floor(d); return d === 1 ? "yesterday" : d + " days ago";
  }
  function pic(m) { return m && m.pic ? '<img src="' + esc(m.pic) + '" alt="">' : '<div class="ph">' + esc(((m && m.first) || "?").charAt(0)) + "</div>"; }
  function profile(m) { return "https://www.skool.com/@" + encodeURIComponent(m.handle) + "?g=" + encodeURIComponent(SM.cur); }
  function tierTag(m) { return m.paid ? '<span class="tag ' + esc(m.tier) + '">' + esc(m.tier === "vip" ? "VIP" : m.tier.charAt(0).toUpperCase() + m.tier.slice(1)) + "</span>" : ""; }
  var CHECK = "She Manages pulls these numbers from Skool. If Skool changes how it shares them, or a read gets cut off, something might be missing or off. Your Skool Payouts page and your bank are always the final word, so check there before you count on an amount.";
  function skoolNote(lead) { return '<p class="meta moneynote">ⓘ ' + (lead ? lead + " " : "") + CHECK + "</p>"; }
  function money(c) { c = Number(c || 0) / 100; return "$" + c.toLocaleString(undefined, { minimumFractionDigits: c % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function byId() { var o = {}; ((D() || {}).members || []).forEach(function (m) { o[m.id] = m; }); return o; }

  // ---------- Welcome ----------
  function welcomeState(m) {
    var man = bag("welcomed")[m.id];
    if (man === true) return "manual";
    var t = (D().mentions || {})[m.id];
    if (man !== false && t && t >= (m.joined || "")) return "tagged";
    return "";
  }
  // Free, Premium and VIP filter chips for the Welcome and Upgrades lists
  var wF = "all", uF = "all";
  function tierOf(m) { return m.tier === "vip" ? "vip" : m.tier === "premium" ? "premium" : "free"; }
  function tierChips(list, cur, attr) {
    var cnt = { all: list.length, free: 0, premium: 0, vip: 0 }; list.forEach(function (m) { cnt[tierOf(m)]++; });
    var L = { all: "All", free: "Free", premium: "Premium", vip: "VIP" };
    return '<div class="mfilters" style="margin-top:0">' + ["all", "free", "premium", "vip"].filter(function (k) { return k === "all" || cnt[k] || cur === k; }).map(function (k) {
      return '<button type="button" class="chip' + (cur === k ? " on" : "") + '" ' + attr + '="' + k + '">' + L[k] + " <small>" + cnt[k] + "</small></button>"; }).join("") + "</div>";
  }
  function renderWelcome() {
    var d = D(), box = $("welcomeList");
    if (!d) { box.innerHTML = emptyNoData(); $("cWelcome").textContent = ""; return; }
    var days = Number($("welcomeDays").value || 14), cut = Date.now() - days * 86400000, ids = byId();
    var list = d.members.filter(function (m) { return !isStaff(m) && new Date(m.joined).getTime() >= cut; })
      .sort(function (a, b) { return a.joined < b.joined ? 1 : -1; });
    $("cWelcome").textContent = list.filter(function (m) { return !welcomeState(m); }).length || "";
    var chips = tierChips(list, wF, "data-wf");
    if (wF !== "all") list = list.filter(function (m) { return tierOf(m) === wF; });
    var todo = list.filter(function (m) { return !welcomeState(m); }), done = list.filter(function (m) { return welcomeState(m); });
    function row(m) {
      var st = welcomeState(m), ref = m.ref && ids[m.ref] ? " · Invited by " + esc(full(ids[m.ref])) : "";
      return '<div class="person">' + pic(m) + "<div>" +
        '<div class="nm"><a href="' + esc(profile(m)) + '" target="_blank" rel="noopener">' + esc(full(m)) + "</a>" + (st ? '<span class="tag done">' + (st === "tagged" ? "Tagged in a post" : "Welcomed") + "</span>" : '<span class="tag new">New</span>') + tierTag(m) + "</div>" +
        '<div class="meta">Joined ' + esc(ago(m.joined)) + ref + "</div></div>" +
        '<div class="acts"><a class="btn small ghost" href="' + esc(profile(m)) + '" target="_blank" rel="noopener">Profile</a>' +
        (st ? '<button class="btn small ghost" data-w="undo" data-id="' + esc(m.id) + '">Not yet? Undo</button>' : '<button class="btn small primary" data-w="done" data-id="' + esc(m.id) + '">Mark as welcomed</button>') +
        "</div></div>";
    }
    renderWelcome.todo = todo;
    box.innerHTML = chips + (todo.length ? (todo.length > 3 ? '<div class="row" style="margin:0 0 10px"><button class="btn small gold" data-w="all">I already welcomed all of these</button></div>' : "") + '<div class="plist">' + todo.map(row).join("") + "</div>" : '<div class="empty">✦ Everyone who joined in the last ' + days + " days has been welcomed.</div>") +
      (done.length ? '<details class="fold"' + (renderWelcome.open ? " open" : "") + '><summary>✓ Welcomed (' + done.length + ")</summary>" + '<div class="plist">' + done.map(row).join("") + "</div>" + "</details>" : "");
  }
  $("welcomeList").addEventListener("click", function (e) {
    var f = e.target.closest("[data-wf]"); if (f) { wF = f.getAttribute("data-wf"); renderWelcome(); return; }
    var b = e.target.closest("[data-w]"); if (!b) return;
    var id = b.getAttribute("data-id"), w = bag("welcomed");
    var act = b.getAttribute("data-w");
    if (act === "all") { (renderWelcome.todo || []).forEach(function (m) { w[m.id] = true; }); toast("All marked as welcomed ✦"); }
    else if (act === "done") { w[id] = true; toast("Marked as welcomed ✦"); } else { w[id] = false; }
    save(); renderWelcome();
  });
  $("welcomeList").addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("fold")) renderWelcome.open = e.target.open; }, true);
  $("welcomeDays").addEventListener("change", renderWelcome);

  // ---------- Upgrades ----------
  // Start of her current billing period. Skool moves the period forward when a renewal is due,
  // even if that charge hasn't gone through yet, so we remember the first one we saw and keep it.
  function periodStart(m) {
    if (!m.periodEnd) return null;
    var d = new Date(m.periodEnd);
    if (m.interval === "year") d.setFullYear(d.getFullYear() - 1); else d.setMonth(d.getMonth() - 1);
    return d.toISOString();
  }
  function upgradedAt(m) {
    var c = periodStart(m); if (!c) return null;
    SM.upAt = SM.upAt || {}; var b = SM.upAt[SM.cur] = SM.upAt[SM.cur] || {};
    if (!m.paid) { if (b[m.id]) { delete b[m.id]; upAtDirty = true; } return c; }
    if (b[m.id] && b[m.id] < c) return b[m.id];
    if (m.paid && !b[m.id]) { b[m.id] = c; upAtDirty = true; }
    return c;
  }
  var upAtDirty = false;
  // Celebrated by hand, or tagged in a post after they upgraded
  function celebrated(m) {
    if (bag("celebrated")[m.id]) return true;
    var t = ((D() || {}).mentions || {})[m.id], u = upgradedAt(m);
    if (t && u && t >= u) return true;
    // Came in already paid? Welcoming her counts as celebrating her
    if (joinedPaid(m) && welcomeState(m)) return true;
    return false;
  }
  // Only upgrades from the last 30 days count as new. Older yearly members aren't "new upgrades".
  function recentUp(m) { var u = upgradedAt(m) || m.joined; return !!u && Date.now() - new Date(u).getTime() < 30 * 86400000; }
  // Paid right when she joined (not someone who joined free and upgraded a day later)
  function joinedPaid(m) { var u = upgradedAt(m); return !!(u && m.joined && new Date(u).getTime() - new Date(m.joined).getTime() < 2 * 3600000); }
  function renderUpgrades() {
    var d = D(), box = $("upgradeList");
    if (!d) { box.innerHTML = emptyNoData(); $("cUpgrades").textContent = ""; return; }
    var c = bag("celebrated");
    var list = d.members.filter(function (m) { return !isStaff(m) && m.firstPay && recentUp(m); })
      .sort(function (a, b) { return (upgradedAt(a) || a.joined) < (upgradedAt(b) || b.joined) ? 1 : -1; });
    if (upAtDirty) { upAtDirty = false; save(); }
    $("cUpgrades").textContent = list.filter(function (m) { return !celebrated(m); }).length || "";
    var chips = tierChips(list, uF, "data-uf");
    if (uF !== "all") list = list.filter(function (m) { return tierOf(m) === uF; });
    var todo = list.filter(function (m) { return !celebrated(m); }), done = list.filter(function (m) { return celebrated(m); });
    function row(m) {
      var price = m.amount ? money(m.amount) + (m.interval === "year" ? " a year" : m.interval === "month" ? " a month" : "") : (m.interval === "year" ? "Yearly" : "Monthly");
      return '<div class="person">' + pic(m) + "<div>" +
        '<div class="nm"><a href="' + esc(profile(m)) + '" target="_blank" rel="noopener">' + esc(full(m)) + "</a>" + tierTag(m) + (celebrated(m) ? '<span class="tag done">' + (c[m.id] ? "Celebrated" : joinedPaid(m) && welcomeState(m) ? "Welcomed" : "Tagged in a post") + "</span>" : "") + "</div>" +
        '<div class="meta">' + esc(price) + (joinedPaid(m) ? " · Joined as " + (m.tier === "vip" ? "VIP" : "Premium") + " " + esc(ago(m.joined)) : " · Upgraded " + esc(ago(upgradedAt(m) || m.joined))) + "</div></div>" +
        '<div class="acts"><a class="btn small ghost" href="' + esc(profile(m)) + '" target="_blank" rel="noopener">Profile</a>' +
        (c[m.id] ? '<button class="btn small ghost" data-u="undo" data-id="' + esc(m.id) + '">Undo</button>' : '<button class="btn small primary" data-u="done" data-id="' + esc(m.id) + '">Mark celebrated</button>') +
        "</div></div>";
    }
    box.innerHTML = chips + (todo.length ? (todo.length > 3 ? '<div class="row" style="margin:0 0 10px"><button class="btn small gold" data-u="all">Already celebrated all of these</button></div>' : "") + '<div class="plist">' + todo.map(row).join("") + "</div>"
      : '<div class="empty">✦ Every new upgrade has been celebrated.</div>') +
      (done.length ? '<details class="fold"' + (renderUpgrades.open ? " open" : "") + '><summary>✓ Celebrated (' + done.length + ")</summary>" + '<div class="plist">' + done.map(row).join("") + "</div>" + "</details>" : "");
    renderUpgrades.todo = todo;
  }
  $("upgradeList").addEventListener("click", function (e) {
    var f = e.target.closest("[data-uf]"); if (f) { uF = f.getAttribute("data-uf"); renderUpgrades(); return; }
    var b = e.target.closest("[data-u]"); if (!b) return;
    var c = bag("celebrated"), a = b.getAttribute("data-u");
    if (a === "all") { (renderUpgrades.todo || []).forEach(function (m) { c[m.id] = true; }); toast("All marked as celebrated"); }
    else if (a === "done") { c[b.getAttribute("data-id")] = true; toast("Celebrated ✦"); }
    else delete c[b.getAttribute("data-id")];
    save(); renderUpgrades();
  });
  $("upgradeList").addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("fold")) renderUpgrades.open = e.target.open; }, true);


  // ---------- Members: look anyone up, keep notes, give a perk, set a reminder ----------
  function notes() { SM.notes = SM.notes || {}; SM.notes[SM.cur] = SM.notes[SM.cur] || {}; return SM.notes[SM.cur]; }
  function rems() { SM.rems = SM.rems || {}; SM.rems[SM.cur] = SM.rems[SM.cur] || []; return SM.rems[SM.cur]; }
  var memF = "all", memQ = "", memSort = "new", memOpen = null, memShow = 40, memExp = {};
  function memKind(m) { if (m.paid && m.trial) return "trial"; if (m.paid) return m.tier === "vip" ? "vip" : "premium"; if (m.comp) return "comp"; return "free"; }
  var MK = { all: "All", vip: "VIP", premium: "Premium", free: "Free", trial: "On a trial", comp: "Free access" };
  function renderMembers() {
    var box = $("memBox"); if (!box) return;
    var d = D(); if (!d) { box.innerHTML = emptyNoData(); return; }
    var people = d.members.filter(function (m) { return !isStaff(m); }), inv = {};
    people.forEach(function (m) { if (m.ref) inv[m.ref] = (inv[m.ref] || 0) + 1; });
    var cnt = { all: people.length }; people.forEach(function (m) { var k = memKind(m); cnt[k] = (cnt[k] || 0) + 1; });
    var q = norm(memQ), list = people.filter(function (m) { return (memF === "all" || memKind(m) === memF) && (!q || norm(full(m) + " " + (m.handle || "")).indexOf(q) >= 0); });
    list.sort(function (a, b) {
      if (memSort === "invites") return (inv[b.id] || 0) - (inv[a.id] || 0);
      if (memSort === "active") return (b.lastOn || "") < (a.lastOn || "") ? -1 : 1;
      if (memSort === "az") return full(a) < full(b) ? -1 : 1;
      return (b.joined || "") < (a.joined || "") ? -1 : 1;
    });
    var nt = notes(), rl = rems(), pk = P(), pm = {};
    perkCards(d).forEach(function (c) {
      c.todo.forEach(function (r) { (pm[r.id] = pm[r.id] || { todo: [], done: [] }).todo.push({ n: prettyPerk(c.name), why: r.why }); });
      c.done.forEach(function (r) { (pm[r.id] = pm[r.id] || { todo: [], done: [] }).done.push({ n: prettyPerk(c.name), why: r.why, t: r.t }); });
    });
    var head = '<div class="card intro"><h2>Members</h2><p>Look anyone up. Keep a private note, give a perk, or set a reminder to reach out.</p>' +
      '<div class="mfilters">' + Object.keys(MK).filter(function (k) { return k === "all" || cnt[k]; }).map(function (k) { return '<button type="button" class="chip' + (memF === k ? " on" : "") + '" data-mf="' + k + '">' + MK[k] + " <small>" + (cnt[k] || 0) + "</small></button>"; }).join("") + "</div>" +
      '<div class="mbar"><input type="search" id="memQ" placeholder="Search by name" value="' + esc(memQ) + '"><label>Sort <select id="memSort">' + [["new", "Newest"], ["active", "Most active"], ["invites", "Most invites"], ["az", "A to Z"]].map(function (o) { return '<option value="' + o[0] + '"' + (memSort === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label></div>" +
      '<p class="meta">Notes and reminders stay on this computer and come with your backups.</p></div>';
    if (!list.length) { box.innerHTML = head + '<div class="empty">Nobody matches that. Try another name or filter.</div>'; return; }
    var body = '<div class="mgrid">' + list.slice(0, memShow).map(function (m) {
      var k = memKind(m), my = nt[m.id] || [], open = memOpen && memOpen.id === m.id ? memOpen.kind : "", mr = rl.filter(function (r) { return r.mid === m.id && !r.done; });
      var h = '<div class="mcard2"><div class="mtop">' + pic(m) + '<div class="mbwho"><a class="nm" href="' + esc(profile(m)) + '" target="_blank" rel="noopener">' + esc(full(m)) + "</a>" +
        '<div class="mtags"><span class="mtag ' + k + '">' + MK[k] + (k === "vip" || k === "premium" ? (m.interval === "year" ? " · yearly" : " · monthly") : "") + "</span>" +
        '<span class="mlevel">Level ' + (m.lv || 1) + (lvName(d, m.lv || 1).indexOf("Level") === 0 ? "" : " · " + esc(lvName(d, m.lv || 1))) + "</span></div></div></div>" +
        '<div class="mfacts">Joined ' + esc(ago(m.joined)) + (m.lastOn ? " · Active " + esc(ago(m.lastOn)) : "") + (inv[m.id] ? " · Invited " + inv[m.id] : "") + "</div>";
      var mp = pm[m.id] || { todo: [], done: [] };
      var ans = m.ans || [];
      if (my.length || mr.length || mp.todo.length || mp.done.length || ans.length) {
        var sumBits = [];
        if (mp.todo.length) sumBits.push('<span class="pwait">🎁 ' + mp.todo.length + " waiting</span>");
        if (mp.done.length) sumBits.push("🎁 " + mp.done.length + " given");
        if (my.length) sumBits.push("📝 " + my.length + (my.length === 1 ? " note" : " notes")); if (mr.length) sumBits.push("⏰ " + mr.length + (mr.length === 1 ? " reminder" : " reminders"));
        if (ans.length) sumBits.push("💬 Sign-up answers");
        h += '<details class="mfold" data-id="' + esc(m.id) + '"' + (memExp[m.id] ? " open" : "") + '><summary><span class="msum">' + sumBits.join(" · ") + "</span></summary>";
        if (mp.todo.length || mp.done.length) h += '<div class="mperks">' + mp.todo.map(function (x) { return '<p class="wait"><span>🎁 <b>' + esc(x.n) + "</b> · waiting</span><small>" + esc(x.why || "") + "</small></p>"; }).join("") +
          mp.done.map(function (x) { return '<p class="given"><span>✓ <b>' + esc(x.n) + "</b> · given" + (x.t ? " " + esc(new Date(x.t).toLocaleDateString(undefined, { month: "short", day: "numeric" })) : "") + "</span><small>" + esc(x.why || "") + "</small></p>"; }).join("") + "</div>";
        if (ans.length) h += '<div class="mans"><h5>When she joined</h5>' + ans.map(function (x) { return "<p><b>" + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></p>"; }).join("") + "</div>";
        if (my.length) h += '<div class="mnotes">' + my.map(function (n, i) { return '<p><span>' + esc(n.text) + '</span><small>' + esc(new Date(n.t).toLocaleDateString(undefined, { month: "short", day: "numeric" })) + ' <button type="button" class="linkbtn" data-ma="editnote" data-id="' + esc(m.id) + '" data-i="' + i + '">edit</button> · <button type="button" class="linkbtn" data-ma="delnote" data-id="' + esc(m.id) + '" data-i="' + i + '">remove</button></small></p>'; }).join("") + "</div>";
        if (mr.length) h += '<div class="mrems">' + mr.map(function (r) { return "<p><span>⏰ " + esc(r.text) + (r.due ? " · " + esc(new Date(dayStart(r.due)).toLocaleDateString(undefined, { month: "short", day: "numeric" })) : "") + '</span><small><button type="button" class="linkbtn" data-ma="remdone" data-id="' + esc(m.id) + '" data-r="' + esc(r.id) + '">done</button> · <button type="button" class="linkbtn" data-ma="remedit" data-id="' + esc(m.id) + '" data-r="' + esc(r.id) + '">edit</button> · <button type="button" class="linkbtn" data-ma="remdel" data-id="' + esc(m.id) + '" data-r="' + esc(r.id) + '">remove</button></small></p>'; }).join("") + "</div>";
        h += "</details>";
      }
      var ed = memOpen && memOpen.id === m.id ? memOpen : {}, edNote = ed.i != null && my[ed.i] ? my[ed.i].text : "", edRem = ed.rid ? mr.find(function (r) { return r.id === ed.rid; }) : null;
      if (open === "note") h += '<div class="mform"><textarea id="mNote" rows="3" placeholder="Like: loves Human Design, asked about a 1:1 in March">' + esc(edNote) + '</textarea><div class="row"><button class="btn small primary" type="button" data-ma="savenote" data-id="' + esc(m.id) + '">' + (edNote ? "Save changes" : "Save note") + '</button><button class="btn small ghost" type="button" data-ma="cancel">Cancel</button></div></div>';
      else if (open === "perk") h += '<div class="mform">' + (pk.list.length ? '<select id="mPerk">' + pk.list.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(prettyPerk(p.name)) + "</option>"; }).join("") + '</select><input type="text" id="mWhy" placeholder="Why she deserves it (optional)"><div class="row"><button class="btn small primary" type="button" data-ma="saveperk" data-id="' + esc(m.id) + '">Give it</button><button class="btn small ghost" type="button" data-ma="cancel">Cancel</button></div><p class="meta">She shows up in Perks as waiting until you tap Mark as given.</p>' : '<p class="meta">You haven’t created any perks yet. <button type="button" class="linkbtn" data-ma="toperks">Create one in Perks</button></p>') + "</div>";
      else if (open === "rem") h += '<div class="mform"><input type="text" id="mRem" placeholder="Like: check in about her launch" value="' + esc(edRem ? edRem.text : "") + '"><label class="mdue">When <input type="date" id="mDue" value="' + (edRem ? esc(edRem.due || "") : ymd(Date.now())) + '"></label><div class="row"><button class="btn small primary" type="button" data-ma="saverem" data-id="' + esc(m.id) + '">' + (edRem ? "Save changes" : "Add to my to-do") + '</button><button class="btn small ghost" type="button" data-ma="cancel">Cancel</button></div></div>';
      else h += '<div class="macts"><button class="btn small ghost" type="button" data-ma="note" data-id="' + esc(m.id) + '">📝 Add a note</button><button class="btn small ghost" type="button" data-ma="perk" data-id="' + esc(m.id) + '">🎁 Give a perk</button><button class="btn small ghost" type="button" data-ma="rem" data-id="' + esc(m.id) + '">✅ Add to my to-do</button></div>';
      return h + "</div>";
    }).join("") + "</div>" + (list.length > memShow ? '<div class="row" style="justify-content:center;margin-top:14px"><button class="btn ghost" type="button" data-ma="more">Show more (' + (list.length - memShow) + " left)</button></div>" : "");
    box.innerHTML = head + body;
  }
  $("memBox").addEventListener("input", function (e) {
    if (e.target.id === "memQ") { memQ = e.target.value; memShow = 40; var pos = e.target.selectionStart; renderMembers(); var i = $("memQ"); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } }
  });
  $("memBox").addEventListener("toggle", function (e) { var t = e.target; if (t.classList && t.classList.contains("mfold")) memExp[t.getAttribute("data-id")] = t.open; }, true);
  $("memBox").addEventListener("change", function (e) { if (e.target.id === "memSort") { memSort = e.target.value; renderMembers(); } });
  $("memBox").addEventListener("click", function (e) {
    var f = e.target.closest("[data-mf]"); if (f) { memF = f.getAttribute("data-mf"); memShow = 40; memOpen = null; renderMembers(); return; }
    var b = e.target.closest("[data-ma]"); if (!b) return;
    var a = b.getAttribute("data-ma"), id = b.getAttribute("data-id"), d = D(), m = d && d.members.find(function (x) { return x.id === id; });
    if (a === "note" || a === "perk" || a === "rem") { memOpen = { id: id, kind: a }; renderMembers(); var fi = $(a === "note" ? "mNote" : a === "rem" ? "mRem" : "mWhy"); if (fi) fi.focus(); return; }
    if (a === "cancel") memOpen = null;
    else if (a === "more") memShow += 40;
    else if (a === "toperks") { memOpen = null; show("perks"); return; }
    else if (a === "editnote") { memOpen = { id: id, kind: "note", i: Number(b.getAttribute("data-i")) }; memExp[id] = true; renderMembers(); var en = $("mNote"); if (en) en.focus(); return; }
    else if (a === "remedit") { memOpen = { id: id, kind: "rem", rid: b.getAttribute("data-r") }; memExp[id] = true; renderMembers(); var er = $("mRem"); if (er) er.focus(); return; }
    else if (a === "remdone" || a === "remdel") {
      var rid = b.getAttribute("data-r");
      if (a === "remdone") { var rr = rems().find(function (x) { return x.id === rid; }); if (rr) rr.done = Date.now(); toast("Done ✦"); }
      else { SM.rems[SM.cur] = rems().filter(function (x) { return x.id !== rid; }); toast("Removed"); }
      save(); renderTodo(); renderToday();
    }
    else if (a === "savenote") {
      var t = (($("mNote") || {}).value || "").trim(); if (!t) { toast("Write your note first"); return; }
      var arrN = notes()[id] = notes()[id] || [];
      if (memOpen && memOpen.i != null && arrN[memOpen.i]) { arrN[memOpen.i].text = t; toast("Note updated ✦"); } else { arrN.push({ text: t, t: Date.now() }); toast("Note saved ✦"); }
      memOpen = null; memExp[id] = true; save();
    }
    else if (a === "delnote") { var arr = notes()[id] || []; arr.splice(Number(b.getAttribute("data-i")), 1); if (!arr.length) delete notes()[id]; save(); }
    else if (a === "saveperk") {
      var pid = ($("mPerk") || {}).value, pk = P(); if (!pid) return;
      var p = pk.list.find(function (x) { return x.id === pid; }); if (!p) return;
      p.extraTodo = p.extraTodo || []; p.extraTodo.push({ m: id, why: (($("mWhy") || {}).value || "").trim() || "Given by you", t: Date.now(), key: "h" + Date.now() });
      memOpen = null; memExp[id] = true; save(); renderPerks(); toast(prettyPerk(p.name) + " added for " + (m ? m.first || full(m) : "her") + " ✦");
    }
    else if (a === "saverem") {
      var rt = (($("mRem") || {}).value || "").trim(); if (!rt) { toast("Write what to do first"); return; }
      var exR = memOpen && memOpen.rid ? rems().find(function (x) { return x.id === memOpen.rid; }) : null;
      if (exR) { exR.text = rt; exR.due = ($("mDue") || {}).value || ""; }
      else rems().push({ id: "r" + Date.now(), mid: id, text: rt, due: ($("mDue") || {}).value || "", t: Date.now() });
      memOpen = null; memExp[id] = true; save(); renderTodo(); renderToday(); toast(exR ? "Reminder updated ✦" : "Added to your to-do ✦");
    }
    renderMembers();
  });

  // ---------- Perks: who earned what, who still needs it, who already got it ----------
  var TRIG = { vip: "Upgrades to VIP", premium: "Upgrades to Premium", yearly: "Goes yearly", level: "Reaches a level" };
  var perkForm = null, perkDel = null, perkOpen = {}, extraFor = null;
  function P() {
    SM.perks = SM.perks || {};
    var k = SM.cur || "";
    var p = SM.perks[k] = SM.perks[k] || {};
    if (!Array.isArray(p.list)) { p.list = []; p.given = {}; p.base = {}; }
    return p;
  }
  function lvName(d, n) { var l = ((d && d.levels) || []).find(function (x) { return x.n === n; }); return l ? l.name : "Level " + n; }
  function qualifies(t, m) {
    if (isStaff(m)) return false;
    if (t.trig === "level") return (m.lv || 1) >= t.lv;
    if (!m.paid || m.trial) return false;
    if (t.trig === "premium") return m.tier === "premium";
    if (t.trig === "vip") return m.tier === "vip";
    if (t.trig === "yearly") return m.interval === "year";
    return false;
  }
  function why(d, t) { return t.trig === "level" ? "Reached " + lvName(d, t.lv) : t.trig === "vip" ? "Went VIP" : t.trig === "premium" ? "Went Premium" : "Went yearly"; }
  function norm(s) { return String(s || "").trim().toLowerCase(); }
  // Everything, grouped by perk name: your perks plus giveaway rewards
  function perkCards(d) {
    var pk = P(), cards = {}, order = [];
    function card(name, link, own) {
      var k = norm(name);
      if (!cards[k]) { cards[k] = { key: k, name: name, link: link || "", own: own || null, todo: [], done: [] }; order.push(k); }
      if (own && !cards[k].own) { cards[k].own = own; cards[k].name = name; }
      if (link && !cards[k].link) cards[k].link = link;
      return cards[k];
    }
    pk.list.forEach(function (p) {
      var c = card(p.name, p.link, p), gv = pk.given[p.id] || [], gk = {}, gm = {}, seen = {};
      gv.forEach(function (g) { gk[g.key] = 1; gm[g.m] = 1; var m = d.members.find(function (x) { return x.id === g.m; }); c.done.push({ m: m, id: g.m, name: m ? full(m) : (g.n || "A past member"), why: g.why, t: g.t, src: "perk", pid: p.id, key: g.key }); });
      (p.triggers || []).forEach(function (t) {
        var base = (pk.base[p.id] || {})[t.id] || {};
        d.members.forEach(function (m) {
          var key = t.id + ":" + m.id;
          if (!qualifies(t, m) || base[m.id] || gk[key] || gm[m.id]) return;
          // One row per person, even if she qualifies more than one way
          if (seen[m.id]) { seen[m.id].why += " · " + why(d, t); return; }
          seen[m.id] = { m: m, id: m.id, name: full(m), why: why(d, t), src: "perk", pid: p.id, key: key }; c.todo.push(seen[m.id]);
        });
      });
      // Ones you gave by hand from Members
      (p.extraTodo || []).forEach(function (x) {
        if (gk[x.key]) return;
        var m = d.members.find(function (y) { return y.id === x.m; });
        c.todo.push({ m: m, id: x.m, name: m ? full(m) : "A past member", why: x.why, src: "perk", pid: p.id, key: x.key });
      });
    });
    // Giveaway rewards, straight from your giveaways
    contests().forEach(function (cx) {
      var b = cBoard(cx), given = cx.given || {};
      (cx.rewards || []).forEach(function (rw, ri) {
        if (!rw.gift) return;
        var c = card(rw.gift, "", null), unit = rw.by === "points" ? " points" : " referrals";
        reached(cx, b, rw).forEach(function (x) {
          var k = ri + ":" + x.who.id, row = { m: x.who, id: x.who.id, name: full(x.who), why: rw.need + unit + " in " + cx.name, src: "contest", cid: cx.id, key: k };
          if (given[k]) { row.t = typeof given[k] === "number" ? given[k] : 0; c.done.push(row); } else c.todo.push(row);
        });
      });
    });
    return order.map(function (k) { var c = cards[k]; c.done.sort(function (a, b) { return (b.t || 0) - (a.t || 0); }); return c; });
  }
  function personRow(r, done) {
    var m = r.m;
    return '<div class="person">' + (m ? pic(m) : '<div class="av">?</div>') + "<div>" +
      '<div class="nm">' + (m ? '<a href="' + esc(profile(m)) + '" target="_blank" rel="noopener">' + esc(r.name) + "</a>" : esc(r.name)) + "</div>" +
      '<div class="meta">' + esc(r.why) + (done && r.t ? " · Given " + esc(new Date(r.t).toLocaleDateString(undefined, { month: "short", day: "numeric" })) : "") + "</div></div>" +
      '<div class="acts">' + (done ? '<button class="btn small ghost" type="button" data-pk="undo" data-src="' + r.src + '" data-p="' + esc(r.pid || r.cid || "") + '" data-k="' + esc(r.key) + '">Undo</button>'
        : '<button class="btn small primary" type="button" data-pk="done" data-src="' + r.src + '" data-p="' + esc(r.pid || r.cid || "") + '" data-k="' + esc(r.key) + '" data-id="' + esc(r.id) + '" data-why="' + esc(r.why) + '">Mark as given</button>') + "</div></div>";
  }
  function prettyPerk(n) { n = String(n || "").replace(/^(a|an)\s+/i, ""); return n.charAt(0).toUpperCase() + n.slice(1); }
  function renderPerks() {
    var box = $("perkBox"); if (!box) return;
    var d = D();
    if (!d) { box.innerHTML = emptyNoData(); $("cPerks").textContent = ""; return; }
    var pk = P(), cards = perkCards(d), owe = cards.reduce(function (a, c) { return a + c.todo.length; }, 0);
    $("cPerks").textContent = owe || "";
    var html = '<div class="card intro"><div class="cardhead"><h2>Perks</h2>' + (perkForm ? "" : '<button class="btn gold small" type="button" data-pk="add">Add a perk</button>') + "</div>" +
      "<p>Who earned a perk, who still needs it, and who already got it. Tap a perk to see everyone.</p><p class=\"meta\">Rewards from your giveaways show up here on their own.</p></div>";
    if (perkForm) {
      var f = perkForm;
      html += '<div class="card"><div class="gform">' +
        '<label>The perk<input type="text" id="pName" value="' + esc(f.name || "") + '" placeholder="Like 48-hour spotlight"></label>' +
        '<label>Link (optional)<input type="url" id="pLink" value="' + esc(f.link || "") + '" placeholder="Like a classroom or form link"></label>' +
        '<div><b style="color:var(--deep)">Who gets it?</b>' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:600;margin-top:6px"><input type="checkbox" data-tr="hand"' + (f.hand ? " checked" : "") + "> Just because. I'll pick who gets it</label>" +
        ["vip", "premium", "yearly"].map(function (k) { return '<label style="display:flex;gap:8px;align-items:center;font-weight:500;margin-top:6px"><input type="checkbox" data-tr="' + k + '"' + (f.tr[k] ? " checked" : "") + "> " + esc(TRIG[k]) + "</label>"; }).join("") +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:500;margin-top:6px"><input type="checkbox" data-tr="level"' + (f.tr.level ? " checked" : "") + '> Reaches <select id="pLv" style="padding:6px 10px">' + [2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<option value="' + n + '"' + (Number(f.lv) === n ? " selected" : "") + ">" + esc(lvName(d, n)) + "</option>"; }).join("") + "</select></label>" +
        '<p class="meta" style="margin:6px 0 0">Giving it for giveaway referrals? When you add a reward in your giveaway, pick this perk from the list.</p></div>' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="pOld"' + (f.old ? " checked" : "") + "> " + (f.editId ? "For new choices above, also list people who already qualify today" : "Also list people who already qualify today") + "</label>" +
        '<div class="row"><button class="btn primary" type="button" data-pk="save">' + (f.editId ? "Save changes" : "Save perk") + '</button><button class="btn ghost" type="button" data-pk="cancel">Cancel</button></div></div></div>';
    }
    if (!cards.length && !perkForm) html += '<div class="empty">No perks yet. Add one, like a 48-hour spotlight for new VIPs.</div>';
    cards.forEach(function (c) {
      var open = !!perkOpen[c.key];
      html += '<details class="card perkcard" data-key="' + esc(c.key) + '"' + (open ? " open" : "") + '><summary><span class="pname">' + esc(prettyPerk(c.name)) + "</span>" +
        '<span class="pcount"><b class="' + (c.todo.length ? "due" : "") + '">' + c.todo.length + " to give</b> · " + c.done.length + " given</span></summary>" +
        (c.own ? '<p class="meta">For: ' + esc((c.own.triggers || []).map(function (t) { return why(d, t).replace("Reached", "reaching").replace("Went", "going") + (t.trig === "level" ? " or higher" : ""); }).join(", ") || "anyone you choose, just because") + (c.link ? ' · <a href="' + esc(c.link) + '" target="_blank" rel="noopener">Open link ↗</a>' : "") + "</p>" +
          ((c.own.triggers || []).length > 1 && c.todo.length ? '<p class="meta">Still to give: ' + esc((c.own.triggers || []).map(function (t) { var w = why(d, t), n = c.todo.filter(function (r) { return (r.why || "").indexOf(w) >= 0; }).length; return n + " " + w.charAt(0).toLowerCase() + w.slice(1) + (t.trig === "level" ? " or higher" : ""); }).join(" · ")) + ". Someone who fits more than one is only listed once.</p>" : "") : '<p class="meta">From your giveaway rewards</p>') +
        '<h4 class="psub">Still needs it (' + c.todo.length + ")</h4>" + (c.todo.length ? (c.todo.length > 3 ? '<div class="row" style="margin-bottom:8px"><button class="btn small gold" type="button" data-pk="all" data-key="' + esc(c.key) + '">Already gave it to all of them</button></div>' : "") + '<div class="plist">' + c.todo.map(function (r) { return personRow(r, false); }).join("") + "</div>" : '<p class="meta">✦ Nobody right now.</p>') +
        '<h4 class="psub">Already given (' + c.done.length + ")</h4>" + (c.done.length ? '<div class="plist">' + c.done.map(function (r) { return personRow(r, true); }).join("") + "</div>" : '<p class="meta">Nobody yet.</p>') +
        (c.own ? (extraFor === c.key ? '<div class="row" style="margin-top:10px"><select id="pExtra" style="padding:8px 10px;border-radius:10px">' + d.members.filter(function (m) { return !isStaff(m); }).sort(function (a, b) { return full(a) < full(b) ? -1 : 1; }).map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(full(m)) + "</option>"; }).join("") + '</select><button class="btn small primary" type="button" data-pk="extrasave" data-p="' + esc(c.own.id) + '">Give it</button><button class="btn small ghost" type="button" data-pk="extracancel">Cancel</button></div>'
          : '<div class="row" style="margin-top:10px"><button class="btn small ghost" type="button" data-pk="extra" data-key="' + esc(c.key) + '">Give one to someone</button>' +
            (perkDel === c.own.id ? '<span class="confirm">Delete this perk? <button class="btn small primary" type="button" data-pk="delyes" data-p="' + esc(c.own.id) + '">Yes, delete</button><button class="btn small ghost" type="button" data-pk="delno">Keep it</button></span>' : '<button class="btn small ghost" type="button" data-pk="edit" data-p="' + esc(c.own.id) + '">Edit perk</button><button class="btn small ghost" type="button" data-pk="del" data-p="' + esc(c.own.id) + '">Delete perk</button>') + "</div>") : "") +
        "</details>";
    });
    // Levels
    var lv = (d.levels || []).length ? d.levels : [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return { n: n, name: "Level " + n }; });
    var people = d.members.filter(function (m) { return !isStaff(m); });
    html += '<div class="card"><h3 class="sec">Your levels</h3><p class="meta">Names come from your Skool settings. Tap a level to see who’s there.</p><div class="reflist">' + lv.filter(function (l) { return l.n === 1 || people.some(function (m) { return (m.lv || 1) === l.n; }) || pk.list.some(function (p) { return (p.triggers || []).some(function (t) { return t.trig === "level" && t.lv === l.n; }); }); }).map(function (l) {
      var at = people.filter(function (m) { return (m.lv || 1) === l.n; });
      var perks = pk.list.filter(function (p) { return (p.triggers || []).some(function (t) { return t.trig === "level" && t.lv === l.n; }); }).map(function (p) { return p.name; });
      return '<details><summary class="rr" style="cursor:pointer"><span><b>' + esc(l.name) + "</b>" + (perks.length ? ' <small style="color:#2b1a27">· ' + esc(perks.join(", ")) + "</small>" : "") + "</span><b>" + at.length + "</b></summary>" +
        (at.length ? '<p class="meta" style="margin:4px 0 10px">' + at.map(function (m) { return esc(full(m)); }).join(", ") + "</p>" : "") + "</details>";
    }).join("") + "</div>" + (lv.length && lv[0].name === "Level 1" ? '<p class="meta" style="margin-top:8px">Want fun names? Name your levels in Skool under Settings, then Levels, and tap ↻ Update.</p>' : "") + "</div>";
    box.innerHTML = html;
  }
  function readPerkForm() {
    if (!perkForm) return;
    perkForm.name = ($("pName") || {}).value || ""; perkForm.link = ($("pLink") || {}).value || "";
    if ($("pLv")) perkForm.lv = Number($("pLv").value);
    [].forEach.call(document.querySelectorAll("#perkBox [data-tr]"), function (x) { perkForm.tr[x.getAttribute("data-tr")] = x.checked; });
    perkForm.hand = !!perkForm.tr.hand; delete perkForm.tr.hand;
    if (perkForm.hand) perkForm.tr = {};
    perkForm.old = !!($("pOld") || {}).checked;
  }
  $("perkBox").addEventListener("change", function (e) {
    var t = e.target, k = t.getAttribute && t.getAttribute("data-tr"); if (!k || !t.checked) return;
    [].forEach.call(document.querySelectorAll("#perkBox [data-tr]"), function (x) { if (k === "hand" ? x !== t : x.getAttribute("data-tr") === "hand") x.checked = false; });
  });
  $("perkBox").addEventListener("toggle", function (e) {
    var t = e.target; if (t.classList && t.classList.contains("perkcard")) perkOpen[t.getAttribute("data-key")] = t.open;
  }, true);
  $("perkBox").addEventListener("click", function (e) {
    var b = e.target.closest("[data-pk]"); if (!b) return;
    var a = b.getAttribute("data-pk"), pid = b.getAttribute("data-p"), key = b.getAttribute("data-k"), pk = P(), d = D(), now = Date.now();
    if (a === "add") perkForm = { name: "", link: "", tr: {}, lv: 3, old: false };
    else if (a === "edit") {
      var ep = pk.list.find(function (x) { return x.id === pid; }); if (!ep) return;
      var etr = {}, elv = 3; (ep.triggers || []).forEach(function (t) { etr[t.trig] = true; if (t.trig === "level") elv = t.lv; });
      perkForm = { editId: ep.id, name: ep.name, link: ep.link || "", tr: etr, lv: elv, old: false, hand: !(ep.triggers || []).length };
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e2) {}
    }
    else if (a === "cancel") perkForm = null;
    else if (a === "save") {
      readPerkForm();
      var nm = perkForm.name.trim(); if (!nm) { toast("Add the perk's name"); return; }
      if (perkForm.editId) {
        var ex = pk.list.find(function (x) { return x.id === perkForm.editId; });
        if (ex) {
          var keepT = [], eb = pk.base[ex.id] = pk.base[ex.id] || {};
          Object.keys(perkForm.tr).filter(function (k) { return perkForm.tr[k]; }).forEach(function (k, i) {
            var lvN = k === "level" ? Number(perkForm.lv) : 0;
            var same = (ex.triggers || []).find(function (t) { return t.trig === k && (k !== "level" || Number(t.lv) === lvN); });
            if (same) { keepT.push(same); return; }
            var nt = { id: "t" + now + i, trig: k, lv: lvN }, bt2 = eb[nt.id] = {};
            if (!perkForm.old && d) d.members.forEach(function (m) { if (qualifies(nt, m)) bt2[m.id] = 1; });
            keepT.push(nt);
          });
          if (norm(ex.name) !== norm(nm)) contests().forEach(function (cx) { (cx.rewards || []).forEach(function (rw) { if (rw.gift && norm(rw.gift) === norm(ex.name)) rw.gift = nm; }); });
          ex.name = nm; ex.link = perkForm.link.trim(); ex.triggers = keepT;
        }
        perkForm = null; save(); toast("Perk updated ✦"); renderPerks(); return;
      }
      var trs = Object.keys(perkForm.tr).filter(function (k) { return perkForm.tr[k]; }).map(function (k, i) { return { id: "t" + now + i, trig: k, lv: k === "level" ? perkForm.lv : 0 }; });
      var p = { id: "p" + now, name: nm, link: perkForm.link.trim(), triggers: trs };
      var base = {};
      trs.forEach(function (t) { var bt = base[t.id] = {}; if (!perkForm.old && d) d.members.forEach(function (m) { if (qualifies(t, m)) bt[m.id] = 1; }); });
      var wasHand = perkForm.hand; pk.list.push(p); pk.given[p.id] = []; pk.base[p.id] = base; perkOpen[norm(nm)] = true; if (wasHand) extraFor = norm(nm); perkForm = null; save(); toast(wasHand ? "Perk added ✦ Now pick who gets it" : "Perk added ✦");
    }
    else if (a === "done") {
      if (b.getAttribute("data-src") === "contest") { var cx = contests().find(function (c) { return c.id === pid; }); if (cx) { cx.given = cx.given || {}; cx.given[key] = now; } }
      else { (pk.given[pid] = pk.given[pid] || []).push({ m: b.getAttribute("data-id"), t: now, why: b.getAttribute("data-why"), key: key }); }
      save(); toast("Done ✦");
    }
    else if (a === "undo") {
      if (b.getAttribute("data-src") === "contest") { var cx2 = contests().find(function (c) { return c.id === pid; }); if (cx2 && cx2.given) delete cx2.given[key]; }
      else pk.given[pid] = (pk.given[pid] || []).filter(function (g) { return g.key !== key; });
      save();
    }
    else if (a === "all") {
      var card = perkCards(d).find(function (c) { return c.key === b.getAttribute("data-key"); });
      if (card) card.todo.forEach(function (r) {
        if (r.src === "contest") { var c3 = contests().find(function (c) { return c.id === r.cid; }); if (c3) { c3.given = c3.given || {}; c3.given[r.key] = now; } }
        else (pk.given[r.pid] = pk.given[r.pid] || []).push({ m: r.id, t: now, why: r.why, key: r.key });
      });
      save(); toast("All marked as given ✦");
    }
    else if (a === "extra") extraFor = b.getAttribute("data-key");
    else if (a === "extracancel") extraFor = null;
    else if (a === "extrasave") {
      var mid = ($("pExtra") || {}).value, mm = d.members.find(function (x) { return x.id === mid; });
      if (mid) { (pk.given[pid] = pk.given[pid] || []).push({ m: mid, n: mm ? full(mm) : "", t: now, why: "Extra, from you", key: "x" + now }); extraFor = null; save(); toast("Given ✦"); }
    }
    else if (a === "del") perkDel = pid;
    else if (a === "delno") perkDel = null;
    else if (a === "delyes") { pk.list = pk.list.filter(function (p) { return p.id !== pid; }); delete pk.given[pid]; delete pk.base[pid]; perkDel = null; save(); }
    renderPerks();
  });

  // ---------- Referrals ----------
  function inRange(iso) {
    if (refRange === "all") return true;
    if (refRange === "today") { var sd = new Date(); sd.setHours(0, 0, 0, 0); return new Date(iso).getTime() >= sd.getTime(); }
    if (refRange === "7" || refRange === "30") return Date.now() - new Date(iso).getTime() <= Number(refRange) * 86400000;
    var d = new Date(iso), now = new Date(), y = now.getFullYear(), mo = now.getMonth();
    if (refRange === "last") { mo -= 1; if (mo < 0) { mo = 11; y -= 1; } }
    return d.getFullYear() === y && d.getMonth() === mo;
  }
  function rangeWords(r) { return { today: "today", "7": "in the last 7 days", "30": "in the last 30 days", month: "this month", last: "last month", all: "yet" }[r] || ""; }
  function board() {
    var d = D(); if (!d) return [];
    var ids = byId(), by = {};
    d.members.forEach(function (m) {
      if (!m.ref || m.ref === m.id || !inRange(m.joined)) return;
      var r = ids[m.ref]; if (!r) return;
      var e = by[m.ref] || (by[m.ref] = { who: r, list: [], paid: 0 });
      e.list.push(m); if (m.paid && !m.trial) e.paid++;
    });
    return Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return b.list.length - a.list.length || b.paid - a.paid; }).slice(0, 10);
  }
  function renderReferrals() {
    var d = D(), box = $("refList");
    if (!d) { box.innerHTML = emptyNoData(); return; }
    var b = board(), medal = ["🥇", "🥈", "🥉"];
    box.innerHTML = b.length ? '<div class="mini">' + b.map(function (e, i) {
      return '<details class="mrow"><summary><span class="mpos">' + (medal[i] || i + 1) + "</span>" + pic(e.who) +
        '<span class="mname">' + esc(full(e.who)) + "<small>" + (e.paid ? e.paid + " upgraded" : "&nbsp;") + "</small></span>" +
        '<span class="mnum">' + e.list.length + "<small>joined</small></span></summary>" +
        '<div class="mwho">' + e.list.map(function (m) { return esc(full(m)) + (m.paid ? " (" + esc(m.tier === "vip" ? "VIP" : m.tier) + ")" : ""); }).join(", ") + "</div></details>";
    }).join("") + "</div>" : '<p class="meta">No referrals ' + esc(rangeWords(refRange)) + ". When members invite people with their link, they show up here.</p>";
    renderReferrals.board = b;
  }
  $("refRange").addEventListener("click", function (e) {
    var b = e.target.closest("[data-r]"); if (!b) return; refRange = b.getAttribute("data-r");
    [].forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); renderReferrals();
  });
  $("copyBoard").addEventListener("click", function () {
    var b = renderReferrals.board || [], medal = ["🥇", "🥈", "🥉"];
    if (!b.length) { toast("No referrals to copy yet"); return; }
    var title = refRange === "all" ? "of all time" : rangeWords(refRange);
    var t = "🏆 Top referrers " + title + "\n\n" + b.map(function (e, i) {
      return (medal[i] || (i + 1) + ".") + " " + full(e.who) + ": " + e.list.length + (e.list.length === 1 ? " new member" : " new members");
    }).join("\n") + "\n\nThank you for sharing our community 💖";
    navigator.clipboard.writeText(t).then(function () { toast("Copied. Paste it into your post ✦"); }, function () { toast("Couldn't copy. Try again."); });
  });

  // ---------- Giveaway contests ----------
  var wheelEdit = false;
  function wheelBtns() {
    return (SM.wheelUrl ? '<a class="btn" href="' + esc(SM.wheelUrl) + '" target="_blank" rel="noopener">Open my SPINFLUENCER™</a>' : '<a class="btn" href="' + esc(WHEEL_URL) + '" target="_blank" rel="noopener">Get SPINFLUENCER™</a>') +
      '<button class="btn" type="button" data-cx="wheelset">' + (SM.wheelUrl ? "Change my wheel link" : "Have it? Add your link") + "</button>" +
      (wheelEdit ? '<div class="row" style="width:100%;margin-top:8px"><input type="text" id="wheelLink" placeholder="Paste the link you open your SPINFLUENCER™ with" value="' + esc(SM.wheelUrl || "") + '" style="flex:1;min-width:260px"><button class="btn gold" type="button" data-cx="wheelsave">Save</button><button class="btn" type="button" data-cx="wheelcancel">Cancel</button></div>' : "");
  }
  var WHEEL_URL = "https://shop.beacons.ai/jenpeteff/0ecb9c57-2a7a-4e0c-afb0-598f0e81b92d?affiliateLinkId=a9677c82-5faa-4af5-bec2-32bd696472c8";
  var BONUS = [
    { k: "join", label: "Each new member they invite", def: 1, on: true },
    { k: "premium", label: "They upgrade to Premium", def: 3, on: true },
    { k: "vip", label: "They upgrade to VIP", def: 5, on: true },
    { k: "yearly", label: "They choose yearly (extra)", def: 2, on: false },
    { k: "posted", label: "They write their first post", def: 1, on: false },
    { k: "active", label: "They reach Level 2", def: 1, on: false },
    { k: "m5", label: "Bonus at 5 referrals", def: 5, on: false },
    { k: "m10", label: "Bonus at 10 referrals", def: 10, on: false }
  ];
  var editing = null, drawState = null;
  function contests() { SM.contests = SM.contests || {}; SM.contests[SM.cur] = SM.contests[SM.cur] || []; return SM.contests[SM.cur]; }
  function current() { var l = contests(); return l.length ? l[l.length - 1] : null; }
  function dayStart(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 0, 0, 0).getTime(); }
  function dayEnd(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 23, 59, 59).getTime(); }
  function ymd(t) { var d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function nice(s) { var d = new Date(dayStart(s)), o = { month: "short", day: "numeric" }; if (d.getFullYear() !== new Date().getFullYear()) o.year = "numeric"; return d.toLocaleDateString(undefined, o); }
  function bold(t) { return String(t).replace(/[A-Za-z0-9]/g, function (c) { var o = c.charCodeAt(0); return String.fromCodePoint(o >= 97 ? 0x1D5EE + o - 97 : o >= 65 ? 0x1D5D4 + o - 65 : 0x1D7EC + o - 48); }); }
  function ended(c) { return Date.now() > dayEnd(c.end); }
  function countdown(c) {
    var now = Date.now();
    if (now < dayStart(c.start)) return "Starts " + nice(c.start);
    var ms = dayEnd(c.end) - now; if (ms <= 0) return "Ended";
    var d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000);
    return "Ends in " + (d ? d + (d === 1 ? " day " : " days ") : "") + h + (h === 1 ? " hour" : " hours");
  }
  function cBoard(c) {
    var d = D(); if (!d) return [];
    var ids = byId(), s = dayStart(c.start), e = dayEnd(c.end), by = {}, p = c.pts || {};
    d.members.forEach(function (m) {
      var t = new Date(m.joined).getTime();
      if (!m.ref || m.ref === m.id || t < s || t > e) return;
      var r = ids[m.ref]; if (!r || isStaff(r)) return;
      var x = by[m.ref] || (by[m.ref] = { who: r, list: [], br: { join: 0, premium: 0, vip: 0, yearly: 0, posted: 0, active: 0 }, last: 0 });
      x.list.push(m); x.last = Math.max(x.last, t); x.br.join++;
      if (m.paid && !m.trial) { if (m.tier === "vip") x.br.vip++; else x.br.premium++; if (m.interval === "year") x.br.yearly++; }
      var pb = (d.postsBy || {})[m.id]; if (pb && new Date(pb).getTime() >= t) x.br.posted++;
      if ((m.lv || 1) >= 2) x.br.active++;
    });
    return Object.keys(by).map(function (k) {
      var x = by[k], pts = 0;
      ["join", "premium", "vip", "yearly", "posted", "active"].forEach(function (b) { if (p[b] != null) pts += x.br[b] * p[b]; });
      if (p.m5 != null && x.list.length >= 5) pts += p.m5;
      if (p.m10 != null && x.list.length >= 10) pts += p.m10;
      x.points = pts; return x;
    }).filter(function (x) { return x.points > 0; })
      .sort(function (a, b) { return b.points - a.points || a.last - b.last; });
  }
  // Prizes in order: 1st, 2nd, 3rd... Works for both giveaway types.
  var MEDAL = ["🥇", "🥈", "🥉"];
  // Same number, same place: 1st, 2nd (tied), 2nd (tied), 3rd
  function placeIdx(b) { var out = [], p = -1, last = null; b.forEach(function (x) { if (x.points !== last) { p++; last = x.points; } out.push(p); }); return out; }
  function placeGroups(b) { var idx = placeIdx(b), g = []; b.forEach(function (x, i) { (g[idx[i]] = g[idx[i]] || []).push(x); }); return g; }
  function groupNames(list, max) { var n = list.map(function (x) { return full(x.who); }); max = max || 2; return n.length <= max ? n.join(" & ") : n.slice(0, max).join(", ") + " +" + (n.length - max); }
  function place(i) { return MEDAL[i] || (i + 1) + "th"; }
  function placeWord(i) { return ["1st", "2nd", "3rd"][i] || (i + 1) + "th"; }
  function prizeList(c) {
    var l = (c.prizes || []).map(function (x) { return String(x || "").trim(); });
    if (c.type === "draw") {
      l = l.filter(Boolean);
      if (!l.length && c.prize) { for (var i = 0; i < (c.winnersCount || 1); i++) l.push(c.prize); }
      return l;
    }
    while (l.length && !l[l.length - 1]) l.pop();
    return l;
  }
  function winnersNeeded(c) { return c.type === "draw" ? Math.max(1, prizeList(c).length) : 3; }
  function prizeLine(c, sep) {
    var l = prizeList(c);
    return l.map(function (x, i) { return x ? place(i) + " " + x : ""; }).filter(Boolean).join(sep);
  }
  function reached(c, b, rw) { return b.filter(function (x) { return (rw.by === "points" ? x.points : x.list.length) >= rw.need; }); }
  function face(m, big) { return m && m.pic ? '<img src="' + esc(m.pic) + '" alt="">' : esc(((m && m.first) || "?").charAt(0)); }
  function chipsFor(x, c) {
    var p = c.pts || {}, out = [x.list.length + " joined"];
    if (p.premium != null && x.br.premium) out.push(x.br.premium + " Premium");
    if (p.vip != null && x.br.vip) out.push(x.br.vip + " VIP");
    if (p.yearly != null && x.br.yearly) out.push(x.br.yearly + " yearly");
    if (p.posted != null && x.br.posted) out.push(x.br.posted + " posted");
    if (p.active != null && x.br.active) out.push(x.br.active + " Level 2+");
    return '<div class="chips">' + out.map(function (t) { return '<span class="chip">' + esc(t) + "</span>"; }).join("") + "</div>";
  }

  function renderContest() {
    var box = $("contestHero"); if (!box) return;
    $("contestMain").innerHTML = ""; $("contestSide").innerHTML = ""; $("refCols").classList.add("single");
    if (!D()) { box.innerHTML = ""; return; }
    if (editing) { box.innerHTML = formHtml(editing); return; }
    var c = current();
    if (!c) {
      box.innerHTML = '<div class="contest"><h2>Run a referral giveaway</h2><p class="when">Pick your prizes and your bonus points. She Manages keeps score, shows the podium and helps you pick the winners.</p><div class="row acts"><button class="btn gold" data-cx="new">Start a giveaway</button></div></div>';
      return;
    }
    var b = cBoard(c), isDraw = c.type === "draw", fin = ended(c), totalEntries = b.reduce(function (a, x) { return a + x.points; }, 0);
    var joined = b.reduce(function (a, x) { return a + x.list.length; }, 0), ups = b.reduce(function (a, x) { return a + x.br.premium + x.br.vip; }, 0);
    var unlocked = 0; (c.rewards || []).forEach(function (rw) { unlocked += reached(c, b, rw).length; });
    var groups = placeGroups(b);
    function pod(i, cls) {
      var gr = groups[i], x = gr && gr[0], pz = prizeList(c)[i];
      var faces = gr && gr.length > 1 ? '<div class="faces">' + gr.slice(0, 3).map(function (y) { return '<div class="face">' + face(y.who) + "</div>"; }).join("") + (gr.length > 3 ? '<div class="face more">+' + (gr.length - 3) + "</div>" : "") + "</div>" : '<div class="face">' + (x ? face(x.who) : '<span class="open">?</span>') + "</div>";
      return '<div class="pod ' + cls + (x ? "" : " empty") + '"><div class="rk">' + ["1st", "2nd", "3rd"][i] + "</div>" + faces +
        '<div class="nm">' + (x ? esc(groupNames(gr)) : "Open spot") + "</div>" +
        '<div class="pt">' + (x ? x.points + (isDraw ? (x.points === 1 ? " entry" : " entries") : " pts") + (gr.length > 1 ? " each · tied" : "") : "Could be you") + "</div>" +
        (pz ? '<div class="pz">' + esc(pz) + "</div>" : "") + "</div>";
    }
    var pl = prizeList(c);
    var prizes = "";
    var winners = (c.drawn || []).map(function (w, i) { var m = byId()[w]; return m ? place(i) + " " + full(m) + (pl[i] ? " (" + pl[i] + ")" : "") : ""; }).filter(Boolean);
    var html = '<div class="contest"><h2>' + esc(c.name) + "</h2>" +
      '<p class="when">' + esc(nice(c.start)) + " to " + esc(nice(c.end)) + "</p>" + prizes +
      '<span class="count-down">' + esc(countdown(c)) + '</span><span class="type">' + (isDraw ? "Prize draw" : "Top 3 win") + "</span>" +
      (fin && !isDraw && b.length ? '<p class="when" style="margin-top:12px;font-size:17px"><b>Winners:</b> ' + b.slice(0, 3).map(function (x, i) { return place(i) + " " + esc(full(x.who)) + (pl[i] ? " (" + esc(pl[i]) + ")" : ""); }).join("  ") + "</p>" : "") +
      (winners.length ? '<p class="when" style="margin-top:12px;font-size:17px"><b>Drawn:</b> ' + winners.map(esc).join("  ") + "</p>" : "") +
      '<div class="podium">' + pod(1, "p2") + pod(0, "p1") + pod(2, "p3") + "</div>" +
      '<div class="cstats strip"><div><b>' + joined + '</b><span>invited in</span></div><div><b>' + ups + '</b><span>of them upgraded</span></div><div><b>' + b.length + '</b><span>' + (b.length === 1 ? "member" : "members") + ' inviting</span></div>' + (isDraw ? "<div><b>" + totalEntries + "</b><span>entries</span></div>" : "") + ((c.rewards || []).length ? "<div><b>" + unlocked + "</b><span>rewards unlocked</span></div>" : "") + "</div>" +
      '<p class="cnote">These count only this giveaway: people who joined with a member\'s invite link from ' + esc(nice(c.start)) + " to " + esc(nice(c.end)) + ".</p>" +
      '<div class="row acts">' +
        '<button class="btn gold" data-cx="share">Share card</button>' +
        '<button class="btn" data-cx="copy">Copy leaderboard post</button>' +
        (isDraw ? '<button class="btn gold" data-cx="draw">' + ((c.drawn || []).length >= winnersNeeded(c) ? "All winners drawn" : "Draw " + placeWord((c.drawn || []).length) + " place") + "</button>" : "") +
        (fin ? '<button class="btn" data-cx="new">Start a new giveaway</button>' : "") +
      "</div>" +
      '<details class="cmore"' + (drawState === "del" || wheelEdit ? " open" : "") + "><summary>More options</summary><div class=\"row acts\">" +
        (isDraw ? '<button class="btn" data-cx="wheel">Copy names for the wheel</button><button class="btn" data-cx="csv">Wheel file (CSV)</button>' + wheelBtns() : "") +
        '<button class="btn" data-cx="edit">Edit giveaway</button>' +
        (drawState === "del" ? '<span class="confirm">Delete this giveaway? <button class="btn gold small" data-cx="delyes">Yes, delete</button><button class="btn small" data-cx="delno">Keep</button></span>' : '<button class="btn" data-cx="delask">Delete</button>') +
      "</div></details></div>";
    box.innerHTML = html; html = "";
    // full ranking
    var pidx = placeIdx(b), pcount = {}; pidx.forEach(function (p) { pcount[p] = (pcount[p] || 0) + 1; });
    html += '<div class="card"><h3 class="sec">' + (isDraw ? "Entries" : "Leaderboard") + "</h3>" + (b.length ? b.map(function (x, i) {
      var chance = isDraw && totalEntries ? " · " + Math.round(x.points / totalEntries * 100) + "% chance" : "";
      var pi = pidx[i];
      return '<div class="rank"><div class="pos">' + (pi + 1) + "</div>" + pic(x.who) + '<div><div class="nm" style="font:700 17px Inter;color:#4b1a42">' + esc(full(x.who)) + (pcount[pi] > 1 ? ' <span class="tag">tied</span>' : "") + "</div>" + chipsFor(x, c) + '</div><div class="big">' + x.points + "<small>" + (isDraw ? "entries" + chance : "points") + "</small></div></div>";
    }).join("") : '<p>No referrals yet. Members show up here as soon as someone joins with their link.</p>') + "</div>";
    $("contestMain").innerHTML = html; html = ""; $("refCols").classList.remove("single");
    // rewards
    if ((c.rewards || []).length) {
      var given = c.given || {};
      html += '<div class="card"><h3 class="sec">Rewards</h3>' + c.rewards.map(function (rw, ri) {
        var who = reached(c, b, rw);
        var unit = rw.by === "points" ? "points" : "referrals", val = function (x) { return rw.by === "points" ? x.points : x.list.length; };
        var close = b.filter(function (x) { return val(x) < rw.need; }).sort(function (p, q) { return val(q) - val(p); }).slice(0, 2);
        return '<div class="reward"><div class="rtop"><span class="rgift">' + esc(prettyPerk(rw.gift)) + '</span><span class="rneed">' + rw.need + " " + unit + "</span></div>" +
          (who.length ? who.map(function (x) {
            var key = ri + ":" + x.who.id;
            return '<div class="rwho">' + pic(x.who) + '<span class="mname">' + esc(full(x.who)) + '</span><button class="btn small ' + (given[key] ? "ghost" : "primary") + '" data-cx="give" data-k="' + esc(key) + '">' + (given[key] ? "Given ✓" : "Mark as given") + '</button><button class="btn small ghost" data-cx="shout" data-n="' + esc(full(x.who)) + '" data-g="' + esc(rw.gift) + '" title="Copy a post line">📋</button></div>';
          }).join("") : '<p class="meta" style="margin:6px 0 0">Nobody yet</p>') +
          (close.length ? '<p class="closeup">Almost there: ' + close.map(function (x) { return esc(full(x.who)) + " " + val(x) + "/" + rw.need; }).join(" · ") + "</p>" : "") + "</div>";
      
}).join("") + "</div>";
    }
    $("contestSide").innerHTML = html;
  }

  function formHtml(c) {
    var p = c.pts || {}, isDraw = c.type === "draw";
    return '<div class="card form" id="cform"><h2>' + (c.id ? "Edit your giveaway" : "Start a giveaway") + "</h2>" +
      '<label class="f">Name it<input type="text" id="cfName" value="' + esc(c.name) + '"></label>' +
      '<div class="typepick"><label class="' + (!isDraw ? "on" : "") + '"><input type="radio" name="cfType" value="top3"' + (!isDraw ? " checked" : "") + '><b>Top 3 wins</b>Most points takes 1st, 2nd and 3rd.</label>' +
      '<label class="' + (isDraw ? "on" : "") + '"><input type="radio" name="cfType" value="draw"' + (isDraw ? " checked" : "") + '><b>Prize draw</b>Every point is one entry. You draw the winner.</label></div>' +
      '<div class="grid2"><label class="f">Starts<input type="date" id="cfStart" value="' + esc(c.start) + '"></label><label class="f">Ends<input type="date" id="cfEnd" value="' + esc(c.end) + '"></label></div>' +
      (isDraw ? '<h3 class="sec" style="margin-top:6px">Prizes</h3><p class="meta">One prize per winner, in the order they\u2019re drawn. The first name pulled wins the first prize.</p><div id="cfDrawPrizes">' +
          (function () { var l = prizeList(c); if (!l.length) l = [""]; return l.map(function (x, i) { return dpRow(x, i); }).join(""); })() +
          '</div><button class="btn small" type="button" data-cx="adddp">Add a prize</button>'
        : '<label class="f">🥇 1st place prize<input type="text" id="cfP1" value="' + esc(c.prizes[0] || "") + '" placeholder="Like $50"></label><div class="grid2"><label class="f">🥈 2nd place<input type="text" id="cfP2" value="' + esc(c.prizes[1] || "") + '"></label><label class="f">🥉 3rd place<input type="text" id="cfP3" value="' + esc(c.prizes[2] || "") + '"></label></div>') +
      '<h3 class="sec" style="margin-top:6px">Bonus points</h3><p class="meta">Check what earns points and choose how many.</p><div class="bonus">' +
      BONUS.map(function (o) { var on = p[o.k] != null; return '<input type="checkbox" data-bk="' + o.k + '"' + (on ? " checked" : "") + '><span>' + esc(o.label) + '</span><input type="number" min="0" step="1" data-bv="' + o.k + '" value="' + (on ? p[o.k] : o.def) + '">'; }).join("") + "</div>" +
      '<h3 class="sec">Rewards along the way <span class="meta" style="font:400 14px Inter">(optional)</span></h3><p class="meta">Like 2 referrals gets a spotlight.</p><div id="cfRewards">' +
      (c.rewards || []).map(rwRow).join("") + '</div><button class="btn small" type="button" data-cx="addrw">Add a reward</button>' +
      '<div class="row" style="margin-top:18px"><button class="btn primary" data-cx="save">' + (c.id ? "Save changes" : "Start the giveaway") + '</button><button class="btn ghost" data-cx="cancel">Cancel</button></div></div>';
  }
  function dpRow(val, i) {
    var ph = ["Like $50", "Like $25", "Like $15"][i] || "Like a free month of VIP";
    return '<div class="rw dp"><span class="dpl">' + place(i) + '</span><input type="text" data-dp value="' + esc(val || "") + '" placeholder="' + ph + '"><button class="btn small ghost" type="button" data-cx="rmdp">✕</button></div>';
  }
  function renumberDp() { [].forEach.call(document.querySelectorAll("#cfDrawPrizes .dp"), function (r, i) { r.querySelector(".dpl").textContent = place(i); }); }
  function rwRow(rw) {
    rw = rw || { need: 2, by: "refs", gift: "" };
    var names = P().list.map(function (p) { return p.name; });
    if (rw.gift && names.map(norm).indexOf(norm(rw.gift)) < 0) names.push(rw.gift);
    var isNew = !names.length;
    var pick = '<select data-rw="pick">' + names.map(function (n) { return '<option value="' + esc(n) + '"' + (norm(n) === norm(rw.gift) ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("") +
      '<option value="__new"' + (isNew ? " selected" : "") + ">New perk…</option></select>";
    return '<div class="rw"><input type="number" min="1" data-rw="need" value="' + rw.need + '"><select data-rw="by"><option value="refs"' + (rw.by !== "points" ? " selected" : "") + '>referrals</option><option value="points"' + (rw.by === "points" ? " selected" : "") + '>points</option></select>' + pick +
      '<input type="text" data-rw="gift" value=""' + (isNew ? "" : ' style="display:none"') + ' placeholder="Name the new perk, like 24-hour spotlight"><button class="btn small ghost" type="button" data-cx="rmrw">✕</button></div>';
  }
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t.matches || !t.matches('[data-rw="pick"]')) return;
    var inp = t.parentNode.querySelector('[data-rw="gift"]'); inp.style.display = t.value === "__new" ? "" : "none"; if (t.value === "__new") inp.focus();
  });
  function readForm() {
    var f = $("cform"), c = Object.assign({}, editing);
    c.name = $("cfName").value.trim() || "Referral Giveaway";
    c.type = f.querySelector('input[name=cfType]:checked').value;
    c.start = $("cfStart").value; c.end = $("cfEnd").value;
    if (c.type === "draw") {
      var dps = f.querySelectorAll("#cfDrawPrizes [data-dp]");
      if (dps.length) { c.prizes = [].map.call(dps, function (x) { return x.value.trim(); }).filter(Boolean).slice(0, 10); c.prize = ""; }
      c.winnersCount = Math.max(1, prizeList(c).length);
    } else if ($("cfP1")) c.prizes = [$("cfP1").value || "", ($("cfP2") || {}).value || "", ($("cfP3") || {}).value || ""];
    c.prizes = c.prizes || ["", "", ""];
    c.pts = {};
    BONUS.forEach(function (o) { var on = f.querySelector('[data-bk="' + o.k + '"]').checked; if (on) c.pts[o.k] = Math.max(0, Number(f.querySelector('[data-bv="' + o.k + '"]').value) || 0); });
    c.rewards = [].map.call(f.querySelectorAll("#cfRewards .rw"), function (r) {
      return { need: Math.max(1, Number(r.querySelector('[data-rw=need]').value) || 1), by: r.querySelector('[data-rw=by]').value, gift: (function () { var pk = r.querySelector('[data-rw=pick]').value; return pk === "__new" ? r.querySelector('[data-rw=gift]').value.trim() : pk; })() };
    }).filter(function (r) { return r.gift; });
    return c;
  }
  function newContest() {
    var t = Date.now(), pts = {};
    BONUS.forEach(function (o) { if (o.on) pts[o.k] = o.def; });
    return { name: "Referral Giveaway", type: "top3", start: ymd(t), end: ymd(t + 13 * 86400000), prizes: ["", "", ""], prize: "", winnersCount: 1, pts: pts, rewards: [], given: {}, drawn: [] };
  }

  function copyText(t, msg) { navigator.clipboard.writeText(t).then(function () { toast(msg || "Copied ✦"); }, function () { toast("Couldn't copy. Try again."); }); }
  function leaderPost(c) {
    var b = cBoard(c), isDraw = c.type === "draw", medal = ["🥇", "🥈", "🥉"];
    return "🏆 " + bold(c.name.toUpperCase()) + "\n" + (ended(c) ? "Final results!" : countdown(c) + " ⏳") + "\n\n" +
      (b.length ? (function () { var pi = placeIdx(b); return b.slice(0, 10).map(function (x, i) { return (medal[pi[i]] || (pi[i] + 1) + ".") + " " + full(x.who) + ": " + x.points + (isDraw ? (x.points === 1 ? " entry" : " entries") : " points"); }).join("\n"); })() : "Nobody on the board yet. Be the first!") +
      (prizeList(c).length ? "\n\n" + (isDraw ? "🎁 " + bold("PRIZES") + "\n" + prizeList(c).map(function (x, i) { return placeWord(i) + " name drawn: " + x; }).join("\n") : prizeLine(c, "\n")) : "") +
      "\n\nShare your link from Settings > Invite to climb the board 💖";
  }
  function weightedPick(b, exclude) {
    var pool = b.filter(function (x) { return exclude.indexOf(x.who.id) < 0; }), total = pool.reduce(function (a, x) { return a + x.points; }, 0);
    if (!total) return null;
    var r = new Uint32Array(1); crypto.getRandomValues(r); var n = r[0] % total;
    for (var i = 0; i < pool.length; i++) { if (n < pool[i].points) return pool[i]; n -= pool[i].points; }
    return pool[pool.length - 1];
  }
  function runDraw(c) {
    var b = cBoard(c); c.drawn = c.drawn || [];
    var need = winnersNeeded(c), pl = prizeList(c), at = c.drawn.length;
    if (at >= need) { toast(need === 1 ? "Your winner is drawn" : "All " + need + " winners are drawn"); return; }
    var win = weightedPick(b, c.drawn); if (!win) { toast("Nobody has entries yet"); return; }
    $("drawModal").hidden = false; $("drawCopy").hidden = true; $("drawLabel").textContent = need > 1 ? "Drawing " + placeWord(at) + " place…" : "Drawing a winner…"; $("drawSub").textContent = ""; $("confetti").innerHTML = "";
    var names = b.map(function (x) { return full(x.who); }), i = 0, t0 = Date.now();
    (function spin() {
      var el = Date.now() - t0;
      if (el < 2800) { $("drawName").textContent = names[i++ % names.length]; setTimeout(spin, 60 + el / 25); return; }
      $("drawName").textContent = full(win.who); $("drawLabel").textContent = need > 1 ? place(at) + " " + placeWord(at) + " place goes to" : "🎉 Our winner is";
      $("drawSub").textContent = (pl[at] ? "Wins " + pl[at] + " · " : "") + win.points + (win.points === 1 ? " entry" : " entries");
      c.drawn.push(win.who.id); save(); renderContest();
      var colors = ["#e7c27d", "#f3c6d3", "#ffffff", "#a3365a"], h = "";
      for (var k = 0; k < 60; k++) h += '<i style="left:' + Math.random() * 100 + "%;background:" + colors[k % 4] + ";animation-delay:" + Math.random() * .8 + 's"></i>';
      $("confetti").innerHTML = h; $("drawCopy").hidden = false;
      $("drawCopy").onclick = function () { copyText(winnerPost(c), "Winner post copied ✦"); };
    })();
  }

  function winnerPost(c) {
    var ids = byId(), pl = prizeList(c), list = (c.drawn || []).map(function (id, i) { var m = ids[id]; return m ? { n: full(m), p: pl[i] || "", i: i } : null; }).filter(Boolean);
    if (list.length === 1 && winnersNeeded(c) === 1) return "🎉 " + bold("WE HAVE A WINNER!") + "\n\nCongratulations " + list[0].n + "! You won " + (list[0].p || "our giveaway") + " in the " + c.name + " 💖\n\nThank you to everyone who shared our community. You're the reason we keep growing ✨";
    return "🎉 " + bold(list.length > 1 ? "WE HAVE OUR WINNERS!" : "WE HAVE A WINNER!") + "\n\n" + c.name + "\n\n" +
      list.map(function (x) { return place(x.i) + " " + x.n + (x.p ? ": " + x.p : ""); }).join("\n") +
      "\n\nCongratulations 💖 Thank you to everyone who shared our community. You're the reason we keep growing ✨";
  }
  function drawShare(c) {
    var cv = $("shareCanvas"), x = cv.getContext("2d"), W = 1080, H = 1350, b = cBoard(c), isDraw = c.type === "draw";
    // After a draw, the podium shows the winners in the order they were drawn, with their prizes
    var ids = byId(), pl = prizeList(c), drawnW = isDraw ? (c.drawn || []).map(function (id, i) { var m = ids[id]; return m ? { who: m, tag: pl[i] || "" } : null; }).filter(Boolean) : [];
    var podium = drawnW.length ? drawnW : placeGroups(b).map(function (gr) { return { who: gr[0].who, many: gr.length > 1 ? gr : null, tag: gr[0].points + (isDraw ? " entries" : " pts") + (gr.length > 1 ? " each" : "") }; });
    var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#4b1a42"); g.addColorStop(1, "#2a0f26"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = "rgba(231,194,125,.6)"; x.lineWidth = 4; x.strokeRect(36, 36, W - 72, H - 72);
    x.textAlign = "center";
    x.fillStyle = "#f3c6d3"; x.font = "600 34px Inter, sans-serif"; x.fillText(((D() || {}).name || "").toUpperCase(), W / 2, 140);
    x.fillStyle = "#e7c27d"; x.font = "700 92px 'Cormorant Garamond', Georgia, serif";
    var words = c.name.split(" "), line = "", lines = [];
    words.forEach(function (w) { var t = line ? line + " " + w : w; if (x.measureText(t).width > W - 160) { lines.push(line); line = w; } else line = t; }); lines.push(line);
    lines.slice(0, 2).forEach(function (l, i) { x.fillText(l, W / 2, 250 + i * 96); });
    var y0 = 250 + lines.slice(0, 2).length * 96;
    x.fillStyle = "#e7c27d"; x.beginPath(); x.roundRect ? x.roundRect(W / 2 - 220, y0 - 10, 440, 66, 33) : x.rect(W / 2 - 220, y0 - 10, 440, 66); x.fill();
    x.fillStyle = "#2a0f26"; x.font = "700 34px Inter, sans-serif"; x.fillText(drawnW.length ? (drawnW.length > 1 ? "🎉 Our winners" : "🎉 Our winner") : ended(c) ? "🎉 Final results" : countdown(c), W / 2, y0 + 34);
    var baseY = 1000, pos = [[W / 2, 1, 260], [W / 2 - 300, 2, 190], [W / 2 + 300, 3, 140]], fills = ["#e7c27d", "#f3c6d3", "#ffffff"];
    pos.forEach(function (p, idx) {
      var e = podium[p[1] - 1], cx = p[0], h = p[2];
      x.fillStyle = fills[idx]; x.globalAlpha = .92; x.fillRect(cx - 130, baseY - h, 260, h); x.globalAlpha = 1;
      x.fillStyle = "#2a0f26"; x.font = "700 80px 'Cormorant Garamond', Georgia, serif"; x.fillText(String(p[1]), cx, baseY - h / 2 + 28);
      var circ = e && e.many ? e.many.slice(0, 2).map(function (y, k) { return { who: y.who, dx: k === 0 ? -48 : 48 }; }) : [{ who: e ? e.who : null, dx: 0 }], rad = e && e.many ? 54 : 70;
      circ.forEach(function (o) {
        x.beginPath(); x.arc(cx + o.dx, baseY - h - 160, rad, 0, Math.PI * 2); x.fillStyle = "#f3e8ef"; x.fill(); x.lineWidth = 6; x.strokeStyle = "#e7c27d"; x.stroke();
        x.fillStyle = "#4b1a42"; x.font = "700 " + (rad === 70 ? 60 : 46) + "px Inter, sans-serif"; x.fillText(o.who ? (o.who.first || "?").charAt(0) : "?", cx + o.dx, baseY - h - 160 + rad * 0.29);
      });
      x.fillStyle = "#ffffff"; x.font = "700 34px Inter, sans-serif"; x.fillText(e ? (e.many ? e.many.slice(0, 2).map(function (y) { return y.who.first; }).join(" & ") + (e.many.length > 2 ? " +" + (e.many.length - 2) : "") : (e.who.first + " " + (e.who.last || "").charAt(0)).trim()) : "Could be you", cx, baseY - h - 56);
      if (e && e.tag) { x.fillStyle = "#e7c27d"; x.font = "700 28px Inter, sans-serif"; x.fillText(e.tag, cx, baseY - h - 18); }
    });
    var joined = b.reduce(function (a, e) { return a + e.list.length; }, 0), ups = b.reduce(function (a, e) { return a + e.br.premium + e.br.vip; }, 0);
    var stats = [[joined, "new members"], [ups, "upgraded"], [b.length, "sharing"]];
    stats.forEach(function (s, i) {
      var cx = W / 2 + (i - 1) * 300;
      x.fillStyle = "rgba(255,255,255,.1)"; x.fillRect(cx - 130, 1060, 260, 130);
      x.fillStyle = "#e7c27d"; x.font = "700 56px Inter, sans-serif"; x.fillText(String(s[0]), cx, 1130);
      x.fillStyle = "#f3e9ef"; x.font = "500 26px Inter, sans-serif"; x.fillText(s[1], cx, 1170);
    });
    var pline = prizeLine(c, "   "), fsz = 30;
    x.fillStyle = "#f3e9ef"; x.font = "600 " + fsz + "px Inter, sans-serif";
    while (fsz > 18 && x.measureText(pline).width > W - 140) { fsz -= 2; x.font = "600 " + fsz + "px Inter, sans-serif"; }
    if (pline) x.fillText(pline, W / 2, 1255);
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cx]"); if (!b || !b.closest('[data-pane="referrals"]') && b.closest(".modal") == null) return;
    var a = b.getAttribute("data-cx"), c = current();
    if (a === "new") { editing = newContest(); drawState = null; renderContest(); return; }
    if (a === "edit") { editing = JSON.parse(JSON.stringify(c)); renderContest(); return; }
    if (a === "cancel") { editing = null; renderContest(); return; }
    if (a === "adddp") { var n = document.querySelectorAll("#cfDrawPrizes .dp").length; if (n >= 10) { toast("Up to 10 prizes"); return; } var w2 = document.createElement("div"); w2.innerHTML = dpRow("", n); $("cfDrawPrizes").appendChild(w2.firstChild); return; }
    if (a === "rmdp") { var all = document.querySelectorAll("#cfDrawPrizes .dp"); if (all.length > 1) { b.closest(".dp").remove(); renumberDp(); } else b.closest(".dp").querySelector("[data-dp]").value = ""; return; }
    if (a === "addrw") { var w = document.createElement("div"); w.innerHTML = rwRow(); $("cfRewards").appendChild(w.firstChild); return; }
    if (a === "rmrw") { b.closest(".rw").remove(); return; }
    if (a === "wheelset") { wheelEdit = true; renderContest(); return; }
    if (a === "wheelcancel") { wheelEdit = false; renderContest(); return; }
    if (a === "wheelsave") { var wl = (($("wheelLink") || {}).value || "").trim(); if (wl && !/^https?:\/\//i.test(wl)) { toast("Paste a link that starts with https://"); return; } SM.wheelUrl = wl; wheelEdit = false; save(); renderContest(); toast(wl ? "Saved ✦ Your wheel opens right up now" : "Removed"); return; }
    if (a === "save") {
      var nc = readForm();
      if (!nc.start || !nc.end || dayEnd(nc.end) < dayStart(nc.start)) { toast("Check your start and end dates"); return; }
      if (!Object.keys(nc.pts).length) { toast("Turn on at least one way to earn points"); return; }
      var pkl = P(); nc.rewards.forEach(function (rw, i) {
        if (pkl.list.some(function (p) { return norm(p.name) === norm(rw.gift); })) return;
        var np = { id: "p" + Date.now() + i, name: rw.gift, link: "", triggers: [] }; pkl.list.push(np); pkl.given[np.id] = []; pkl.base[np.id] = {};
      });
      if (nc.id) { var l = contests(), ix = l.findIndex(function (x) { return x.id === nc.id; }); l[ix] = nc; }
      else { nc.id = Date.now().toString(36); contests().push(nc); }
      editing = null; save(); renderContest(); renderPerks(); toast(nc.id ? "Giveaway saved ✦" : "Your giveaway is live ✦"); return;
    }
    if (!c) return;
    if (a === "delask") { drawState = "del"; renderContest(); return; }
    if (a === "delno") { drawState = null; renderContest(); return; }
    if (a === "delyes") { contests().pop(); drawState = null; save(); renderContest(); toast("Giveaway deleted"); return; }
    if (a === "copy") { copyText(leaderPost(c), "Leaderboard post copied ✦"); return; }
    if (a === "share") { $("shareModal").hidden = false; (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () { drawShare(c); }); return; }
    if (a === "draw") { runDraw(c); return; }
    if (a === "wheel" || a === "csv") {
      var names = []; cBoard(c).forEach(function (x) { for (var i = 0; i < x.points; i++) names.push(full(x.who)); });
      if (!names.length) { toast("Nobody has entries yet"); return; }
      if (names.length > 500) toast("Heads up: that's " + names.length + " entries. SPINFLUENCER™ takes up to 500.");
      if (a === "wheel") copyText(names.join("\n"), names.length + " entries copied for the wheel ✦");
      else {
        var csv = "Name\n" + names.map(function (n) { return '"' + n.replace(/"/g, '""') + '"'; }).join("\n");
        var url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })), aEl = document.createElement("a");
        aEl.href = url; aEl.download = (c.name || "giveaway").replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "-entries.csv"; aEl.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      }
      return;
    }
    if (a === "give") { c.given = c.given || {}; var k = b.getAttribute("data-k"); c.given[k] = c.given[k] ? 0 : Date.now(); if (!c.given[k]) delete c.given[k]; save(); renderContest(); renderPerks(); return; }
    if (a === "shout") { copyText("🎉 " + b.getAttribute("data-n") + " just unlocked " + b.getAttribute("data-g") + " in our " + c.name + "! Thank you for sharing our community 💖", "Post line copied ✦"); return; }
  });
  document.addEventListener("change", function (e) { if (e.target.name === "cfType") { var f = readForm(); editing = f; renderContest(); } });
  $("shareClose").addEventListener("click", function () { $("shareModal").hidden = true; });
  $("drawClose").addEventListener("click", function () { $("drawModal").hidden = true; });
  $("shareDownload").addEventListener("click", function () {
    var c = current(); var aEl = document.createElement("a"); aEl.href = $("shareCanvas").toDataURL("image/png");
    aEl.download = ((c && c.name) || "giveaway").replace(/[^a-z0-9]+/gi, "-").toLowerCase() + ".png"; aEl.click();
  });

  // ---------- Money (owner only) ----------
  function step(d, interval, k) { d = new Date(d); if (interval === "year") d.setFullYear(d.getFullYear() - k); else d.setMonth(d.getMonth() - k); return d.getTime(); }
  function payments(m) {
    if (!m.amount || !m.periodEnd || !m.ltv) return [];
    var n = Math.max(1, Math.min(60, Math.round(m.ltv / m.amount))), out = [];
    for (var k = 1; k <= n; k++) out.push({ t: step(m.periodEnd, m.interval, k), a: m.amount, m: m, first: k === n });
    return out;
  }
  // Every community you own, added up
  function togetherCard() {
    var owned = (SM.comms || []).filter(function (c) { return SM.data[c] && SM.data[c].isOwner; });
    var missing = (SM.comms || []).filter(function (c) { return !SM.data[c]; });
    if (owned.length < 2 && !missing.length) return "";
    var now = Date.now(), t = new Date(), som = new Date(t.getFullYear(), t.getMonth(), 1).getTime(), sol = new Date(t.getFullYear(), t.getMonth() - 1, 1).getTime();
    var rows = owned.map(function (c) {
      var dd = SM.data[c], all = [];
      dd.members.forEach(function (m) { if (m.paid && !m.trial) all = all.concat(payments(m)); });
      function sum(a, b) { return all.filter(function (p) { return p.t >= a && p.t < b && p.t <= now; }).reduce(function (x, p) { return x + p.a; }, 0); }
      return { name: commName(c), mrr: mrrOf(dd), d30: sum(now - 30 * 86400000, now + 1), thisM: sum(som, now + 1), lastM: sum(sol, som), cyr: sum(new Date(t.getFullYear(), 0, 1).getTime(), now + 1), cever: sum(0, now + 1), yr: paidOut(c, new Date(t.getFullYear(), 0, 1).getTime()), ever: paidOut(c, 0) };
    });
    var tot = rows.reduce(function (a, r) { return { mrr: a.mrr + r.mrr, d30: a.d30 + r.d30, thisM: a.thisM + r.thisM, lastM: a.lastM + r.lastM, yr: r.yr == null || a.yr == null ? null : a.yr + r.yr, ever: r.ever == null || a.ever == null ? null : a.ever + r.ever }; }, { mrr: 0, d30: 0, thisM: 0, lastM: 0, yr: 0, ever: 0 });
    function m2(v) { return v == null ? "–" : money(v); }
    function w(v) { return v == null ? "–" : money(Math.round(Number(v) / 100) * 100); }
    var monthName = t.toLocaleString(undefined, { month: "long" }), lastName = new Date(sol).toLocaleString(undefined, { month: "long" });
    var hasPay = !!((E().data || {}).payouts);
    var miss = missing.length ? '<p class="meta" style="margin-top:8px">Not counted yet: ' + esc(missing.map(commName).join(", ")) + ". Pick it at the top and tap ↻ Update.</p>" : "";
    var d30a = now - 30 * 86400000, soy = new Date(t.getFullYear(), 0, 1).getTime();
    var po = function (c, a, b) { var r0 = paidOut(c, a); if (r0 == null) return null; return r0 - (b ? (paidOut(c, b) || 0) : 0); };
    var pt = { thisM: 0, lastM: 0, d30: 0, yr: 0, ever: 0 };
    owned.forEach(function (c) { var v = { thisM: po(c, som), lastM: po(c, sol, som), d30: po(c, d30a), yr: po(c, soy), ever: po(c, 0) }; Object.keys(pt).forEach(function (k2) { pt[k2] += v[k2] || 0; }); });
    var cs = function (k4) { return rows.reduce(function (a, r) { return a + (r[k4] || 0); }, 0); };
    var ct = { thisM: cs("thisM"), lastM: cs("lastM"), d30: cs("d30"), yr: cs("cyr"), ever: cs("cever") };
    // Members who left aren't in today's list, so over a long time the charged number comes up short.
    // Learn what share of a charge reaches your bank from recent months, and never show charged below what landed.
    var share = 0;
    [["lastM"], ["d30"], ["thisM"]].some(function (k5) { var a5 = pt[k5[0]], b5 = ct[k5[0]]; if (hasPay && a5 > 0 && b5 > 0 && a5 / b5 > 0.6 && a5 / b5 <= 1) { share = a5 / b5; return true; } return false; });
    if (!share) share = 0.9;
    var est = {};
    if (hasPay) Object.keys(ct).forEach(function (k6) { var floor = pt[k6] / share; if (pt[k6] > 0 && ct[k6] < floor) { ct[k6] = floor; est[k6] = 1; } });
    // Big: what landed in your bank. Small underneath: what Skool charged your members
    var tile = function (k3, key, hero) {
      return '<div class="tile' + (hero ? " hero" : "") + '"><div class="k">' + k3 + '</div><div class="v">' + (hasPay ? w(pt[key]) : "–") + '</div><div class="s">deposited to your bank</div>' +
        '<div class="charged">Skool charged members ' + (est[key] ? "about " : "") + '<b>' + w(ct[key]) + "</b></div></div>";
    };
    return '<div class="card"><h3 class="sec">All your communities together</h3>' +
      '<p class="meta" style="margin:-4px 0 14px">The big number is what Skool sent to your bank, after its fees. The small one is what Skool charged your members.</p>' +
      '<div class="tiles five" style="margin:0 0 14px">' + tile(esc(lastName), "lastM") + tile(esc(monthName) + " so far", "thisM", true) + tile("Last 30 days", "d30") + tile(t.getFullYear() + " so far", "yr") + tile("All time", "ever") + "</div>" +
      (hasPay ? "" : '<p class="meta">Tap <b>↻ Update payouts</b> in Your Skool deposits below to fill in what landed in your bank.</p>') +
      '<p class="meta" style="margin-top:8px">Coming in every month right now: <b>' + money(tot.mrr) + "</b> (yearly plans spread over 12 months). What Skool charged is worked out from your members' plans. For members who have left, it's worked out from your deposits, so those show as about. Your referral money has its own tab, Referral Earnings.</p>" + miss + "</div>";
  }
  // "+N since you last looked" on Community Earnings and Referral Earnings
  var VIEW = {};
  function seenKey(tab) { return tab === "money" ? "money:" + SM.cur : tab; }
  function lastLooked(tab) { var k = seenKey(tab); return (SM.tabSeen || {})[k] || SM.prevSeen || 0; }
  function viewSeen(tab) {
    var k = seenKey(tab);
    if (VIEW[k] == null) { VIEW[k] = lastLooked(tab); if (SM.tab === tab) { SM.tabSeen = SM.tabSeen || {}; SM.tabSeen[k] = Date.now(); save(); setTimeout(renderNewNav, 0); } }
    return VIEW[k];
  }
  function plusNew(n) { return n ? '<span class="plus">+' + n + " new since you last looked</span>" : ""; }
  function renderNewNav() {
    var now = Date.now();
    var m = $("cMoneyNew"), e = $("cEarnNew");
    if (m) { var d = D(), n = 0; if (d && d.isOwner) { var seen = lastLooked("money"); d.members.forEach(function (x) { if (x.paid && !x.trial) payments(x).forEach(function (p) { if (p.t > seen && p.t <= now) n++; }); }); } m.textContent = n ? "+" + n : ""; }
    if (e) { var n2 = 0; try { var se = lastLooked("earnings"); n2 = ((E().ledger || {}).pays || []).filter(function (p) { return p.t > se && p.t <= now; }).length; } catch (x2) {} e.textContent = n2 ? "+" + n2 : ""; }
  }
  function renderMoney() {
    var d = D(), box = $("moneyBox");
    if (!d) { box.innerHTML = emptyNoData(); return; }
    if (!d.isOwner) { box.innerHTML = '<div class="card"><h2>Your money</h2><p>Only the owner of ' + esc(d.name) + " can see money. You can still use Welcome, Upgrades, Giveaways and Growth.</p></div>" + togetherCard() + payoutsCard(); return; }
    var now = Date.now(), mo = 0, moN = 0, yr = 0, yrN = 0, trial = 0, cur = {}, all = [];
    d.members.forEach(function (m) {
      if (!m.paid) return;
      if (m.trial) { trial++; return; }
      cur[m.currency || "usd"] = 1;
      if (m.interval === "year") { yr += m.amount; yrN++; } else { mo += m.amount; moN++; }
      all = all.concat(payments(m));
    });
    function sumSince(ms) { return all.filter(function (p) { return p.t <= now && now - p.t <= ms; }).reduce(function (a, p) { return a + p.a; }, 0); }
    var seenM = viewSeen("money");
    function newIn(a, b) { return all.filter(function (p) { return p.t > seenM && p.t <= now && p.t >= a && p.t < b; }).length; }
    var t = new Date(), som = new Date(t.getFullYear(), t.getMonth(), 1).getTime(), sol = new Date(t.getFullYear(), t.getMonth() - 1, 1).getTime();
    var thisM = all.filter(function (p) { return p.t >= som && p.t <= now; }).reduce(function (a, p) { return a + p.a; }, 0);
    var lastM = all.filter(function (p) { return p.t >= sol && p.t < som; }).reduce(function (a, p) { return a + p.a; }, 0);
    var soon = d.members.filter(function (m) { return m.paid && !m.trial && m.periodEnd && m.periodEnd > now && m.periodEnd - now <= 30 * 86400000; });
    var soonSum = soon.reduce(function (a, m) { return a + m.amount; }, 0);
    var recent = all.filter(function (p) { return p.t <= now; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 15);
    var monthName = t.toLocaleString(undefined, { month: "long" }), lastName = new Date(sol).toLocaleString(undefined, { month: "long" });
    function tile(k, v, sub, hero) { return '<div class="tile' + (hero ? " hero" : "") + '"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + sub + "</div></div>"; }
    box.innerHTML =
      '<div class="card intro"><h2>' + esc(d.name) + ' earnings</h2><p>What your members pay you in this community, and when it came in. To see another community, switch it at the top left.</p>' + skoolNote("These are worked out from your members\' plans in Skool, so they\'re estimates, not deposits.") + '</div>' +
      '<div class="tiles">' +
        tile("Every month", money(mo), moN + (moN === 1 ? " monthly member" : " monthly members"), true) +
        tile("Yearly, paid upfront", money(yr), yrN + (yrN === 1 ? " yearly member" : " yearly members") + " · about " + money(Math.round(yr / 12)) + " a month") +
        tile("Skool's MRR", money(Math.round(mo + yr / 12)), "Monthly plus yearly spread over 12 months") +
      "</div>" +
      '<div class="card"><h3 class="sec">What came in</h3><div class="tiles five" style="margin:0">' +
        tile("Last 24 hours", money(sumSince(86400000)) + plusNew(newIn(now - 86400000, now + 1)), "&nbsp;") +
        tile("Last 7 days", money(sumSince(7 * 86400000)) + plusNew(newIn(now - 7 * 86400000, now + 1)), "&nbsp;") +
        tile("Last 30 days", money(sumSince(30 * 86400000)) + plusNew(newIn(now - 30 * 86400000, now + 1)), "&nbsp;") +
        tile("Last month", money(lastM) + plusNew(newIn(sol, som)), esc(lastName)) +
        tile("This month", money(thisM) + plusNew(newIn(som, now + 1)), esc(monthName) + " so far") +
      "</div></div>" +
      '<div class="cols"><div><div class="card"><h3 class="sec">Latest payments</h3>' + (recent.length ? '<table class="list"><tr><th>Who</th><th>Plan</th><th>When</th><th class="r">Amount</th></tr>' + recent.map(function (p) {
        return "<tr><td>" + esc(full(p.m)) + (p.first ? ' <span class="newdot">New</span>' : "") + (p.t > seenM ? ' <span class="plus">just in</span>' : "") + "</td><td>" + esc((p.m.tier === "vip" ? "VIP" : p.m.tier.charAt(0).toUpperCase() + p.m.tier.slice(1)) + (p.m.interval === "year" ? " · yearly" : " · monthly")) + "</td><td>" + esc(ago(new Date(p.t).toISOString())) + '</td><td class="r">' + money(p.a) + "</td></tr>";
      }).join("") + "</table>" : "<p>No payments yet.</p>") + "</div></div>" +
      '<div class="side"><div class="card"><h3 class="sec">Coming up in the next 30 days</h3><div class="bignum">' + money(soonSum) + '</div><p>from ' + soon.length + (soon.length === 1 ? " renewal" : " renewals") + (trial ? " · " + trial + " still in a free trial" : "") + "</p></div>" + depositCard(d) +
      '<div class="card note"><h3>ⓘ About the estimates</h3><p>Latest payments and Coming up are worked out from your members\' plans, before Skool\'s fees. Dates can shift a day or two, and refunds or failed payments aren\'t included. Your deposits above are the real numbers.</p></div></div></div>' +
      (Object.keys(cur).length > 1 || !cur.usd ? '<div class="card note"><p>Some members pay in another currency, so totals mix currencies.</p></div>' : "") + payoutsCard() + togetherCard();
  }
  // Monthly payouts from Skool, all communities, so you don't have to add them up
  var poView = "month";
  // Deposits: what Skool already sent, and what's on its way (estimated)
  // Deposits: Skool's own balance for this community (after fees), plus what was sent to the bank
  function depositCard(d) {
    var r = E().data || {}, gid = d.groupId, now = Date.now(), day = 86400000, b = d.bal;
    var list = (r.payouts && gid) ? r.payouts.filter(function (x) { return x.gid === gid; }).sort(function (a, c) { return c.t - a.t; }) : null;
    var last = list && list[0], ms = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    var month = list ? list.filter(function (x) { return x.t >= ms; }).reduce(function (a, x) { return a + x.a; }, 0) : null;
    var gaps = []; if (list) for (var i = 0; i < Math.min(list.length - 1, 5); i++) gaps.push(list[i].t - list[i + 1].t);
    gaps.sort(function (a, c) { return a - c; });
    var gap = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 7 * day, next = last ? last.t + gap : 0;
    while (next && next < now - day) next += gap;
    var fmt = function (t) { return new Date(t).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }); };
    var h = '<div class="card dep"><h3 class="sec">Your deposits</h3>';
    if (b) {
      h += '<div class="deprow big"><span>Account balance<small>On its way to your bank, after Skool\'s fees</small></span><b>' + money(b.balance) + "</b></div>" +
        '<div class="deprow"><span>Next payout' + (next ? "<small>Around " + esc(fmt(next)) + "</small>" : "") + "</span><b>" + money(b.next) + "</b></div>" +
        '<div class="deprow"><span>Pending<small>Still clearing, goes out in a later payout</small></span><b>' + money(b.pending) + "</b></div>";
    } else if (d.isOwner) h += '<p>Tap <b>Update</b> at the top left to bring in your Skool balance for this community.</p>';
    if (last) h += '<div class="deprow"><span>Last deposit<small>' + esc(fmt(last.t)) + "</small></span><b>" + money(last.a) + "</b></div>" +
      '<div class="deprow"><span>Deposited this month</span><b>' + money(month) + "</b></div>";
    else if (!list) h += '<p class="meta">Tap <b>Update payouts</b> in Your Skool payouts below to see your past deposits here too.</p>';
    return h + (b ? '<p class="meta" style="margin-top:10px">Straight from this community\'s Payouts page in Skool.</p>' : "") + "</div>";
  }
  function payoutsCard() {
    var r = E().data, list = (r && r.payouts) || null;
    var head = '<div class="card"><div class="cardhead"><h3 class="sec">Your Skool deposits</h3><button class="btn small" type="button" data-po="update"' + (earnBusy ? " disabled" : "") + ">" + (earnBusy ? "Reading…" : "↻ Update payouts") + "</button></div>";
    if (!list) return head + "<p>Tap ↻ Update payouts to bring in every deposit Skool sent to your bank, added up by month and by year.</p></div>";
    if (!list.length) return head + "<p>No payouts from Skool yet.</p></div>";
    var names = [], groups = {}, all = { by: {}, total: 0 };
    list.forEach(function (p) {
      var nm = p.g || "Other"; if (names.indexOf(nm) < 0) names.push(nm);
      var d = new Date(p.t), k = poView === "year" ? String(d.getFullYear()) : d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      var g = groups[k] || (groups[k] = { k: k, label: poView === "year" ? String(d.getFullYear()) : d.toLocaleDateString(undefined, { month: "long", year: "numeric" }), by: {}, total: 0 });
      g.by[nm] = (g.by[nm] || 0) + p.a; g.total += p.a;
      all.by[nm] = (all.by[nm] || 0) + p.a; all.total += p.a;
    });
    names.sort(function (a, b) { return (a === "Affiliate earnings") - (b === "Affiliate earnings"); });
    var rows = Object.keys(groups).sort().reverse().map(function (k) { return groups[k]; });
    var since = new Date(Math.min.apply(null, list.map(function (p) { return p.t; }))).toLocaleDateString(undefined, { month: "long", year: "numeric" });
    function row(lbl, g, bold) { return "<tr><td>" + (bold ? "<b>" + esc(lbl) + "</b>" : esc(lbl)) + "</td>" + names.map(function (n) { return '<td class="r">' + (g.by[n] ? (bold ? "<b>" + money(g.by[n]) + "</b>" : money(g.by[n])) : "") + "</td>"; }).join("") + '<td class="r"><b>' + money(g.total) + "</b></td></tr>"; }
    return head + '<div class="seg small" role="group" aria-label="Group payouts by" style="margin:0 0 10px"><button type="button" data-po="month" class="' + (poView === "month" ? "on" : "") + '">By month</button><button type="button" data-po="year" class="' + (poView === "year" ? "on" : "") + '">By year</button></div>' +
      '<p class="meta">Every deposit Skool sent to your bank, for each community and your referral earnings, after Skool\'s fees.</p><div style="overflow-x:auto"><table class="list"><tr><th>' + (poView === "year" ? "Year" : "Month") + "</th>" + names.map(function (n) { return '<th class="r">' + esc(n) + "</th>"; }).join("") + '<th class="r">Total</th></tr>' +
      rows.map(function (g) { return row(g.label, g); }).join("") + row("All time, since " + since, all, true) + "</table></div>" + '<p class="meta" style="margin-top:10px">Straight from your Skool Payouts page, read each time you update.</p></div>';
  }
  // Paid out per community from your payouts, matched by the community's id
  function paidOut(c, fromT) {
    var r = E().data, list = (r && r.payouts) || null, gid = (SM.data[c] || {}).groupId; if (!list || !gid) return null;
    return list.filter(function (p) { return p.gid === gid && p.t >= (fromT || 0); }).reduce(function (a, p) { return a + p.a; }, 0);
  }

  document.addEventListener("click", function (e) {
    var tv = e.target.closest("[data-tv]"); if (tv) { SM.togetherView = tv.getAttribute("data-tv"); save(); renderMoney(); return; }
    var b = e.target.closest("[data-po]"); if (!b) return;
    var v = b.getAttribute("data-po");
    if (v === "update") { updateEarnings(false); renderMoney(); }
    else { poView = v; renderMoney(); }
  });

  // ---------- Earnings (your own referral income, all communities) ----------
  var earnRange = "30", earnBusy = false;
  function E() { SM.earn = SM.earn || { data: null, ledger: { since: 0, last: {}, pays: [] } }; return SM.earn; }
  function updateEarnings(quiet) {
    if (earnBusy || !hasChrome || !chrome.runtime || !chrome.runtime.sendMessage) return;
    earnBusy = true; renderEarnings();
    chrome.runtime.sendMessage({ type: "earnings" }).then(function (r) {
      earnBusy = false;
      if (!r || r.error) { renderEarnings(); if (!quiet) toast("Couldn't read your earnings. Make sure you're signed in to Skool, then try again."); return; }
      var e = E(), prev = e.data, lg = e.ledger, first = !Object.keys(lg.last).length;
      if (!lg.since) lg.since = Date.now();
      // Keep a community's last good list if it couldn't be read this time
      if (prev) r.groups.forEach(function (g) { if (g.failed) { var o = (prev.groups || []).find(function (x) { return x.id === g.id; }); if (o) { g.refs = o.refs; g.total = o.total; } } });
      function track(key, total, who, where) {
        var was = lg.last[key];
        if (!first && total > (was || 0)) lg.pays.push({ k: key, n: who, g: where, a: total - was, t: Date.now() });
        lg.last[key] = total;
      }
      r.groups.forEach(function (g) { (g.refs || []).forEach(function (x) { track(g.id + ":" + x.id, x.total, x.name, g.name); }); });
      r.hosting.forEach(function (h) { track("h:" + (h.slug || h.name), h.total, h.name, "Skool, " + (h.community || "a new community")); });
      var keep = Date.now() - 800 * 86400000; lg.pays = lg.pays.filter(function (x) { return x.t >= keep; });
      if (!r.payouts && prev && prev.payouts) r.payouts = prev.payouts;
      e.data = r; save(); renderEarnings(); renderGoals(); renderMoney(); if (!quiet) toast("Earnings updated ✦");
    }, function () { earnBusy = false; renderEarnings(); if (!quiet) toast("Couldn't read your earnings. Try again."); });
  }
  function earnSince(r) {
    var now = new Date(), t0;
    if (r === "today") { now.setHours(0, 0, 0, 0); t0 = now.getTime(); }
    else if (r === "month") t0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    else if (r === "last") { var a0 = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(), a1 = new Date(now.getFullYear(), now.getMonth(), 1).getTime(); return (E().ledger.pays || []).filter(function (p) { return p.t >= a0 && p.t < a1; }); }
    else if (r === "all") t0 = 0;
    else t0 = Date.now() - Number(r) * 86400000;
    return (E().ledger.pays || []).filter(function (p) { return p.t >= t0; });
  }
  var fold = { src: true, host: true };
  document.addEventListener("toggle", function (e) { var t = e.target; if (t.getAttribute && t.getAttribute("data-fold")) fold[t.getAttribute("data-fold")] = t.open; }, true);
  function renderEarnings() {
    var box = $("earnBox"); if (!box) return;
    var e = E(), r = e.data;
    var head = '<div class="card intro"><div class="cardhead"><h2>Your referral earnings</h2><button class="btn gold small" type="button" data-e="update"' + (earnBusy ? " disabled" : "") + ">" + (earnBusy ? "Reading…" : "↻ Update earnings") + "</button></div>" +
      "<p>What you earn when people join Skool communities with your links, read from your Skool Affiliates page" + (r && r.at ? ", updated " + esc(ago(new Date(r.at).toISOString())) : "") + ".</p>" + skoolNote() + "</div>";
    if (!r) { box.innerHTML = head + '<div class="empty">' + (earnBusy ? "Reading your earnings from Skool… about a minute." : "Tap ↻ Update earnings to bring them in.") + "</div>"; return; }
    var P = r.payout || {};
    function tile(k, v, sub, hero) { return '<div class="tile' + (hero ? " hero" : "") + '"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + sub + "</div></div>"; }
    var pays = earnSince("all"), seenE = viewSeen("earnings"), nowE = Date.now();
    function newE(l) { return l.filter(function (p) { return p.t > seenE && p.t <= nowE; }).length; }
    function sumOf(l) { return l.reduce(function (a, p) { return a + p.a; }, 0); }
    var since = e.ledger.since ? new Date(e.ledger.since).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
    var groups = (r.groups || []).slice().sort(function (a, b) { return b.total - a.total || (b.refs || []).length - (a.refs || []).length; });
    var withRefs = groups.filter(function (g) { return (g.refs || []).length; });
    box.innerHTML = head +
      '<div class="tiles">' + tile("Last 30 days", money(P.last30), "from Skool", true) + tile("Lifetime", money(P.lifetime), "everything you've earned") + tile("Account balance", money(P.payable), "ready now. Tap Payout in Skool to send it to your bank") + tile("Available soon", money(P.pending), "still clearing, then joins your balance") + "</div>" +
      '<p class="meta" style="margin:-4px 0 16px">Referral money doesn\'t go to your bank on its own. When you\'re ready, open <a href="https://www.skool.com/settings?t=affiliates" target="_blank" rel="noopener">your Skool Affiliates page</a> and tap <b>Payout</b>.</p>' +
      '<div class="card"><h3 class="sec">What came in</h3><div class="tiles five" style="margin:0">' +
        tile("Today", money(sumOf(earnSince("today"))) + plusNew(newE(earnSince("today"))), "&nbsp;") +
        tile("Last 7 days", money(sumOf(earnSince("7"))) + plusNew(newE(earnSince("7"))), "&nbsp;") +
        tile("Last 30 days", money(P.last30) + plusNew(newE(earnSince("30"))), "straight from Skool") +
        tile("Last month", money(sumOf(earnSince("last"))) + plusNew(newE(earnSince("last"))), esc(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toLocaleDateString(undefined, { month: "long" }))) +
        tile("This month", money(sumOf(earnSince("month"))), esc(new Date().toLocaleDateString(undefined, { month: "long" })) + " so far") +
      "</div>" +
      '<p class="meta" style="margin-top:10px">Skool only shares a 30 day total for referrals, not each payment with a date. So for the other boxes, She Manages checks your totals every time you update and counts what went up. ' + (since ? "It started on " + esc(since) + ", so these fill in as you go." : "These fill in as you go, starting from your next update.") + " New money can take a few days to show while Skool clears it.</p></div>" +
      '<div class="card"><h3 class="sec">Latest referral money</h3>' + (pays.length ? '<table class="list"><tr><th>Who</th><th>Where</th><th>When</th><th class="r">Amount</th></tr>' + pays.slice().reverse().slice(0, 20).map(function (p) { return "<tr><td>" + esc(p.n) + "</td><td>" + esc(p.g) + "</td><td>" + esc(ago(new Date(p.t).toISOString())) + '</td><td class="r">' + money(p.a) + "</td></tr>"; }).join("") + "</table>" : "<p>Nothing spotted yet. It shows up here after your next update that has new money.</p>") + "</div>" +
      '<details class="card perkcard" data-fold="src"' + (fold.src ? " open" : "") + '><summary><span class="pname">Where your referral money comes from</span><span class="pcount">' + withRefs.length + (withRefs.length === 1 ? " community" : " communities") + " · " + money(withRefs.reduce(function (a, g) { return a + g.total; }, 0)) + "</span></summary>" + (withRefs.length ? '<table class="list"><tr><th>Community</th><th class="r">Your cut</th><th class="r">People</th><th class="r">Earned</th></tr>' + withRefs.map(function (g) {
        var live = g.refs.filter(function (x) { return !x.cancelled; }).length;
        return '<tr><td><details><summary>' + esc(g.name) + '</summary><div class="mwho">' + g.refs.map(function (x) { return esc(x.name) + (x.cancelled ? " (left)" : "") + " " + money(x.total); }).join(", ") + '</div></details></td><td class="r">' + (g.rate ? g.rate + "%" : "") + '</td><td class="r">' + live + '</td><td class="r">' + money(g.total) + "</td></tr>";
      }).join("") + "</table>" : "<p>No referrals in your communities yet.</p>") +
      (groups.length > withRefs.length ? '<details style="margin-top:10px;margin-bottom:18px"><summary class="meta" style="cursor:pointer">Communities you could also earn from (' + (groups.length - withRefs.length) + ')</summary><p class="meta">' + groups.filter(function (g) { return !(g.refs || []).length; }).map(function (g) { return esc(g.name) + (g.rate ? " (" + g.rate + "%)" : ""); }).join(", ") + "</p></details>" : "") + "</details>" +
      ((r.hosting || []).length ? '<details class="card perkcard" data-fold="host"' + (fold.host ? " open" : "") + '><summary><span class="pname">People who started a Skool community with your link</span><span class="pcount">' + r.hosting.length + " · " + money(r.hosting.reduce(function (a, h) { return a + h.total; }, 0)) + '</span></summary><div class="reflist">' + r.hosting.map(function (h) { return '<div class="rr"><span>' + esc(h.name) + ' <small style="color:#2b1a27">· ' + esc(h.community) + (h.cancelled ? " · closed" : "") + "</small></span><b>" + money(h.total) + "</b></div>"; }).join("") + "</div></details>" : "") +
      (r.partial ? '<div class="card note"><p>A few communities couldn\'t be read this time. They\'ll fill in on your next update.</p></div>' : "");
  }
  $("earnBox").addEventListener("click", function (e) {
    var b = e.target.closest("[data-e],[data-er]"); if (!b) return;
    if (b.hasAttribute("data-er")) { earnRange = b.getAttribute("data-er"); renderEarnings(); return; }
    updateEarnings(false);
  });

  // ---------- Goals ----------
  var GT = {
    members: { label: "Total members", comm: true, money: false },
    newmem: { label: "New members", comm: true, money: false },
    paid: { label: "Paying members", comm: true, money: false },
    income: { label: "Money from my community, between two dates", comm: true, money: true, range: true },
    earnrange: { label: "Referral earnings, between two dates", comm: false, money: true, range: true },
    mrr: { label: "Monthly income (recurring)", comm: true, money: true },
    mrrall: { label: "Monthly income, all my communities together", comm: false, money: true },
    earn30: { label: "Referral earnings, last 30 days (rolling)", comm: false, money: true }
  };
  var goalForm = null, goalDel = null;
  function goals() { SM.goals = SM.goals || []; return SM.goals; }
  function commName(slug) { var d = SM.data[slug]; return d ? d.name : slug; }
  function mrrOf(d) { var mo = 0, yr = 0; (d.members || []).forEach(function (m) { if (!m.paid || m.trial) return; if (m.interval === "year") yr += m.amount || 0; else mo += m.amount || 0; }); return Math.round(mo + yr / 12); }
  function mrrParts() { return (SM.comms || []).filter(function (c) { return SM.data[c] && SM.data[c].isOwner; }).map(function (c) { return { name: commName(c), v: mrrOf(SM.data[c]) }; }); }
  function goalNow(g) {
    if (g.type === "earn30") { var r = E().data; return r ? Number((r.payout || {}).last30 || 0) : null; }
    if (g.type === "earnrange") {
      if (!E().data) return null;
      var a0 = dayStart(g.start), a1 = g.by ? dayEnd(g.by) : Infinity;
      return (E().ledger.pays || []).filter(function (p) { return p.t >= a0 && p.t <= a1; }).reduce(function (a, p) { return a + p.a; }, 0);
    }
    if (g.type === "mrrall") { var own = mrrParts(); return own.length ? own.reduce(function (a, x) { return a + x.v; }, 0) : null; }
    if (g.type === "income") {
      var dd = SM.data[g.comm]; if (!dd || !dd.isOwner) return null;
      var b0 = dayStart(g.start), b1 = Math.min(g.by ? dayEnd(g.by) : Infinity, Date.now()), sum = 0;
      dd.members.forEach(function (m) { if (!m.paid || m.trial) return; payments(m).forEach(function (p) { if (p.t >= b0 && p.t <= b1) sum += p.a; }); });
      return sum;
    }
    var d = SM.data[g.comm]; if (!d) return null;
    var people = d.members.filter(function (m) { return !isStaff(m); });
    if (g.type === "members") return d.total || people.length;
    if (g.type === "newmem") { var t0 = dayStart(g.start); return people.filter(function (m) { return new Date(m.joined).getTime() >= t0; }).length; }
    if (g.type === "paid") return people.filter(function (m) { return m.paid && !m.trial; }).length;
    if (g.type === "mrr") return d.isOwner ? mrrOf(d) : null;
    return null;
  }
  function goalRate(g) { // per day, from the last 14 days
    var d = SM.data[g.comm]; if (!d) return 0;
    var cut = Date.now() - 14 * 86400000;
    var people = d.members.filter(function (m) { return !isStaff(m); });
    if (g.type === "members" || g.type === "newmem") return people.filter(function (m) { return new Date(m.joined).getTime() >= cut; }).length / 14;
    if (g.type === "paid") return people.filter(function (m) { var u = upgradedAt(m); return m.firstPay && u && new Date(u).getTime() >= cut; }).length / 14;
    return 0;
  }
  function fmt(g, v) { return GT[g.type].money ? money(v) : Number(v).toLocaleString(); }
  function goalFor(g) {
    var what = GT[g.type] ? GT[g.type].label : "";
    if (g.type === "mrrall") return "All your communities · Monthly income (recurring)";
    if (GT[g.type] && GT[g.type].comm) return "For " + commName(g.comm) + " · " + what;
    return what + " · all your referral links";
  }
  function goalTitle(g) {
    if (g.name) return g.name;
    if (g.type === "income") return "Money from " + commName(g.comm) + ", " + nice(g.start) + " to " + nice(g.by);
    if (g.type === "earnrange") return "Referral earnings, " + nice(g.start) + " to " + nice(g.by);
    return GT[g.type].label + (GT[g.type].comm ? " in " + commName(g.comm) : "");
  }
  function burst() {
    phoenix(); if (SM.sounds !== false && window.SMS) SMS.play("goal");
    var c = document.createElement("div"); c.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:99;overflow:hidden";
    var em = ["🎉", "✨", "💖", "🥂", "⭐"];
    for (var i = 0; i < 60; i++) { var sp = document.createElement("span"); sp.textContent = em[i % em.length]; sp.style.cssText = "position:absolute;top:-40px;left:" + Math.random() * 100 + "%;font-size:" + (18 + Math.random() * 22) + "px;transition:transform " + (2 + Math.random() * 2) + "s ease-in, opacity 4s"; c.appendChild(sp); }
    document.body.appendChild(c);
    requestAnimationFrame(function () { requestAnimationFrame(function () { [].forEach.call(c.children, function (sp) { sp.style.transform = "translateY(" + (window.innerHeight + 80) + "px) rotate(" + (Math.random() * 720 - 360) + "deg)"; sp.style.opacity = "0.2"; }); }); });
    setTimeout(function () { c.remove(); }, 4500);
  }
  function delBtn(g) { return goalDel === g.id ? '<span class="confirm">Delete this goal? <button class="btn small primary" type="button" data-gl="delyes" data-id="' + esc(g.id) + '">Yes, delete</button><button class="btn small ghost" type="button" data-gl="delno">Keep it</button></span>' : '<button class="btn small ghost" type="button" data-gl="del" data-id="' + esc(g.id) + '">Delete</button>'; }
  function renderGoals() {
    var box = $("goalBox"); if (!box) return;
    var list = goals(), now = Date.now(), newlyMet = false;
    var html = '<div class="card intro"><div class="cardhead"><h2>Your goals</h2>' + (goalForm ? "" : '<button class="btn gold small" type="button" data-gl="add">Add a goal</button>') + "</div><p>Set a goal and watch it fill up. It moves every time you tap ↻ Update.</p>" + (list.some(function (g) { return GT[g.type] && GT[g.type].money; }) ? skoolNote("Money goals use the same Skool numbers as your earnings tabs.") : "") + "</div>";
    if (goalForm) {
      var f = goalForm;
      html += '<div class="card"><div class="gform">' +
        '<label>What are you going for?<select id="gType">' + Object.keys(GT).map(function (k) { return '<option value="' + k + '"' + (f.type === k ? " selected" : "") + ">" + esc(GT[k].label) + "</option>"; }).join("") + "</select></label>" +
        (GT[f.type].comm ? '<label>Which community?<select id="gComm">' + SM.comms.map(function (c) { return '<option value="' + esc(c) + '"' + (f.comm === c ? " selected" : "") + ">" + esc(commName(c)) + "</option>"; }).join("") + "</select></label>" : "") +
        "<label>Your goal" + (GT[f.type].money ? " (in dollars)" : "") + '<input type="number" min="1" id="gTarget" value="' + esc(f.target || "") + '" placeholder="' + (GT[f.type].money ? "Like 1000" : "Like 250") + '"></label>' +
        (f.type === "mrrall" ? '<p class="meta">Adds up the monthly income from every community you own in She Manages. Yearly plans count as a twelfth each month. Tap ↻ Update in each one to keep it fresh.</p>' : "") +
        (GT[f.type].range ? '<label>From<input type="date" id="gFrom" value="' + esc(f.from || "") + '"></label>' : "") +
        "<label>" + (GT[f.type].range ? "To" : "By when?") + '<input type="date" id="gBy" value="' + esc(f.by || "") + '"></label>' +
        (f.type === "earnrange" ? '<p class="meta">She Manages counts referral money it sees come in from the day you first opened 💸 Earnings. Money from before that day won\u2019t show here.</p>' : "") +
        '<label>Name it (optional)<input type="text" id="gName" value="' + esc(f.name || "") + '" placeholder="Like 250 by the end of the year"></label>' +
        '<div class="row"><button class="btn primary" type="button" data-gl="save">Save goal</button><button class="btn ghost" type="button" data-gl="cancel">Cancel</button></div></div></div>';
    }
    if (!list.length && !goalForm) html += '<div class="empty">No goals yet. Tap Add a goal to set your first one.</div>';
    list.forEach(function (g) {
      var cur = goalNow(g), tgt = GT[g.type].money ? g.target * 100 : g.target;
      if (cur == null) {
        var why = (g.type === "earn30" || g.type === "earnrange") ? "Open Referral Earnings and tap Update to see this one." : g.type === "mrrall" ? "Pick each community you own at the top and tap ↻ Update to see this one." : ((g.type === "mrr" || g.type === "income") && SM.data[g.comm] && !SM.data[g.comm].isOwner) ? "Only the owner can see money for this community." : "Pick " + commName(g.comm) + " at the top and tap ↻ Update to see this one.";
        html += '<div class="goal"><div class="gname">' + esc(goalTitle(g)) + '</div><div class="gfor">' + esc(goalFor(g)) + '</div><p class="gpace">' + esc(why) + '</p><div class="gacts">' + delBtn(g) + "</div></div>"; return;
      }
      var pct = Math.max(0, Math.min(100, tgt ? cur / tgt * 100 : 0)), met = cur >= tgt;
      if (met && !g.metAt) { g.metAt = now; newlyMet = true; }
      var left = tgt - cur, end = g.by ? dayEnd(g.by) : 0, days = end ? Math.max(0, (end - now) / 86400000) : 0, pace = "";
      if (met) pace = "You did it" + (g.metAt ? " on " + new Date(g.metAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "") + "! Take a moment and let that land.";
      else if (end && now > end) pace = "This one ended on " + nice(g.by) + ". You got " + fmt(g, cur) + " of the way there. Ready to set the next one?";
      else {
        var rate = goalRate(g);
        if (rate > 0 && !GT[g.type].money) {
          var eta = now + left / rate * 86400000, etaS = new Date(eta).toLocaleDateString(undefined, { month: "short", day: "numeric" });
          pace = "At your pace from the last 2 weeks, you'll get there around " + etaS + ".";
          if (end) pace += eta <= end ? " That's before your date ✦" : " To make it by " + nice(g.by) + ", you'd need about " + (Math.ceil(left / Math.max(days, 1) * 10) / 10) + " a day.";
        } else if (end && days > 0) pace = fmt(g, left) + " to go by " + nice(g.by) + "." + (g.type === "mrr" || g.type === "mrrall" ? "" : " That's about " + fmt(g, Math.ceil(left / Math.max(days, 1))) + " a day.");
        else pace = fmt(g, left) + " to go.";
      }
      html += '<div class="goal' + (met ? " met" : "") + '"><div class="gtop"><div><div class="gname">' + esc(goalTitle(g)) + '</div><div class="gfor">' + esc(goalFor(g)) + '</div></div><div class="gnum">' + fmt(g, cur) + " <small>of " + fmt(g, tgt) + (g.by ? " · by " + esc(nice(g.by)) : "") + "</small></div></div>" +
        '<div class="gbar"><i style="width:' + pct.toFixed(1) + '%"></i></div><p class="gpace">' + Math.floor(pct) + "% there. " + esc(pace) + "</p>" +
        (g.type === "mrrall" ? '<p class="gpace">' + mrrParts().map(function (x) { return esc(x.name) + " " + money(x.v); }).join(" · ") + "</p>" +
          ((SM.comms || []).filter(function (c) { return !SM.data[c]; }).length ? '<p class="meta">Not counted yet: ' + esc((SM.comms || []).filter(function (c) { return !SM.data[c]; }).map(commName).join(", ")) + ". Pick it at the top and tap ↻ Update.</p>" : "") : "") +
        '<div class="gacts">' + (met ? '<button class="btn small gold" type="button" data-gl="copy" data-id="' + esc(g.id) + '">Copy a celebration post</button>' : "") + delBtn(g) + "</div></div>";
    });
    box.innerHTML = html;
    if (newlyMet) { save(); burst(); toast("You hit a goal ✦"); }
  }
  function readGoalForm() {
    if (!goalForm) return;
    goalForm.type = ($("gType") || {}).value || goalForm.type;
    if ($("gComm")) goalForm.comm = $("gComm").value;
    goalForm.target = ($("gTarget") || {}).value || ""; goalForm.by = ($("gBy") || {}).value || ""; goalForm.name = ($("gName") || {}).value || "";
    if ($("gFrom")) goalForm.from = $("gFrom").value || goalForm.from;
  }
  $("goalBox").addEventListener("change", function (e) { if (e.target.id === "gType") { readGoalForm(); if (GT[goalForm.type].range && !goalForm.by) goalForm.by = goalForm.monthEnd; renderGoals(); } });
  $("goalBox").addEventListener("click", function (e) {
    var b = e.target.closest("[data-gl]"); if (!b) return; var a = b.getAttribute("data-gl"), id = b.getAttribute("data-id");
    if (a === "add") {
      var nw = new Date(), fm = ymd(new Date(nw.getFullYear(), nw.getMonth(), 1).getTime()), lm = ymd(new Date(nw.getFullYear(), nw.getMonth() + 1, 0).getTime());
      goalForm = { type: "members", comm: SM.cur || SM.comms[0] || "", target: "", by: "", name: "", from: fm, monthEnd: lm };
    }
    else if (a === "cancel") goalForm = null;
    else if (a === "save") {
      readGoalForm(); var t = Number(goalForm.target);
      if (!(t > 0)) { toast("Add a number for your goal"); return; }
      if (GT[goalForm.type].comm && !goalForm.comm) { toast("Add a community first"); return; }
      if (GT[goalForm.type].range && (!goalForm.from || !goalForm.by)) { toast("Pick both dates"); return; }
      goals().push({ id: "g" + Date.now(), type: goalForm.type, comm: GT[goalForm.type].comm ? goalForm.comm : "", target: t, by: goalForm.by, name: goalForm.name.trim(), start: GT[goalForm.type].range ? goalForm.from : ymd(Date.now()) });
      goalForm = null; save(); toast("Goal set ✦ Let's go!");
    }
    else if (a === "del") goalDel = id;
    else if (a === "delno") goalDel = null;
    else if (a === "delyes") { SM.goals = goals().filter(function (g) { return g.id !== id; }); goalDel = null; save(); }
    else if (a === "copy") {
      var g = goals().find(function (x) { return x.id === id; }); if (!g) return;
      var tgt = GT[g.type].money ? g.target * 100 : g.target;
      var t2 = "🎉 " + bold("WE DID IT!") + "\n\n" + goalTitle(g) + ": " + fmt(g, tgt) + " ✨\n\nThank you for being part of this. Every share, every comment and every invite got us here 💖";
      navigator.clipboard.writeText(t2).then(function () { toast("Copied. Paste it into your post ✦"); }, function () { toast("Couldn't copy. Try again."); });
      return;
    }
    renderGoals();
  });


  // ---------- Growth ----------
  var growDays = 30;
  var SRC = { affiliate: "Invited by a member", skool: "Skool (search and discovery)", direct: "Direct link", external: "Other websites", invite: "Invited by you" };
  function detailName(s) {
    if (!s) return "";
    if (s === "user_profile_page") return "someone's Skool profile";
    if (s === "discovery_search_group_link") return "Skool search";
    if (s === "discovery_browse_group_link") return "browsing Skool Discovery";
    return s;
  }
  function renderGrowth() {
    var d = D(), box = $("growthBox");
    if (!d) { box.innerHTML = emptyNoData(); if ($("planBox")) $("planBox").innerHTML = ""; return; }
    var cut = growDays ? Date.now() - growDays * 86400000 : 0, ids = byId();
    var list = d.members.filter(function (m) { return !isStaff(m) && new Date(m.joined).getTime() >= cut; });
    var groups = {}, details = {}, people = {};
    list.forEach(function (m) {
      var k = m.src || "unknown", g = groups[k] || (groups[k] = { n: 0, paid: 0, money: 0 });
      g.n++; if (m.paid && !m.trial) { g.paid++; g.money += m.interval === "year" ? (m.amount || 0) / 12 : (m.amount || 0); }
      if (m.srcDetail) details[m.srcDetail] = (details[m.srcDetail] || 0) + 1;
      if (k === "affiliate" && m.ref && ids[m.ref]) { var p = people[m.ref] || (people[m.ref] = { who: ids[m.ref], n: 0, paid: 0 }); p.n++; if (m.paid && !m.trial) p.paid++; }
    });
    var keys = Object.keys(groups).sort(function (a, b) { return groups[b].n - groups[a].n; }), max = Math.max.apply(null, keys.map(function (k) { return groups[k].n; }).concat([1]));
    var paidAll = list.filter(function (m) { return m.paid && !m.trial; }).length;
    var showMoney = !!d.isOwner;
    // weekly joins for the last 12 weeks
    var wk = [], labels = [];
    for (var i = 11; i >= 0; i--) {
      var end = Date.now() - i * 7 * 86400000, start = end - 7 * 86400000;
      wk.push(d.members.filter(function (m) { var t = new Date(m.joined).getTime(); return !isStaff(m) && t > start && t <= end; }).length);
      labels.push(new Date(start + 86400000).toLocaleDateString(undefined, { month: "numeric", day: "numeric" }));
    }
    var wmax = Math.max.apply(null, wk.concat([1]));
    var dk = Object.keys(details).sort(function (a, b) { return details[b] - details[a]; });
    var pk = Object.keys(people).sort(function (a, b) { return people[b].n - people[a].n; }).slice(0, 10);
    if ($("planBox")) $("planBox").innerHTML = planHtml(d);
    box.innerHTML =
      '<div class="tiles">' +
        '<div class="tile hero"><div class="k">New members</div><div class="v">' + list.length + '</div><div class="s">' + (growDays === 1 ? "in the last 24 hours" : growDays ? "in the last " + growDays + " days" : "all time") + "</div></div>" +
        '<div class="tile"><div class="k">Upgraded</div><div class="v">' + paidAll + '</div><div class="s">' + (list.length ? Math.round(paidAll / list.length * 100) : 0) + "% of new members pay</div></div>" +
      "</div>" +
      '<div class="cols' + (pk.length ? "" : " single") + '"><div><div class="card"><h3 class="sec">Where they came from</h3><table class="list"><tr><th>Source</th><th></th><th class="r">Joined</th><th class="r">Paying</th>' + (showMoney ? '<th class="r">Per month</th>' : "") + "</tr>" +
        keys.map(function (k) { var g = groups[k]; return "<tr><td>" + esc(SRC[k] || (k === "unknown" ? "Not known" : k)) + '</td><td style="width:30%"><div class="bar"><i style="width:' + Math.round(g.n / max * 100) + '%"></i></div></td><td class="r">' + g.n + '</td><td class="r">' + g.paid + "</td>" + (showMoney ? '<td class="r">' + money(Math.round(g.money)) + "</td>" : "") + "</tr>"; }).join("") +
      "</table>" + (dk.length ? '<p style="margin-top:12px"><strong>Found you through:</strong> ' + dk.map(function (k) { return esc(detailName(k)) + " (" + details[k] + ")"; }).join(", ") + "</p>" : "") + "</div></div>" +
      (pk.length ? '<div class="side"><div class="card"><h3 class="sec">Members who invited them</h3><table class="list"><tr><th>Member</th><th class="r">Joined</th><th class="r">Paying</th></tr>' + pk.map(function (k) { var p = people[k]; return "<tr><td>" + esc(full(p.who)) + '</td><td class="r">' + p.n + '</td><td class="r">' + p.paid + "</td></tr>"; }).join("") + "</table></div></div>" : "") + "</div>" +
      '<div class="card"><h3 class="sec">New members each week</h3><div class="weeks">' + wk.map(function (n) { return '<div style="height:' + Math.round(n / wmax * 100) + '%"><span>' + n + "</span></div>"; }).join("") + '</div><div class="wlbl">' + labels.map(function (l) { return "<span>" + esc(l) + "</span>"; }).join("") + "</div></div>";
  }
  // ---------- Your Growth Plan: reads her own numbers and suggests what to do next ----------
  function growthPlan(d) {
    var day = 86400000, now = Date.now(), ids = byId();
    var people = d.members.filter(function (m) { return !isStaff(m); });
    function within(m, a, b) { var t = new Date(m.joined).getTime(); return t >= now - a * day && t < now - b * day; }
    var last = people.filter(function (m) { return within(m, 30, 0); }), prev = people.filter(function (m) { return within(m, 60, 30); });
    var q = people.filter(function (m) { return within(m, 90, 0); });
    var src = {}; last.forEach(function (m) { var k = m.src || "unknown"; src[k] = (src[k] || 0) + 1; });
    var share = function (k) { return last.length ? (src[k] || 0) / last.length : 0; };
    var isPaid = function (m) { return m.paid && !m.trial; };
    var hasPaid = people.some(isPaid);
    var paidBy = {}; q.forEach(function (m) { var k = m.src || "unknown", g = paidBy[k] || (paidBy[k] = { n: 0, p: 0 }); g.n++; if (isPaid(m)) g.p++; });
    var inv = {}; q.forEach(function (m) { if (m.src === "affiliate" && m.ref && ids[m.ref]) inv[m.ref] = (inv[m.ref] || 0) + 1; });
    var top = Object.keys(inv).sort(function (a, b) { return inv[b] - inv[a]; }).slice(0, 3);
    var unwel = last.filter(function (m) { return !welcomeState(m); }).length;
    var welRate = last.length ? 1 - unwel / last.length : 1;
    var wel = q.filter(function (m) { return welcomeState(m); }), notWel = q.filter(function (m) { return !welcomeState(m); });
    var rate = function (l) { return l.length ? l.filter(isPaid).length / l.length : 0; };
    var dn = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], dc = [0, 0, 0, 0, 0, 0, 0];
    q.forEach(function (m) { dc[new Date(m.joined).getDay()]++; });
    var bestDay = dc.indexOf(Math.max.apply(null, dc));
    var ups = q.filter(function (m) { return m.firstPay && upgradedAt(m); }).map(function (m) { return (new Date(upgradedAt(m)).getTime() - new Date(m.joined).getTime()) / day; }).filter(function (x) { return x >= 0; }).sort(function (a, b) { return a - b; });
    var medUp = ups.length >= 4 ? Math.round(ups[Math.floor(ups.length / 2)]) : null;
    // A giveaway that's live or set to start soon both count, so we never suggest starting one you already have
    var running = contests().some(function (x) { return x.start && (!x.end || dayEnd(x.end) >= now); });
    var works = [], moves = [];
    function pct(x) { return Math.round(x * 100) + "%"; }
    function nm(id) { return ids[id] ? full(ids[id]).split(" ")[0] : "someone"; }

    if (!q.length) return { empty: true };
    // What's working
    var trend = prev.length ? (last.length - prev.length) / prev.length : null;
    if (trend != null && trend >= 0.15) works.push("You're growing. " + last.length + " women joined in the last 30 days, up from " + prev.length + " the month before.");
    else if (trend != null && trend <= -0.15) works.push("Joins slowed down this month, " + last.length + " compared to " + prev.length + " the month before. That happens. It's a sign to give your community a little push.");
    else if (last.length) works.push(last.length + " women joined in the last 30 days. Steady growth.");
    var keys = Object.keys(src).filter(function (k) { return k !== "unknown"; }).sort(function (a, b) { return src[b] - src[a]; });
    if (keys.length && last.length >= 3) {
      var k0 = keys[0], lbl = { affiliate: "your members inviting their friends", skool: "Skool search and Discovery", direct: "your own link", external: "other websites", invite: "people you invited yourself" }[k0] || k0;
      works.push("Your biggest source right now is " + lbl + ": " + pct(share(k0)) + " of new members.");
    }
    if (top.length && inv[top[0]] >= 2) works.push(nm(top[0]) + " brought in " + inv[top[0]] + " people in the last 90 days" + (top[1] && inv[top[1]] >= 2 ? ", and " + nm(top[1]) + " brought " + inv[top[1]] : "") + ". Your members are your best marketing.");
    if (hasPaid && wel.length >= 6 && notWel.length >= 6 && rate(wel) > rate(notWel) + 0.05) works.push("Women you welcomed upgraded more often: " + pct(rate(wel)) + " compared to " + pct(rate(notWel)) + ". Your welcomes matter.");
    if (medUp != null && hasPaid) works.push("Most people who upgrade do it within about " + (medUp <= 1 ? "a day" : medUp + " days") + " of joining. Those first days count.");
    var bestPay = Object.keys(paidBy).filter(function (k) { return k !== "unknown" && paidBy[k].n >= 5; }).sort(function (a, b) { return paidBy[b].p / paidBy[b].n - paidBy[a].p / paidBy[a].n; })[0];
    if (hasPaid && bestPay && paidBy[bestPay].p >= 2) works.push("People who come in through " + (SRC[bestPay] || bestPay).toLowerCase() + " upgrade the most, " + pct(paidBy[bestPay].p / paidBy[bestPay].n) + " of them.");

    // This week's moves (most useful first)
    if (unwel >= 2 && welRate < 0.8) moves.push({ t: "Welcome the " + unwel + " women who haven't been tagged yet", s: "A warm welcome in the first day or two is the easiest way to keep people around.", go: "welcome", b: "Open Welcome" });
    if (top.length && inv[top[0]] >= 2) moves.push({ t: "Thank " + nm(top[0]) + (top[1] && inv[top[1]] >= 2 ? " and " + nm(top[1]) : "") + " in a post", s: "Celebrating your inviters out loud shows everyone else that inviting is noticed.", go: "perks", b: "Open Perks" });
    if (!running && (share("affiliate") >= 0.25 || people.length >= 40)) moves.push({ t: "Start a referral giveaway", s: share("affiliate") >= 0.25 ? "Your members already invite. A giveaway gives them a reason to do it this week." : "You have enough members for a giveaway to get people inviting.", go: "referrals", b: "Set one up" });
    else if (running) {
      var live = contests().some(function (x) { return x.start && dayStart(x.start) <= now && (!x.end || dayEnd(x.end) >= now); });
      moves.push(live ? { t: "Post a giveaway leaderboard update", s: "A quick update mid-giveaway gets people inviting again.", go: "referrals", b: "Open Giveaways" }
        : { t: "Announce your giveaway", s: "Tell everyone what they can win before it starts, so they're ready to invite on day one.", go: "referrals", b: "Open Giveaways" });
    }
    if (share("skool") >= 0.35) moves.push({ t: "Keep your community busy this week", s: "Discovery brings you most of your people, and Skool shows active communities higher. Post daily and ask questions people want to answer.", go: "", b: "" });
    if (share("affiliate") < 0.15 && people.length >= 25) moves.push({ t: "Ask your members to invite a friend", s: "Very few new members come from invites right now. Remind them they can share your community with their own link.", go: "", b: "" });
    if ((share("direct") + share("external")) >= 0.3) moves.push({ t: "Share your link again where it worked", s: "Your own link brings people in. Put it back in your bio, your emails, and the groups you show up in.", go: "", b: "" });
    if (trend != null && trend <= -0.15) moves.push({ t: "Do a 7-day visibility push", s: "Share your community somewhere new every day this week. Small and steady beats one big post.", go: "", b: "" });
    if (hasPaid && medUp != null && medUp <= 7) moves.push({ t: "Mention your paid level in your welcome", s: "Most upgrades happen in the first week, so let new members know what's inside right away.", go: "upgrades", b: "Open Upgrades" });
    if (dc[bestDay] >= 3) moves.push({ t: "Invite people on " + dn[(bestDay + 6) % 7] + " evenings", s: "More people join on " + dn[bestDay] + "s than any other day. Get your invite out the night before.", go: "", b: "" });
    if (!moves.length) moves.push({ t: "Keep doing what you're doing", s: "Your numbers look steady. Keep welcoming, keep posting, and check back next week.", go: "", b: "" });
    return { works: works.slice(0, 3), moves: moves.slice(0, 3), n: q.length };
  }
  function planHtml(d, compact) {
    var p = growthPlan(d);
    if (p.empty) return '<p class="tnone">Your plan shows up once a few people have joined in the last 90 days.</p>';
    var mv = '<ol class="moves">' + p.moves.map(function (m) { return "<li><b>" + esc(m.t) + "</b><span>" + esc(m.s) + "</span>" + (m.go && !compact ? '<button class="tlink more" type="button" data-go="' + m.go + '">' + esc(m.b) + "</button>" : "") + "</li>"; }).join("") + "</ol>";
    if (compact) return mv;
    return '<div class="card plan"><h3 class="sec">' + ic("start") + 'Your growth plan</h3><p class="meta">Made from your own numbers over the last 90 days. It updates as they change.</p>' +
      (p.works.length ? '<h4>What\'s working</h4><ul class="works">' + p.works.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul>" : "") +
      "<h4>Your moves this week</h4>" + mv + "</div>";
  }
  // Month by month: am I growing?
  function renderMonths() {
    var d = D(), box = $("monthBox"); if (!box) return;
    if (!d) { box.innerHTML = ""; return; }
    var now = new Date(), months = [];
    for (var i = 5; i >= 0; i--) {
      var st = new Date(now.getFullYear(), now.getMonth() - i, 1), en = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      months.push({ s: st.getTime(), e: en.getTime(), label: st.toLocaleString(undefined, { month: "short" }), cur: i === 0, joined: 0, ups: 0, refd: 0, money: 0, earn: 0 });
    }
    function slot(t) { for (var k = 0; k < months.length; k++) if (t >= months[k].s && t < months[k].e) return months[k]; return null; }
    d.members.forEach(function (m) {
      if (isStaff(m)) return;
      var j = slot(new Date(m.joined).getTime());
      if (j) { j.joined++; if (m.ref && m.ref !== m.id) j.refd++; }
      if (m.paid && !m.trial) {
        var u = upgradedAt(m), first = payments(m).filter(function (p) { return p.first; })[0];
        var ut = first ? first.t : (u ? new Date(u).getTime() : 0), us = ut && slot(ut); if (us) us.ups++;
        if (d.isOwner) payments(m).forEach(function (p) { var ps = p.t <= Date.now() && slot(p.t); if (ps) ps.money += p.a; });
      }
    });
    var lg = (SM.earn && SM.earn.ledger) || null;
    if (lg) (lg.pays || []).forEach(function (p) { var es = slot(p.t); if (es) es.earn += p.a; });
    var dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), frac = Math.max(now.getDate() / dim, 0.05);
    var rows = [["joined", "New members", false], ["ups", "Upgrades", false], ["refd", "Joined through members' links", false]];
    if (d.isOwner) rows.push(["money", "Money in from members", true]);
    if (lg && (lg.pays || []).length) rows.push(["earn", "Your referral earnings", true]);
    function show(v, isMoney) { return isMoney ? money(v) : String(v); }
    function trend(k, isMoney) {
      if (now.getDate() < 5) return '<span class="meta" style="font-size:13px">Too early to tell</span>';
      var c = months[5], p = months[4], pace = Math.round(c[k] / frac);
      if (!p[k] && !pace) return "";
      var up = pace >= p[k], pct = p[k] ? Math.round((pace - p[k]) / p[k] * 100) : 100;
      return '<span class="trend ' + (up ? "up" : "down") + '">' + (up ? "▲" : "▼") + " " + (p[k] ? Math.abs(pct) + "%" : "new") + "</span>";
    }
    var mx = Math.max.apply(null, months.map(function (m) { return d.isOwner ? m.money : m.joined; }).concat([1]));
    box.innerHTML = '<div class="card"><h3 class="sec">Month by month</h3><p class="meta">Is it growing? This month is so far, and the arrow compares where you’re headed by month’s end with last month.</p>' +
      '<div class="weeks months">' + months.map(function (m) { var v = d.isOwner ? m.money : m.joined; return '<div style="height:' + Math.round(v / mx * 100) + '%"><span>' + (d.isOwner ? money(v) : v) + "</span></div>"; }).join("") + "</div>" +
      '<div class="wlbl">' + months.map(function (m) { return "<span>" + esc(m.label) + "</span>"; }).join("") + "</div>" +
      '<table class="list" style="margin-top:14px"><tr><th></th>' + months.map(function (m) { return '<th class="r">' + esc(m.label) + (m.cur ? " <small>so far</small>" : "") + "</th>"; }).join("") + '<th class="r">This month</th></tr>' +
      rows.map(function (r) { return "<tr><td>" + esc(r[1]) + "</td>" + months.map(function (m) { return '<td class="r">' + show(m[r[0]], r[2]) + "</td>"; }).join("") + '<td class="r">' + trend(r[0], r[2]) + "</td></tr>"; }).join("") +
      "</table>" + (d.isOwner ? '<p class="meta" style="margin-top:8px">The chart shows money in. Money is worked out from renewal dates, so it’s close, not exact.</p>' + skoolNote() + '' : '<p class="meta" style="margin-top:8px">The chart shows new members.</p>') +
      (lg && (lg.pays || []).length ? "" : '<p class="meta">Your referral earnings join this table once Referral Earnings has seen new money come in.</p>') + "</div>";
  }
  $("growRange").addEventListener("click", function (e) {
    var b = e.target.closest("[data-g]"); if (!b) return; growDays = Number(b.getAttribute("data-g"));
    [].forEach.call(this.children, function (x) { x.classList.toggle("on", x === b); }); renderGrowth();
  });

  // ---------- Clear everything ----------
  $("clearRow").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.id === "clearAsk") { this.innerHTML = '<span class="confirm" style="color:#fff">This removes every community and all your checkmarks from this computer. <button class="btn small gold" id="clearYes" type="button">Yes, clear it</button><button class="btn small light" id="clearNo" type="button">Keep it</button></span>'; return; }
    if (b.id === "clearNo") { this.innerHTML = '<button class="btn small ghost light" id="clearAsk" type="button">Clear all She Manages data</button>'; return; }
    if (b.id === "clearYes") {
      SM = { comms: [], cur: "", data: {}, welcomed: {}, celebrated: {}, pts: {}, contests: {}, goals: [], earn: null, tab: "settings" };
      if (hasChrome) chrome.storage.local.remove("sm");
      this.innerHTML = '<button class="btn small ghost light" id="clearAsk" type="button">Clear all She Manages data</button>';
      renderAll(); toast("Cleared");
    }
  });

  // ---------- Communities ----------
  function slugFrom(s) {
    s = String(s || "").trim(); if (!s) return "";
    var m = s.match(/skool\.com\/([^\/?#\s]+)/i); var slug = m ? m[1] : s.replace(/^\/+|\/+$/g, "");
    return /^[a-z0-9-]+$/i.test(slug) && slug.charAt(0) !== "@" ? slug.toLowerCase() : "";
  }
  function renderComms() {
    $("commSel").innerHTML = SM.comms.length ? SM.comms.map(function (s) { var d = SM.data[s]; var n = unseen(s).length; return '<option value="' + esc(s) + '"' + (s === SM.cur ? " selected" : "") + ">" + esc(d ? d.name : s) + (n ? " · " + n + " new" : "") + "</option>"; }).join("") : "<option>Add a community first</option>";
    $("commList").innerHTML = SM.comms.map(function (s) {
      var d = SM.data[s];
      return '<div class="commitem"><div><strong>' + esc(d ? d.name : s) + '</strong><div class="meta" style="font-size:14px">' + (READING[s] ? '<span class="reading">Reading now… this can take a minute or two</span>' : d ? d.total + " members · updated " + esc(ago(d.at)) : "Not read yet") + "</div></div>" +
        (removeAsk === s ? '<span class="confirm">Remove it? <button class="btn small primary" data-c="yes" data-s="' + esc(s) + '">Yes, remove</button><button class="btn small ghost" data-c="no">Keep</button></span>'
          : '<button class="btn small ghost" data-c="ask" data-s="' + esc(s) + '">Remove</button>') + "</div>";
    }).join("");
    var d = D(); $("updated").textContent = d ? "Updated " + ago(d.at) : "";
  }
  $("commList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-c]"); if (!b) return; var a = b.getAttribute("data-c"), s = b.getAttribute("data-s");
    if (a === "ask") removeAsk = s; else if (a === "no") removeAsk = null;
    else if (a === "yes") { SM.comms = SM.comms.filter(function (x) { return x !== s; }); delete SM.data[s]; removeAsk = null; if (SM.cur === s) SM.cur = SM.comms[0] || ""; save(); renderAll(); return; }
    renderComms();
  });
  $("addBtn").addEventListener("click", function () {
    var s = slugFrom($("addLink").value);
    if (!s) { toast("Paste the community's Skool link"); return; }
    if (SM.comms.indexOf(s) < 0) SM.comms.push(s);
    SM.cur = s; $("addLink").value = ""; save(); renderAll(); show("settings"); refresh();
    toast("Added ✦ Paste another link to add one more.");
    setTimeout(function () { try { $("addLink").focus(); } catch (e) {} }, 50);
  });
  $("commSel").addEventListener("change", function () { SM.cur = this.value; save(); renderAll(); if (!D()) refresh(); });

  function emptyNoData() { return SM.comms.length ? '<div class="empty">Tap ↻ Update to read your community.</div>' : '<div class="empty">Add your community first. Tap Today to get started.</div>'; }

  var READING = {};
  function refresh() {
    if (!SM.cur) { toast("Add a community first"); show("today"); return; }
    if (!hasChrome || !chrome.runtime || !chrome.runtime.sendMessage) return;
    var slug = SM.cur; READING[slug] = 1; renderComms();
    $("loading").hidden = false; $("loadingText").textContent = "Reading " + ((SM.data[slug] || {}).name || slug) + "… this can take a minute or two. Keep working, I'll let you know.";
    chrome.runtime.sendMessage({ type: "collect", slug: slug }).then(function (r) {
      $("loading").hidden = true; delete READING[slug]; renderComms();
      if (!r || r.error) {
        toast(r && r.error === "not-admin" ? "You need to be the owner or an admin of that community." : "Couldn't read it. Make sure you're signed in to Skool, then try again.");
        return;
      }
      var old = SM.data[r.slug], news = [];
      // Tapping Update can find things the hourly check would have pinged you about, so share those too
      if (old && old.members) {
        var was = {}; old.members.forEach(function (m) { was[m.id] = m; });
        r.members.forEach(function (m) {
          if (isStaff(m)) return; var o = was[m.id];
          var lvl = m.tier === "vip" ? "VIP" : m.tier === "premium" ? "Premium" : "a paid member";
          var since = Date.now() - 2 * 86400000, rep = function (key, kinds) { return (SM.alerts || []).some(function (a) { return a.at > since && a.slug === r.slug && kinds.indexOf(a.kind) !== -1 && (a.ids || []).indexOf(key) !== -1; }); };
          if (!o && m.paid && !m.trial) { if (!rep(m.id + ":" + m.tier, ["paidjoin", "upgrade"])) news.push({ kind: "paidjoin", slug: r.slug, ids: [m.id + ":" + m.tier], title: "💎 New " + (m.tier === "vip" ? "VIP" : m.tier === "premium" ? "Premium member" : "paid member") + " in " + (r.name || r.slug), msg: full(m) + " just joined as " + lvl + (m.interval === "year" ? ", yearly" : "") + ".", tab: "upgrades" }); }
          else if (!o) { if (!rep(m.id, ["join", "paidjoin"])) news.push({ kind: "join", slug: r.slug, ids: [m.id], title: "👋 New in " + (r.name || r.slug), msg: full(m) + " just joined. Give her a welcome.", tab: "welcome" }); }
          else if (m.paid && !m.trial && (!o.paid || o.trial || o.tier !== m.tier) && !rep(m.id + ":" + m.tier, ["paidjoin", "upgrade"])) news.push({ kind: "upgrade", slug: r.slug, ids: [m.id + ":" + m.tier], title: "🎉 Upgrade in " + (r.name || r.slug), msg: full(m) + " upgraded to " + (m.tier === "vip" ? "VIP" : m.tier === "premium" ? "Premium" : "a paid level") + (m.interval === "year" ? ", yearly" : "") + ".", tab: "upgrades" });
        });
      }
      SM.data[r.slug] = r;
      if (news.length) { var at = Date.now(); SM.alerts = news.map(function (n) { n.at = at; return n; }).concat(SM.alerts || []).slice(0, 40); }
      save(); renderAll();
      var upN = news.filter(function (n) { return n.kind === "upgrade" || n.kind === "paidjoin"; });
      if (news.length) { celebrate(news); if (SM.sounds !== false && window.SMS) SMS.play(upN.length ? "upgrade" : "join"); }
      else toast("Updated ✦");
    }, function () { $("loading").hidden = true; delete READING[slug]; renderComms(); toast("Couldn't read it. Try again."); });
  }
  $("refreshBtn").addEventListener("click", refresh);

  // ---------- Tabs ----------
  function show(name) {
    if (name === "backup") {
      show("settings");
      setTimeout(function () { var b = $("backupBtn"); if (!b) return; b.scrollIntoView({ behavior: "smooth", block: "center" }); b.classList.add("flash"); setTimeout(function () { b.classList.remove("flash"); }, 2400); }, 120);
      return;
    }
    if (SM.tab !== name) { try { window.scrollTo(0, 0); var ct = document.querySelector(".content"); if (ct) ct.scrollTop = 0; } catch (e) {} }
    SM.tab = name;
    if (name === "money" || name === "earnings") { delete VIEW[seenKey(name)]; if (name === "money") renderMoney(); else renderEarnings(); renderNewNav(); }
    try { if (location.hash.slice(1) !== name) history.replaceState(null, "", "#" + name); } catch (e) {}
    var inMem = name === "members" || name === "welcome" || name === "upgrades";
    document.querySelectorAll(".tabs [data-tab]").forEach(function (t) { var tb = t.getAttribute("data-tab"); t.classList.toggle("on", tb === name || (inMem && tb === "members")); });
    var mt = $("memTabs"); if (mt) { mt.hidden = !inMem; mt.querySelectorAll("[data-mt]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-mt") === name); }); }
    document.querySelectorAll(".pane").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== name; });
    $("manageBtn").classList.toggle("on", name === "settings");
    save();
    if (name === "settings" && !SM.notifySeen) { SM.notifySeen = true; save(); }
    if (name === "today") renderToday();
    if (name === "inbox") { renderInbox(); if (IB().v !== 2 || Date.now() - (IB().at || 0) > 600000) updateInbox(true); }
    if (name === "perks") renderPerks();
    if (name === "members") renderMembers();
    if (name === "goals") renderGoals();
    if (name === "earnings" || name === "goals") { var ed = E().data; if (!ed || Date.now() - ed.at > 4 * 3600000) updateEarnings(true); }
  }
  document.querySelector(".sbtop h1").addEventListener("click", function () { show("today"); });
  // Members holds three tabs: All members, Welcome and Upgrades. The sidebar shows their numbers added up.
  $("memTabs").addEventListener("click", function (e) { var b = e.target.closest("[data-mt]"); if (b) show(b.getAttribute("data-mt")); });
  function syncMemCount() { var n = (Number(($("cWelcome") || {}).textContent) || 0) + (Number(($("cUpgrades") || {}).textContent) || 0); var c = $("cMembers"); if (c) c.textContent = n || ""; }
  try { var memObs = new MutationObserver(syncMemCount); ["cWelcome", "cUpgrades"].forEach(function (id) { if ($(id)) memObs.observe($(id), { childList: true, characterData: true, subtree: true }); }); } catch (e) {}
  // Links inside the growth plan (Open Perks, Set one up, Open Upgrades and the rest)
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#planBox [data-go]"); if (!b) return;
    show(b.getAttribute("data-go")); window.scrollTo(0, 0);
  });
  $("manageBtn").addEventListener("click", function () { show(SM.tab === "settings" && SM.cur ? "welcome" : "settings"); });
  document.querySelector(".tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) show(b.getAttribute("data-tab")); });

  function renderAll() { renderComms(); renderNotify(); renderToday(); renderTodo(); renderWelcome(); renderUpgrades(); renderPerks(); renderReferrals(); renderMoney(); renderGrowth(); renderMonths(); renderContest(); renderEarnings(); renderGoals(); renderInbox(); renderMembers(); renderFrom(); renderNewNav(); if (typeof syncMemCount === "function") syncMemCount(); }
  // ---------- Inbox: comments, mentions and messages, answered right here ----------
  var inboxBusy = false, replyOpen = null, threads = {}, ibFilter = "all";
  function IB() { SM.inbox = SM.inbox || { at: 0, notes: [], chats: [] }; SM.inboxDone = SM.inboxDone || {}; return SM.inbox; }
  function inboxItems() {
    var ib = IB(), done = SM.inboxDone, items = [];
    (ib.notes || []).forEach(function (n) { if (!done["n:" + n.id] && !n.handled) items.push({ k: "n:" + n.id, type: "note", t: Date.parse(n.at) || 0, x: n }); });
    (ib.chats || []).forEach(function (c) { if (c.lastFromThem && !done["c:" + c.id + ":" + c.at]) items.push({ k: "c:" + c.id + ":" + c.at, type: "chat", t: Date.parse(c.at) || 0, x: c }); });
    return items.sort(function (a, b) { return b.t - a.t; });
  }
  function toastLink(msg, link) {
    var t = document.createElement("div"); t.className = "toast linktoast";
    t.innerHTML = esc(msg) + (link ? ' <a href="' + esc(link) + '" target="_blank" rel="noopener">See it in Skool ↗</a>' : "");
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 9000);
  }
  function inboxCount() { return inboxItems().length; }
  function sentItems() { return (SM.inboxSent || []).slice().sort(function (a, b) { return b.sentAt - a.sentAt; }); }
  function updateInbox(quiet) {
    if (inboxBusy || !hasChrome || !chrome.runtime.sendMessage) return;
    inboxBusy = true; renderInbox();
    chrome.runtime.sendMessage({ type: "inbox" }).then(function (r) {
      inboxBusy = false;
      if (!r || r.error) { if (!quiet) toast("Couldn't read your inbox. Make sure you're signed in to Skool."); renderInbox(); return; }
      SM.inbox = r; save(); renderInbox(); renderNav && renderNav();
      if (!quiet) toast("Inbox updated ✦");
    }, function () { inboxBusy = false; renderInbox(); });
  }
  function ibPic(x) { return x.pic ? '<img src="' + esc(x.pic) + '" alt="">' : '<div class="ph">' + esc((x.who || "?").charAt(0)) + "</div>"; }
  function renderInbox() {
    var box = $("inboxBox"); if (!box) return;
    var ib = IB(), items = inboxItems(), shown = items.filter(function (i) { return ibFilter === "all" || (ibFilter === "chat" ? i.type === "chat" : i.type === "note"); });
    var nC = items.filter(function (i) { return i.type === "note"; }).length, cC = items.length - nC, sent = sentItems();
    var h = '<div class="card intro"><div class="cardhead"><h2>Inbox</h2><button class="btn gold small" type="button" data-ib="update"' + (inboxBusy ? " disabled" : "") + ">" + (inboxBusy ? "Reading…" : "↻ Update inbox") + "</button></div>" +
      "<p>Comments, mentions and messages from Skool that are waiting on you, across all your communities. Reply right here. Nothing is sent until you tap Send.</p>" +
      (ib.at ? '<p class="meta">Updated ' + esc(ago(new Date(ib.at).toISOString())) + ".</p>" : "") +
      '<div class="seg ibseg">' + [["all", "Waiting (" + items.length + ")"], ["note", "Comments & mentions (" + nC + ")"], ["chat", "Messages (" + cC + ")"], ["sent", "Replied (" + sent.length + ")"]].map(function (f) { return '<button type="button" data-ibf="' + f[0] + '" class="' + (ibFilter === f[0] ? "on" : "") + '">' + f[1] + "</button>"; }).join("") + "</div></div>";
    if (ibFilter === "sent") {
      if (!sent.length) h += '<div class="empty">Replies you send from here show up in this list, with a link to see them in Skool.</div>';
      sent.forEach(function (r) {
        h += '<div class="card ibitem sent"><div class="ibhead">' + ibPic(r) + '<div class="ibwho"><b>' + esc(r.who || "Someone") + '</b><span>' + esc(r.type === "chat" ? "Message" : "Comment") + (r.group ? " · " + esc(r.group) : "") + " · replied " + esc(ago(new Date(r.sentAt).toISOString())) + '</span></div></div>' +
          (r.orig ? '<div class="ibtext ibquote">' + esc(r.orig) + "</div>" : "") + '<div class="ibtext ibmine"><span class="wn-v">You wrote</span><br>' + esc(r.reply) + "</div>" +
          '<div class="row">' + (r.link ? '<a class="btn primary small" href="' + esc(r.link) + '" target="_blank" rel="noopener">See it in Skool ↗</a>' : "") + "</div></div>";
      });
      box.innerHTML = h; renderNav(); return;
    }
    if (!ib.at) h += '<div class="empty">Tap Update inbox to bring in your comments, mentions and messages.</div>';
    else if (!shown.length) h += '<div class="empty">You\'re all caught up. ✦</div>';
    shown.forEach(function (it) {
      var x = it.x, isChat = it.type === "chat", open = replyOpen === it.k;
      var label = isChat ? "Message" : (/mention/.test(x.action) ? "Mentioned you" : /reply/.test(x.action) ? "Replied to you" : "Commented");
      h += '<div class="card ibitem' + (isChat ? " chat" : "") + '"><div class="ibhead">' + ibPic(x) + '<div class="ibwho"><b>' + esc(x.who || "Someone") + '</b><span>' + esc(label) + (x.group ? " · " + esc(x.group) : "") + " · " + esc(ago(new Date(it.t).toISOString())) + (isChat && x.unread ? ' · <span class="newdot">' + x.unread + " new</span>" : "") + "</span></div></div>" +
        (isChat && open && threads[x.id] && !threads[x.id].error ? "" : '<div class="ibtext">' + esc(isChat ? x.last : x.text) + "</div>");
      if (isChat && open && threads[x.id]) h += '<div class="ibthread">' + (threads[x.id].error ? "<p class=\"meta\">Couldn't load the conversation.</p>" : threads[x.id].msgs.map(function (m) { return '<div class="ibmsg' + (m.mine ? " mine" : "") + '">' + esc(m.text) + "</div>"; }).join("")) + "</div>";
      if (open) h += '<div class="ibbar"><button type="button" data-fmt="b" title="Bold"><b>B</b></button><button type="button" data-fmt="i" title="Italic"><i>I</i></button><button type="button" data-fmt="bi" title="Bold italic"><b><i>BI</i></b></button><button type="button" data-fmt="ins" data-v="✦ ">✦</button>' +
        ["💛", "✨", "🎉", "🙏", "🔥", "😊", "🙌", "💜"].map(function (e2) { return '<button type="button" data-fmt="ins" data-v="' + e2 + '">' + e2 + "</button>"; }).join("") +
        (x.link ? '<button type="button" class="ibmedia" data-fmt="media" data-link="' + esc(x.link) + '">📷 🎙 Photo or voice note</button>' : "") + "</div>" +
        '<textarea class="ibreply" id="ibText" rows="3" placeholder="' + (isChat ? "Write your message" : "Write your reply") + '"></textarea>' +
        '<div class="row"><button class="btn primary" type="button" data-ib="send" data-k="' + esc(it.k) + '">Send</button><button class="btn ghost" type="button" data-ib="cancel">Cancel</button>' + (x.link ? '<a class="btn small" href="' + esc(x.link) + '" target="_blank" rel="noopener">' + (isChat ? "Open conversation ↗" : "See the post ↗") + "</a>" : "") + "</div>";
      else h += '<div class="row"><button class="btn primary small" type="button" data-ib="reply" data-k="' + esc(it.k) + '">Reply</button>' +
        (x.link ? '<a class="btn small" href="' + esc(x.link) + '" target="_blank" rel="noopener">' + (isChat ? "Open conversation ↗" : "See the post ↗") + "</a>" : "") +
        '<button class="btn small ghost" type="button" data-ib="done" data-k="' + esc(it.k) + '">Mark done</button></div>';
      h += "</div>";
    });
    box.innerHTML = h;
    var c = $("cInbox"); if (c) c.textContent = items.length ? String(items.length) : "";
  }
  function renderNav() { var c = $("cInbox"); if (c) { var n = inboxCount(); c.textContent = n ? String(n) : ""; } }
  // Bold and italic the way Skool posts show them everywhere: Unicode letters, so they look the same in comments and DMs
  function fancy(str, kind) {
    var base = kind === "b" ? [0x1D5D4, 0x1D5EE, 0x1D7EC] : kind === "i" ? [0x1D608, 0x1D622, null] : [0x1D63C, 0x1D656, null];
    return Array.from(str).map(function (ch) {
      var c = ch.charCodeAt(0);
      if (c >= 65 && c <= 90) return String.fromCodePoint(base[0] + c - 65);
      if (c >= 97 && c <= 122) return String.fromCodePoint(base[1] + c - 97);
      if (c >= 48 && c <= 57 && base[2]) return String.fromCodePoint(base[2] + c - 48);
      return ch;
    }).join("");
  }
  $("inboxBox").addEventListener("mousedown", function (e) { if (e.target.closest("[data-fmt]")) e.preventDefault(); });
  $("inboxBox").addEventListener("click", function (e) {
    var f = e.target.closest("[data-fmt]");
    if (f) {
      var ta = $("ibText"); if (!ta) return;
      var kind = f.getAttribute("data-fmt"), a0 = ta.selectionStart, a1 = ta.selectionEnd, v = ta.value;
      if (kind === "media") {
        var txt = v.trim();
        (txt && navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.resolve()).then(function () {
          window.open(f.getAttribute("data-link"), "_blank", "noopener");
          toast(txt ? "Your reply is copied. Paste it in Skool and add your photo or voice note there." : "Opening it in Skool so you can add a photo or voice note.");
        });
        return;
      }
      if (kind === "ins") { var ins = f.getAttribute("data-v"); ta.value = v.slice(0, a0) + ins + v.slice(a1); ta.selectionStart = ta.selectionEnd = a0 + ins.length; ta.focus(); return; }
      if (a0 === a1) { toast("Select the words first, then tap " + (kind === "b" ? "B" : kind === "i" ? "I" : "BI")); ta.focus(); return; }
      var out = fancy(v.slice(a0, a1), kind); ta.value = v.slice(0, a0) + out + v.slice(a1); ta.selectionStart = ta.selectionEnd = a0 + out.length; ta.focus(); return;
    }
    var b = e.target.closest("[data-ib],[data-ibf]"); if (!b) return;
    if (b.hasAttribute("data-ibf")) { ibFilter = b.getAttribute("data-ibf"); renderInbox(); return; }
    var a = b.getAttribute("data-ib"), k = b.getAttribute("data-k");
    if (a === "update") return updateInbox(false);
    if (a === "cancel") { replyOpen = null; renderInbox(); return; }
    if (a === "done") { SM.inboxDone[k] = Date.now(); save(); renderInbox(); toast("Marked done ✦"); return; }
    var it = inboxItems().find(function (i) { return i.k === k; }); if (!it) return;
    if (a === "reply") {
      replyOpen = k; renderInbox();
      if (it.type === "chat" && !threads[it.x.id]) chrome.runtime.sendMessage({ type: "thread", channelId: it.x.id }).then(function (r) { threads[it.x.id] = r || { error: 1 }; if (replyOpen === k) { var keep = ($("ibText") || {}).value || ""; renderInbox(); if ($("ibText")) $("ibText").value = keep; } });
      setTimeout(function () { if ($("ibText")) $("ibText").focus(); }, 30);
      return;
    }
    if (a === "send") {
      var text = (($("ibText") || {}).value || "").trim(); if (!text) { toast("Write your reply first"); return; }
      b.disabled = true; b.textContent = "Sending…";
      var p = it.type === "chat" ? { channelId: it.x.id, text: text } : { groupId: it.x.groupId, rootId: it.x.rootId, parentId: it.x.postId, text: text };
      chrome.runtime.sendMessage({ type: "send", kind: it.type === "chat" ? "chat" : "comment", p: p }).then(function (r) {
        if (!r || r.error) { b.disabled = false; b.textContent = "Send"; toast("That didn't send. Try Open in Skool instead."); return; }
        var base = (it.x.link || "").split(String.fromCharCode(63))[0], link = it.type === "chat" ? it.x.link : (r.id && base ? base + String.fromCharCode(63) + "p=" + r.id : it.x.link);
        SM.inboxSent = (SM.inboxSent || []).concat([{ type: it.type, who: it.x.who, pic: it.x.pic, group: it.x.group, orig: (it.type === "chat" ? it.x.last : it.x.text || "").slice(0, 300), reply: text, link: link, sentAt: Date.now() }]).slice(-60);
        SM.inboxDone[k] = Date.now(); replyOpen = null; save(); renderInbox();
        toastLink("Sent ✦", link);
      });
    }
  });
  // ---------- Backup and restore ----------
  $("backupBtn").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify({ app: "she-manages", v: 1, at: Date.now(), sm: SM })], { type: "application/json" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "She Manages backup.json"; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    SM.backupAt = Date.now(); save(); if (typeof renderToday === "function") { renderToday(); renderTodo(); }
    toast("Backed up ✦ Put it in your She Manages folder and replace the old one");
  });
  var pendingRestore = null;
  $("restoreBtn").addEventListener("click", function () { $("restoreFile").value = ""; $("restoreFile").click(); });
  $("restoreFile").addEventListener("change", function () {
    var f = this.files && this.files[0]; if (!f) return;
    f.text().then(function (t) {
      var j; try { j = JSON.parse(t); } catch (e) { j = null; }
      if (!j || j.app !== "she-manages" || !j.sm) { toast("That doesn't look like a She Manages backup"); return; }
      pendingRestore = j.sm;
      $("restoreAsk").innerHTML = '<p class="confirm" style="color:#fff">This replaces what’s in She Manages now with your backup from ' + esc(new Date(j.at).toLocaleDateString()) + '. <button class="btn small gold" id="restoreYes" type="button">Yes, restore it</button><button class="btn small light" id="restoreNo" type="button">Cancel</button></p>';
    });
  });
  $("restoreAsk").addEventListener("click", function (e) {
    if (e.target.id === "restoreNo") { pendingRestore = null; this.innerHTML = ""; return; }
    if (e.target.id === "restoreYes" && pendingRestore) { SM = Object.assign({ comms: [], cur: "", data: {}, welcomed: {}, celebrated: {}, pts: {}, contests: {}, goals: [] }, pendingRestore); pendingRestore = null; this.innerHTML = ""; save(); renderAll(); show(SM.tab || "welcome"); toast("Restored ✦"); }
  });

  // ---------- Membership lock: She Manages comes with She Promotes VIP, or Embody Wealth Premium and VIP ----------
  var FROM = {
    sp: { name: "She Promotes\u2122", about: "https://www.skool.com/she-promotes/about", plans: "https://www.skool.com/she-promotes/plans", level: "VIP" },
    ew: { name: "Embody Wealth", about: "https://www.skool.com/embody-wealth/about", plans: "https://www.skool.com/embody-wealth/plans", level: "Premium or VIP" }
  };
  var ACCESS = null;
  function lockView(a) {
    var st = (a && a.state) || "error", msg;
    var both = '<p>She Manages comes with She Promotes\u2122 VIP, or Embody Wealth Premium and VIP.</p><p>See your whole Skool community in one place: who\'s new, who upgraded, your inbox, your referral giveaways, your money and your goals.</p>';
    var btns = function (kind) { return '<div class="row"><a class="btn gold" href="' + FROM.sp[kind] + '" target="_blank" rel="noopener">' + (kind === "plans" ? "Upgrade in She Promotes\u2122" : "Join She Promotes\u2122") + '</a><a class="btn gold" href="' + FROM.ew[kind] + '" target="_blank" rel="noopener">' + (kind === "plans" ? "Upgrade in Embody Wealth" : "Join Embody Wealth") + '</a></div><div class="row"><button class="btn ghost" type="button" data-lk="again">I upgraded. Check again</button></div>'; };
    if (st === "checking") msg = "<p>Checking your membership…</p>";
    else if (st === "signin") msg = '<p>Log in to Skool in this Chrome first, then come back.</p><div class="row"><a class="btn gold" href="https://www.skool.com/login" target="_blank" rel="noopener">Open Skool</a><button class="btn ghost" type="button" data-lk="again">Check again</button></div>';
    else if (st === "premium" || st === "free") msg = both + (st === "premium" ? "<p>You're already Premium in She Promotes\u2122, so you're one step away.</p>" : "") + btns("plans");
    else if (st === "notmember") msg = both + btns("about");
    else msg = '<p>I couldn\u2019t check your membership just now. Make sure you\u2019re logged in to Skool, then try again.</p><div class="row"><button class="btn gold" type="button" data-lk="again">Check again</button></div>';
    $("lockMsg").innerHTML = msg;
  }
  // Where did you get She Manages? Only asked when both communities give access. It only decides where reviews and ideas go.
  function getFrom() { return hasChrome ? chrome.storage.local.get("smFrom").then(function (o) { return o.smFrom || ""; }, function () { return ""; }) : Promise.resolve(""); }
  function setFrom(k) { if (hasChrome) chrome.storage.local.set({ smFrom: k }); applyFrom(k); }
  function applyFrom(k) {
    var f = FROM[k] || FROM.sp, r = $("reviewLink"), idea = $("ideaLink");
    if (r) { r.href = f.about; var sp = r.querySelector("span:last-child"); if (sp) sp.textContent = "I'd love a review on the " + f.name + " About page."; }
    if (idea) idea.href = idea.href.replace(/&from=[a-z]+/, "") + "&from=" + (k || "sp");
    applyFrom.cur = k;
    if (typeof renderFrom === "function") renderFrom();
  }
  function pickFrom(a) {
    var list = (a && a.from && a.from.length) ? a.from : ["sp"];
    return getFrom().then(function (cur) {
      if (list.length === 1) { if (cur !== list[0]) setFrom(list[0]); else applyFrom(cur); return; }
      if (list.indexOf(cur) > -1) { applyFrom(cur); return; }
      return new Promise(function (res) {
        $("lock").hidden = false;
        $("lockMsg").innerHTML = '<p><b>Where did you get She Manages\u2122?</b></p><div class="row"><button class="btn gold" type="button" data-from="sp">She Promotes\u2122</button><button class="btn gold" type="button" data-from="ew">Embody Wealth</button></div><p class="meta">This just tells us where to send your reviews and ideas. Your communities and numbers stay the same.</p>';
        pickFrom.done = function (k) { setFrom(k); $("lock").hidden = true; res(); };
      });
    });
  }
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-from]"); if (!b) return; var k = b.getAttribute("data-from"); if (pickFrom.done && !$("lock").hidden) { var d = pickFrom.done; pickFrom.done = null; d(k); } else { setFrom(k); toast("Saved \u2726"); } });
  function renderFrom() {
    var box = $("fromBox"); if (!box) return;
    var list = (ACCESS && ACCESS.from) || [], k = applyFrom.cur || "sp";
    box.hidden = !list.length;
    box.innerHTML = '<h2>Where you got She Manages</h2><p>' + esc((FROM[k] || FROM.sp).name) + ". Your reviews and ideas go there. Your communities and numbers stay the same.</p>" +
      (list.length > 1 ? '<div class="row">' + list.map(function (x) { return '<button class="btn small ' + (x === k ? "gold" : "ghost") + '" type="button" data-from="' + x + '">' + esc(FROM[x].name) + "</button>"; }).join("") + "</div>" : "");
  }
  function checkAccess(fresh) {
    if (!hasChrome || !chrome.runtime || !chrome.runtime.sendMessage) return Promise.resolve({ ok: true });
    return chrome.runtime.sendMessage({ type: "access", fresh: !!fresh }).then(function (a) { return a || { state: "error" }; }, function () { return { state: "error" }; });
  }
  $("lock").addEventListener("click", function (e) {
    var b = e.target.closest("[data-lk]"); if (!b) return;
    lockView({ state: "checking" });
    checkAccess(true).then(function (a) { ACCESS = a; if (a.ok) { $("lock").hidden = true; pickFrom(a).then(start); } else lockView(a); });
  });

  var started = false;
  var lastAuto = 0;
  // ---------- Today (home) ----------
  var HOME_CARDS = [
    ["glance", "At a glance"], ["newmem", "New members"], ["upsH", "🎉 Upgrades"], ["money", "Money"], ["growth", "New members by week"], ["refs", "New referrals"], ["goals", "Goals"],
    ["giveaway", "Giveaway"], ["plan", "Your growth plan"], ["milestones", "Milestones"], ["renewals", "Renewals coming up"]
  ];
  var HOME_DEF = ["glance", "plan", "newmem", "upsH", "money", "growth", "refs", "goals", "giveaway"];
  var TODO_CARDS = ["top3", "reminders", "welcome", "perks", "upgrades", "notepad"];
  var customOpen = false;
  // Luxe: line icons instead of emoji
  var EMO = /^(?:[\u2600-\u27BF\u2B00-\u2BFF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDC00-\uDFFF]|\uFE0F|\u200D|\u2728)+\s*/;
  function noEmo(t) { return String(t || "").replace(EMO, ""); }
  var CARD_IC = { glance: "glance", plan: "start", newmem: "newmem", upsH: "upgrades", upgrades: "upgrades", money: "money", growth: "growth", refs: "refs", goals: "goals", giveaway: "referrals", milestones: "milestones", renewals: "renewals", top3: "top3", reminders: "renewals", welcome: "welcome", perks: "perks", notepad: "notepad" };
  function ic(k) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + k + '"/></svg>'; }
  function homeList() { var h = SM.home; if (Array.isArray(h) && SM.homeV === 3) { if (h.indexOf("plan") < 0) h.splice(h.indexOf("glance") + 1, 0, "plan"); SM.homeV = 4; } if (!Array.isArray(h) || SM.homeV !== 4) { h = HOME_DEF.slice(); SM.home = h; SM.homeV = 4; } return h.filter(function (k) { return HOME_CARDS.some(function (c) { return c[0] === k; }); }); }
  function cardName(k) { var c = HOME_CARDS.find(function (x) { return x[0] === k; }); return c ? noEmo(c[1]) : k; }
  function todayKey() { var t = new Date(); return t.getFullYear() + "-" + (t.getMonth() + 1) + "-" + t.getDate(); }
  function welcomeTodo(d) {
    var cut = Date.now() - 14 * 86400000;
    return d.members.filter(function (m) { return !isStaff(m) && new Date(m.joined).getTime() >= cut && !welcomeState(m); }).sort(function (a, b) { return a.joined < b.joined ? 1 : -1; });
  }
  function upgradeTodo(d) { return d.members.filter(function (m) { return !isStaff(m) && m.firstPay && recentUp(m) && !celebrated(m); }); }
  function perkTodo(d) { var out = []; perkCards(d).forEach(function (c) { c.todo.forEach(function (r) { out.push({ r: r, perk: prettyPerk(c.name) }); }); }); return out; }
  function trow(m, title, sub, btn) {
    return '<div class="trow">' + (m ? pic(m) : '<div class="ph">✦</div>') + '<div class="tx"><b>' + esc(title) + "</b>" + (sub ? "<span>" + esc(sub) + "</span>" : "") + "</div>" + (btn || "") + "</div>";
  }
  function tcard(k, title, link, body, wide) {
    return '<div class="card tcard' + (wide ? " wide" : "") + '"><div class="cardhead"><h3>' + (CARD_IC[k] ? ic(CARD_IC[k]) : "") + esc(noEmo(title)) + "</h3>" + (link ? '<button class="tlink more" type="button" data-go="' + link + '">View all</button>' : "") + "</div>" + body + "</div>";
  }
  // Your 3 for today: the three things most likely to move your community forward, ranked fresh every day
  var GO_LBL = { inbox: "Open Inbox", perks: "Open Perks", referrals: "Open Giveaways", upgrades: "Open Upgrades", welcome: "Open Welcome", money: "Open Earnings", growth: "Open Growth", goals: "Open Goals", backup: "Back up now", members: "Open Members" };
  function top3Items(d) {
    var day = 86400000, now = Date.now(), c = [], dk = todayKey(), seed = 0;
    for (var si = 0; si < dk.length; si++) seed += dk.charCodeAt(si);
    var people = d.members.filter(function (m) { return !isStaff(m); });
    var first = function (m) { return (m.first || full(m)).split(" ")[0]; };
    var list = function (arr) { var n = arr.map(first); return n.length <= 2 ? n.join(" and ") : n.slice(0, 2).join(", ") + " and " + (n.length - 2) + " more"; };
    var since = function (t) { return t ? (now - new Date(t).getTime()) / day : 999; };
    var hasPaid = people.some(function (m) { return m.paid && !m.trial; });
    function add(cat, score, k, t, s, go, ppl) { c.push({ cat: cat, score: score, k: k, t: t, s: s, go: go || "", ppl: ppl || null }); }

    // Your own reminders that are due
    var dueR = rems().filter(function (r) { return !r.done && (!r.due || dayStart(r.due) <= now); }).sort(function (a, b) { return (a.due || "") < (b.due || "") ? -1 : 1; });
    if (dueR.length) { var r0 = dueR[0], rm = d.members.find(function (x) { return x.id === r0.mid; }); add("rem", 93, "rem:" + r0.id, r0.text, (rm ? "Your reminder for " + full(rm) + "." : "Your reminder.") + (dueR.length > 1 ? " You have " + (dueR.length - 1) + " more on your To do page." : ""), "", rm ? [rm] : null); }
    // Weekly backup, so nothing gets lost
    var bAge = SM.backupAt ? (now - SM.backupAt) / day : 999;
    if (bAge >= 7) add("backup", bAge >= 14 ? 97 : 91, "backup:" + Math.floor(now / (7 * day)), "Back up She Manages", "Once a week keeps your notes, perks and giveaways safe. Save it in your She Manages folder and replace the old one.", "backup");
    // Money and retention first
    var u = upgradeTodo(d);
    if (u.length) add("up", 95, "up:" + u[0].id, u.length === 1 ? "Celebrate " + full(u[0]) + "'s upgrade" : "Celebrate your " + u.length + " new upgrades", (u.length === 1 ? "" : list(u) + ". ") + "Say thank you out loud. It makes her feel seen and shows everyone else what's inside.", "upgrades");
    var waiting = typeof inboxItems === "function" ? inboxItems() : [];
    if (waiting.length) add("inbox", 90, "inbox:" + waiting.length, "Reply to " + (waiting.length === 1 ? "the 1 person" : "the " + waiting.length + " people") + " waiting on you", "Comments and messages answered within a day turn readers into regulars.", "inbox");
    var w = welcomeTodo(d);
    if (w.length) add("welcome", w.some(function (m) { return since(m.joined) <= 2; }) ? 88 : 70, "welcome", "Welcome " + list(w), "One post tagging " + (w.length === 1 ? "her" : "all of them") + ". The first two days are when people decide to stay.", "welcome");
    var p = perkTodo(d);
    if (p.length) add("perk", 80, "perk:" + p[0].r.key, "Give " + p[0].r.name + " their " + p[0].perk + (p.length > 1 ? " (+" + (p.length - 1) + " more)" : ""), "Keeping your promises is what makes the next person upgrade.", "perks");
    if (d.isOwner) {
      var quiet = people.filter(function (m) { return m.paid && !m.trial && since(m.lastOn) >= 14; }).sort(function (a, b) { return (a.lastOn || "") < (b.lastOn || "") ? -1 : 1; });
      if (quiet.length) add("quiet", 76, "quiet:" + quiet[0].id, "Check in with " + list(quiet.slice(0, 3)), (quiet.length === 1 ? "She's paying but hasn't been in for two weeks." : "They're paying but haven't been in for two weeks.") + " A quick hello now can save a cancellation.", "", quiet.slice(0, 3));
      var renew = people.filter(function (m) { var e = m.periodEnd ? new Date(m.periodEnd).getTime() : 0; return m.paid && !m.trial && e > now && e - now < 3 * day; });
      if (renew.length) add("renew", 66, "renew:" + renew[0].id, "Show " + list(renew.slice(0, 3)) + " some love before renewal day", (renew.length === 1 ? "A comment on her post or a quick tag reminds her why she's here." : "A comment on their posts or a quick tag reminds them why they're here."), "", renew.slice(0, 3));
    }
    if (hasPaid) {
      var warm = people.filter(function (m) { return !m.paid && since(m.joined) >= 3 && since(m.lastOn) <= 3 && (m.lv || 1) >= 2; }).sort(function (a, b) { return (b.lv || 1) - (a.lv || 1); });
      if (warm.length) add("warm", 74, "warm:" + warm[0].id, "Invite " + list(warm.slice(0, 2)) + " to upgrade", (warm.length === 1 ? "She's active and leveling up." : "They're active and leveling up.") + " A personal note about what's inside works better than a post.", "", warm.slice(0, 2));
    }
    // Growth
    var running = contests().filter(function (x) { return x.start && dayStart(x.start) <= now && (!x.end || dayEnd(x.end) >= now); });
    if (running.length) { var gv = running[0], ending = gv.end && dayEnd(gv.end) - now < 5 * day; add("gv", ending ? 84 : 58, "gv:" + gv.id, "Post the " + (gv.name || "giveaway") + " leaderboard", ending ? "It ends soon. A reminder brings in last-minute invites." : "Seeing the race gets people inviting again.", "referrals"); }
    var plan = growthPlan(d);
    if (plan && plan.moves) plan.moves.forEach(function (mv, i) {
      if (/^Welcome|leaderboard|Keep doing/.test(mv.t)) return;
      add("plan" + i, 56 - i * 3, "plan:" + mv.t, mv.t, mv.s, mv.go);
    });
    // Everyday moves that always help, rotating so they don't repeat
    var ever = [
      ["Share your community in 2 places today", "Another community, your stories, your email. New eyes are how you grow.", ""],
      ["Post a question your members want to answer", "Busy communities show higher in Skool, and conversations bring quiet members back.", ""],
      ["Comment on 3 member posts", "When you show up for them, they show up for you.", ""],
      ["Spotlight one member in a post", "Celebrating someone gives everyone a reason to engage and invite.", ""],
      ["Remind members they can invite with their link", "Your members are your best marketing. A quick nudge goes a long way.", ""]
    ];
    for (var e = 0; e < ever.length; e++) { var x = ever[(seed + e) % ever.length]; add("ever" + e, 40 - e, "ever:" + x[0], x[0], x[1], x[2]); }
    c.sort(function (a, b) { return b.score - a.score; });
    var seen = {}, out = [];
    c.forEach(function (x) { if (out.length < 3 && !seen[x.cat]) { seen[x.cat] = 1; out.push(x); } });
    return out;
  }
  function cardHtml(k, d) {
      if (k === "reminders") {
        var rl = rems().filter(function (r) { return !r.done; }).sort(function (a, b) { return (a.due || "9") < (b.due || "9") ? -1 : 1; });
        var tdy = dayStart(ymd(Date.now()));
        return tcard(k, "My reminders", "members", rl.length ? rl.map(function (r) {
          var m = d.members.find(function (x) { return x.id === r.mid; }), late = r.due && dayStart(r.due) < tdy, today = r.due && dayStart(r.due) === tdy;
          return '<div class="trow"><button class="tcheck" type="button" aria-label="Done" data-rem="done" data-id="' + esc(r.id) + '"></button><div class="tx"><b>' + esc(r.text) + "</b><span>" +
            (m ? esc(full(m)) : "") + (r.due ? ' · <em class="' + (late ? "late" : today ? "due" : "") + '">' + (today ? "Today" : late ? "Was due " : "") + (today ? "" : esc(new Date(dayStart(r.due)).toLocaleDateString(undefined, { month: "short", day: "numeric" }))) + "</em>" : "") + "</span>" +
            (m ? '<div class="tppl"><a class="tlink" href="' + esc(profile(m)) + '" target="_blank" rel="noopener">' + esc(m.first || full(m)) + "'s profile ↗</a></div>" : "") + "</div>" +
            '<button class="tlink more" type="button" data-rem="del" data-id="' + esc(r.id) + '">Remove</button></div>';
        }).join("") : '<p class="calm">No reminders. Add one from any member on the Members page.</p>');
      }
      if (k === "glance") {
        var day = 86400000, now0 = Date.now(), rng = Number(SM.homeRange || 7), cut0 = now0 - rng * day, seen = SM.prevSeen || 0;
        var people = d.members.filter(function (m) { return !isStaff(m); });
        var inR = people.filter(function (m) { return new Date(m.joined).getTime() >= cut0; }).length;
        var sinceSeen = seen ? people.filter(function (m) { return new Date(m.joined).getTime() > seen; }).length : 0;
        var paid = people.filter(function (m) { return m.paid && !m.trial; }).length;
        var trials = people.filter(function (m) { return m.paid && m.trial; }).length, comps = people.filter(function (m) { return m.comp; }).length;
        var onPaid = paid + trials + comps, paidSub = trials || comps ? [paid + " paying", trials ? trials + " on a trial" : "", comps ? comps + " free access" : ""].filter(Boolean).join(" · ") : Math.round(paid / Math.max(people.length, 1) * 100) + "% of everyone";
        var upsR = people.filter(function (m) { var t = upgradedAt(m); return m.firstPay && t && new Date(t).getTime() >= cut0; }).length;
        var upsSeen = seen ? people.filter(function (m) { var t = upgradedAt(m); return m.firstPay && t && new Date(t).getTime() > seen; }).length : 0;
        var word = rng === 1 ? "last 24 hours" : rng === 7 ? "last 7 days" : "last 30 days";
        function plus(n) { return n ? ' <span class="plus">+' + n + " since you last looked</span>" : ""; }
        function tl(v, k2, s2, extra) { return '<div class="tile"><div class="k">' + k2 + '</div><div class="v">' + v + (extra || "") + '</div><div class="s">' + s2 + "</div></div>"; }
        return '<div class="glancewrap"><div class="seg small" role="group" aria-label="Time range">' + [[1, "24 hours"], [7, "7 days"], [30, "30 days"]].map(function (r) { return '<button type="button" data-hr="' + r[0] + '" class="' + (rng === r[0] ? "on" : "") + '">' + r[1] + "</button>"; }).join("") + "</div>" +
          '<div class="tiles glance">' + tl(String(d.total || people.length), "Members", "in " + esc(d.name), plus(sinceSeen)) + tl(String(inR), "New members", word) + tl(String(onPaid), "Paid members", paidSub + (onPaid ? '<button type="button" class="tilelink" data-paidlist="1">See who \u203a</button>' : "")) + tl(String(upsR), "Upgrades", word, plus(upsSeen)) + "</div></div>";
      }
      if (k === "newmem" || k === "upsH") {
        var rng2 = Number(SM.homeRange || 7), cut2 = Date.now() - rng2 * 86400000, seen2 = SM.prevSeen || 0, ids2 = byId();
        var w2 = rng2 === 1 ? "in the last 24 hours" : rng2 === 7 ? "in the last 7 days" : "in the last 30 days";
        var list2 = k === "newmem"
          ? d.members.filter(function (m) { return !isStaff(m) && new Date(m.joined).getTime() >= cut2; }).sort(function (a, b) { return a.joined < b.joined ? 1 : -1; })
          : d.members.filter(function (m) { var t = upgradedAt(m); return !isStaff(m) && m.firstPay && t && new Date(t).getTime() >= cut2; }).sort(function (a, b) { return (upgradedAt(a) || "") < (upgradedAt(b) || "") ? 1 : -1; });
        var rows2 = list2.slice(0, 6).map(function (m) {
          var t = k === "newmem" ? m.joined : upgradedAt(m), isNew = seen2 && new Date(t).getTime() > seen2;
          var sub = k === "newmem" ? "Joined " + ago(m.joined) + (m.ref && ids2[m.ref] ? " · invited by " + full(ids2[m.ref]) : "") : (m.tier === "vip" ? "VIP" : "Premium") + (m.interval === "year" ? ", yearly" : "") + " · " + ago(t);
          return '<div class="trow">' + pic(m) + '<div class="tx"><b>' + esc(full(m)) + (isNew ? ' <span class="newdot">New</span>' : "") + "</b><span>" + esc(sub) + "</span></div></div>";
        }).join("");
        return tcard(k, k === "newmem" ? "👋 New members" : "🎉 Upgrades", k === "newmem" ? "welcome" : "upgrades", (list2.length ? '<p class="meta" style="margin:0 0 4px">' + list2.length + " " + w2 + "</p>" + rows2 + (list2.length > 6 ? '<p class="tnone">+ ' + (list2.length - 6) + " more</p>" : "") : '<p class="tnone">None ' + w2 + ".</p>"));
      }
      if (k === "growth") {
        var wks = [], day2 = 86400000, now1 = Date.now();
        for (var w = 7; w >= 0; w--) { var a0 = now1 - (w + 1) * 7 * day2, a1 = now1 - w * 7 * day2; wks.push(d.members.filter(function (m) { var t = new Date(m.joined).getTime(); return !isStaff(m) && t >= a0 && t < a1; }).length); }
        var mx = Math.max.apply(null, wks.concat([1]));
        return tcard(k, "📈 New members by week", "growth", '<div class="weeks">' + wks.map(function (n) { return '<div style="height:' + Math.max(2, Math.round(n / mx * 100)) + '%"><span>' + n + "</span></div>"; }).join("") + '</div><div class="wlbl">' + wks.map(function (n, i) { return "<span>" + (i === 7 ? "This wk" : (7 - i) + "w ago") + "</span>"; }).join("") + "</div>");
      }
      if (k === "top3") {
        var done = (SM.top3 && SM.top3[todayKey()]) || {};
        return tcard(k, "⭐ Your 3 for today", "", top3Items(d).map(function (t) {
          var on2 = !!done[t.k];
          return '<div class="trow' + (on2 ? " done" : "") + '"><button class="tcheck' + (on2 ? " on" : "") + '" type="button" aria-label="Mark done" aria-pressed="' + on2 + '" data-t3="' + esc(t.k) + '">' + (on2 ? "✓" : "") + '</button><div class="tx"><b>' + esc(t.t) + "</b><span>" + esc(t.s) + "</span>" + (t.ppl ? '<div class="tppl">' + t.ppl.map(function (m) { return '<a class="tlink" href="' + esc(profile(m)) + '" target="_blank" rel="noopener">' + esc(m.first || full(m)) + "'s profile ↗</a>"; }).join("") + "</div>" : "") + "</div>" + (t.go ? '<button class="tlink more" type="button" data-go="' + t.go + '">' + esc(GO_LBL[t.go] || "Open") + "</button>" : "") + "</div>";
        }).join(""));
      }
      if (k === "welcome") {
        var w = welcomeTodo(d);
        var autoW = '<p class="meta" style="margin:0 0 4px">Tag them in a post and they move off this list on their own at your next update. Welcomed them another way? Tap Mark welcomed.</p>';
        return tcard(k, "👋 Welcome them in", "welcome", autoW + (w.length ? w.slice(0, 5).map(function (m) {
          var ref = m.ref && byId()[m.ref] ? " · invited by " + full(byId()[m.ref]) : "";
          return trow(m, full(m), "Joined " + ago(m.joined) + ref, '<button class="btn small" type="button" data-hw="' + esc(m.id) + '">Mark welcomed</button>');
        }).join("") + (w.length > 5 ? '<p class="tnone">+ ' + (w.length - 5) + " more</p>" : "") : '<p class="tnone">✦ Everyone\'s been welcomed. Lovely.</p>'));
      }
      if (k === "perks") {
        var p = perkTodo(d);
        return tcard(k, "🎁 Perks to give", "perks", p.length ? p.slice(0, 5).map(function (x) {
          return trow(x.r.m, x.r.name, x.perk + " · " + x.r.why, '<button class="btn small gold" type="button" data-hp="' + esc(x.r.key) + '" data-src="' + x.r.src + '" data-p="' + esc(x.r.pid || x.r.cid || "") + '" data-id="' + esc(x.r.id) + '" data-why="' + esc(x.r.why) + '">Mark given</button>');
        }).join("") : '<p class="tnone">✦ Nobody\'s waiting on a perk.</p>');
      }
      if (k === "refs") {
        var cut = Date.now() - 7 * 86400000, ids = byId();
        var joined = d.members.filter(function (m) { return m.ref && ids[m.ref] && new Date(m.joined).getTime() >= cut; }).sort(function (a, b) { return a.joined < b.joined ? 1 : -1; });
        var fees = ((E().ledger || {}).pays || []).filter(function (x) { return x.t >= cut; });
        var body = joined.slice(0, 4).map(function (m) { return trow(ids[m.ref], full(ids[m.ref]) + " invited " + full(m), "Joined " + ago(m.joined)); }).join("") +
          fees.slice(-3).reverse().map(function (x) { return trow(null, money(x.a) + " referral fee", x.n + " · " + x.g); }).join("");
        return tcard(k, "🔗 New referrals", "referrals", body || '<p class="tnone">No new referrals this week yet.</p>');
      }
      if (k === "money") {
        var owned = (SM.comms || []).filter(function (c) { return SM.data[c] && SM.data[c].isOwner; });
        var t = new Date(), som = new Date(t.getFullYear(), t.getMonth(), 1).getTime(), mo = 0, mrr = 0;
        owned.forEach(function (c) { var dd = SM.data[c]; mrr += mrrOf(dd); dd.members.forEach(function (m) { if (m.paid && !m.trial) payments(m).forEach(function (p) { if (p.t >= som && p.t <= Date.now()) mo += p.a; }); }); });
        var r = E().data, l30 = r ? Number((r.payout || {}).last30 || 0) : null;
        return tcard(k, "💰 Money", "money", owned.length ? '<div class="tmini"><div><b>' + money(mo) + "</b><span>" + esc(t.toLocaleDateString(undefined, { month: "long" })) + ' so far, all communities</span></div><div><b>' + money(mrr) + '</b><span>every month, all together</span></div><div><b>' + (l30 == null ? "–" : money(l30)) + '</b><span>referral fees, last 30 days</span></div></div><p class="meta" style="margin-top:8px">Estimates from Skool. Your Skool Payouts page is the final word.</p>' : '<p class="tnone">Money shows for communities you own.</p>');
      }
      if (k === "goals") {
        var gl = goals();
        return tcard(k, "🎯 Goals", "goals", gl.length ? gl.slice(0, 4).map(function (g) {
          var cur = goalNow(g), tgt = GT[g.type] && GT[g.type].money ? g.target * 100 : g.target, pct = cur == null ? 0 : Math.min(100, Math.round(cur / Math.max(tgt, 1) * 100));
          return '<div class="tgoal"><b>' + esc(goalTitle(g)) + '</b><div class="gbar"><i style="width:' + pct + '%"></i></div><span class="meta">' + (cur == null ? "Tap ↻ Update to see this one" : fmt(g, cur) + " of " + fmt(g, tgt) + " · " + pct + "%") + "</span></div>";
        }).join("") : '<p class="tnone">No goals yet. Set one and watch it fill up.</p>');
      }
      if (k === "upgrades") {
        var u = upgradeTodo(d);
        return tcard(k, "🎉 Upgrades", "upgrades", '<p class="meta" style="margin:0 0 4px">Tag them in a post after they upgrade and they move off on their own. Celebrated them another way? Tap Mark celebrated.</p>' + (u.length ? u.slice(0, 5).map(function (m) { return trow(m, full(m), (joinedPaid(m) ? "Joined as " : "Went ") + (m.tier === "vip" ? "VIP" : "Premium") + (m.interval === "year" ? ", yearly" : ""), '<button class="btn small" type="button" data-hc="' + esc(m.id) + '">Mark celebrated</button>'); }).join("") : '<p class="tnone">No new upgrades to celebrate right now.</p>'));
      }
      if (k === "plan") return tcard(k, "Your moves this week", "growth", planHtml(d, true), true);
      if (k === "giveaway") {
        var now2 = Date.now(), c = contests().find(function (x) { return x.start && dayStart(x.start) <= now2 && (!x.end || dayEnd(x.end) >= now2); });
        if (!c) return tcard(k, "🏆 Giveaway", "referrals", '<p class="tnone">No giveaway running right now.</p>');
        var b = cBoard(c).slice(0, 3), left = c.end ? Math.max(0, Math.ceil((dayEnd(c.end) - now2) / 86400000)) : null;
        return tcard(k, "🏆 " + (c.name || "Giveaway"), "referrals", (left != null ? '<p class="meta" style="margin:0 0 6px">' + left + (left === 1 ? " day" : " days") + " left</p>" : "") + (b.length ? b.map(function (x, i) { var pq = placeIdx(cBoard(c))[i]; return trow(x.who, (pq + 1) + ". " + full(x.who), x.points + (x.points === 1 ? " point" : " points") + " · " + x.list.length + " joined"); }).join("") : '<p class="tnone">No entries yet.</p>'));
      }
      if (k === "renewals") {
        if (!d.isOwner) return tcard(k, "📅 Renewals coming up", "", '<p class="tnone">Renewals show for communities you own.</p>');
        var soon = d.members.filter(function (m) { var e = m.periodEnd ? new Date(m.periodEnd).getTime() : 0; return m.paid && !m.trial && e > Date.now() && e - Date.now() < 7 * 86400000; }).sort(function (a, b) { return a.periodEnd < b.periodEnd ? -1 : 1; });
        return tcard(k, "📅 Renewals coming up", "money", soon.length ? soon.slice(0, 5).map(function (m) { return trow(m, full(m), "Renews " + new Date(m.periodEnd).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) + (m.amount ? " · " + money(m.amount) : "")); }).join("") + '<p class="meta" style="margin-top:8px">A little "so glad you\'re here" before they renew goes a long way.</p>' : '<p class="tnone">No renewals in the next 7 days.</p>');
      }
      if (k === "milestones") {
        var total = d.total || d.members.filter(function (m) { return !isStaff(m); }).length, step = total < 100 ? 25 : total < 500 ? 50 : 100, next = Math.ceil((total + 1) / step) * step;
        var paid = d.members.filter(function (m) { return !isStaff(m) && m.paid && !m.trial; }).length, pnext = Math.ceil((paid + 1) / 10) * 10;
        return tcard(k, "🌟 Milestones", "growth", '<div class="tmini"><div><b>' + (next - total) + "</b><span>members away from " + next + '</span></div><div><b>' + (pnext - paid) + "</b><span>paid members away from " + pnext + "</span></div></div>");
      }
      if (k === "notepad") {
        var nb = (SM.notepad = SM.notepad || {})[SM.cur] || {};
        var f = function (id, label, ph, area) { return "<label for=\"np_" + id + "\">" + label + "</label>" + (area ? '<textarea id="np_' + id + '" data-np="' + id + '" placeholder="' + esc(ph) + '">' + esc(nb[id] || "") + "</textarea>" : '<input type="text" id="np_' + id + '" data-np="' + id + '" placeholder="' + esc(ph) + '" value="' + esc(nb[id] || "") + '">'); };
        return tcard(k, "📝 Community notepad", "", '<div class="tnote">' + f("ideas", "Ideas", "Valentine's collab thread, spotlight new VIPs on Fridays…", true) +
          '<h3 class="sec" style="margin:16px 0 0;font-size:21px">Next month\'s plan</h3>' + f("theme", "Theme", "Like: New year, fresh start") + f("give", "Giveaway or challenge", "Like: 5-day visibility challenge") +
          f("dates", "Key dates and events", "Like: Jan 8 live Q&A, Jan 20 collab swap", true) + f("spot", "Who to spotlight", "Names or ideas") + f("goal", "One goal", "Like: 25 new members") +
          '<div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-home="copyplan">Copy for Claude</button><span class="meta">Saves as you type.</span></div></div>', true);
      }
      return "";
    }
  function homeMessage(d) {
    var now = Date.now(), day = 86400000, name = d.me ? ", " + d.me : "";
    var hr = new Date().getHours(), hi = (hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening") + name + ".";
    var newDay = d.members.filter(function (m) { return !isStaff(m) && now - new Date(m.joined).getTime() < day; }).length;
    var newWeek = d.members.filter(function (m) { return !isStaff(m) && now - new Date(m.joined).getTime() < 7 * day; }).length;
    var ups = d.members.filter(function (m) { var t = upgradedAt(m); return !isStaff(m) && m.firstPay && t && now - new Date(t).getTime() < 7 * day; }).length;
    var fees = ((E().ledger || {}).pays || []).filter(function (x) { return now - x.t < 7 * day; }).reduce(function (a, x) { return a + x.a; }, 0);
    var line;
    if (newDay) line = newDay + (newDay === 1 ? " woman walked in" : " women walked in") + " since yesterday" + (ups ? ", and " + ups + (ups === 1 ? " upgrade" : " upgrades") + " this week." : ".");
    else if (ups) line = ups + (ups === 1 ? " person upgraded" : " people upgraded") + " this week" + (fees ? ", plus " + money(fees) + " in referral fees." : ".");
    else if (newWeek) line = newWeek + " new " + (newWeek === 1 ? "member" : "members") + " joined this week.";
    else if (fees) line = "You earned " + money(fees) + " in referral fees this week.";
    else line = "A quiet week, which makes it a good week to invite.";
    var w = welcomeTodo(d).length, p = perkTodo(d).length, u = upgradeTodo(d).length, ib = typeof inboxItems === "function" ? inboxItems().length : 0, todo = [];
    // Each one takes you straight to where you act on it
    if (u) todo.push(["upgrades", "upgrades", u + (u === 1 ? " upgrade" : " upgrades") + " to celebrate"]);
    if (w) todo.push(["welcome", "welcome", w + (w === 1 ? " welcome" : " welcomes") + " waiting"]);
    if (ib) todo.push(["inbox", "inbox", ib + (ib === 1 ? " reply" : " replies") + " waiting"]);
    if (p) todo.push(["perks", "perks", p + (p === 1 ? " perk" : " perks") + " to give"]);
    var act = todo.length ? todo.map(function (t) { return '<button class="btn gold" type="button" data-go="' + t[0] + '">' + ic(t[1]) + esc(t[2]) + "</button>"; }).join("") : '<p class="calm">Nothing is waiting on you. Enjoy it.</p>';
    return '<div class="thead"><div><p class="date">' + esc(new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })) + "</p><h2>" + esc(hi) + '</h2><p class="lead">' + esc(line) + '</p><div class="tact">' + act + "</div></div>" +
      '<button class="tlink quiet" type="button" data-home="custom">' + ic("edit") + (customOpen ? "Done" : "Customize") + "</button></div>";
  }
  function renderToday() {
    var box = $("todayBox"); if (!box) return;
    var d = D();
    if (!SM.comms.length) { box.innerHTML = welcomeSetup(); return; }
    var html = d ? homeMessage(d) : '<div class="thead"><div><h2>Almost there</h2><p class="lead">Tap ↻ Update in the menu and She Manages will read ' + esc(commName(SM.cur)) + ' for the first time. It takes about a minute.</p></div></div>';
    if (customOpen) {
      var on = homeList(), all = on.concat(HOME_CARDS.map(function (c) { return c[0]; }).filter(function (k) { return on.indexOf(k) < 0; }));
      html += '<div class="custom"><h3 class="sec" style="margin:0 0 6px">Your home page</h3><p class="meta" style="margin:0 0 8px">Pick what you want to see, and move cards up or down.</p>' +
        all.map(function (k) { var i = on.indexOf(k); return '<div class="crow"><label><input type="checkbox" data-hk="' + k + '"' + (i >= 0 ? " checked" : "") + "> " + esc(cardName(k)) + "</label>" +
          (i >= 0 ? '<button class="arrow" type="button" aria-label="Move up" data-hup="' + k + '"' + (i === 0 ? " disabled" : "") + '>↑</button><button class="arrow" type="button" aria-label="Move down" data-hdn="' + k + '"' + (i === on.length - 1 ? " disabled" : "") + ">↓</button>" : "") + "</div>"; }).join("") + "</div>";
    }
    html += alertsPanel();
    if (!d) { box.innerHTML = html + startCard(); return; }
    box.innerHTML = html + startCard() + '<div class="tgrid">' + homeList().map(function (k) { return cardHtml(k, d); }).join("") + "</div>";
  }
  // First time: a warm welcome and the steps to get going
  function welcomeSetup() {
    function step(n, t, body) { return '<div class="ostep"><div class="onum">' + n + '</div><div><h3>' + t + "</h3>" + body + "</div></div>"; }
    return '<div class="onboard"><p class="date">Welcome to She Manages</p><h2>Let\'s get your community set up</h2>' +
      '<p class="lead">This is where you take care of the people in your community. Who just joined, who upgraded, who earned a perk, what\'s coming in, and how close you are to your goals. All in one calm place. It takes about two minutes to set up.</p>' +
      '<div class="osteps">' +
      step(1, "Add your community", '<p>Paste the link to a Skool community you own or help run.</p><div class="row"><input type="text" id="obLink" placeholder="https://www.skool.com/your-community" style="flex:1;min-width:260px"><button class="btn gold" type="button" data-ob="add">Add</button></div><p class="meta">Make sure you\'re logged into Skool in this Chrome first.</p>') +
      step(2, "Let it read your community", "<p>She Manages reads your members, upgrades and referrals right after you add it. It takes about a minute. Keep the Skool tab open while it works.</p>") +
      step(3, "Turn on notifications", "<p>In Manage at the bottom of the menu, choose what you want to hear about. Hourly checks are on, so you don\'t have to tap ↻ Update. You\'ll even get a cha-ching when referral money comes in. 💸</p>") +
      step(4, "Make it yours", "<p>On Today, tap Customize to pick the cards you want. Then set a goal in  Goals and watch it fill up.</p>") +
      '</div><div class="card quiet" style="margin-top:20px"><p>Own more than one community? Add them all in Manage, and switch between them at the top of the menu. Everything stays on this computer, and member emails are never read or saved.</p></div></div>';
  }
  function startSteps() {
    var d = D();
    return [
      { k: "add", t: "Add your community", done: SM.comms.length > 0, s: SM.comms.length ? "Added " + SM.comms.map(commName).join(", ") + ". Own another one?" : "Paste the link to a Skool community you own or help run.", add: true },
      { k: "read", t: "Let it read your community", done: !!d, s: d ? "Done. It checks again on its own every hour." : "Tap ↻ Update in the menu. It takes about a minute, so keep the Skool tab open.", go: "" },
      { k: "notify", t: "Choose your notifications", done: !!SM.notifySeen, s: "Pick what you want to hear about in Manage. You'll even get a cha-ching for referral money.", go: "settings" },
      { k: "goal", t: "Set your first goal", done: goals().length > 0, s: "Pick one number to grow and watch it fill up.", go: "goals" }
    ];
  }
  function startCard() {
    if (SM.startHidden) return "";
    var st = startSteps(), left = st.filter(function (x) { return !x.done; }).length;
    return '<div class="card startcard"><div class="cardhead"><h3>' + (left ? ic("start") + "Getting started <small>" + (st.length - left) + " of " + st.length + " done</small>" : ic("start") + "You're all set up") + '</h3><button class="tlink" type="button" data-home="hidestart">' + (left ? "Hide this" : "Close") + "</button></div>" +
      st.map(function (x, i) {
        return '<div class="trow' + (x.done ? " done" : "") + '"><div class="onum' + (x.done ? " ok" : "") + '">' + (x.done ? "✓" : i + 1) + '</div><div class="tx"><b>' + esc(x.t) + "</b><span>" + esc(x.s) + "</span>" +
          (x.add ? '<div class="row" style="margin-top:8px"><input type="text" id="obLink" placeholder="https://www.skool.com/your-community" style="flex:1;min-width:240px"><button class="btn gold small" type="button" data-ob="add">' + (SM.comms.length ? "Add another" : "Add") + "</button></div>" : "") +
          "</div>" + (x.go && !x.done ? '<button class="tlink more" type="button" data-go="' + x.go + '">Start</button>' : "") + "</div>";
      }).join("") + "</div>";
  }
  function renderTodo() {
    var box = $("todoBox"); if (!box) return;
    var d = D();
    var n = d ? welcomeTodo(d).length + perkTodo(d).length + upgradeTodo(d).length + rems().filter(function (r) { return !r.done && (!r.due || dayStart(r.due) <= Date.now()); }).length : 0;
    if ($("cTodo")) $("cTodo").textContent = n || "";
    if (!d) { box.innerHTML = emptyNoData(); return; }
    box.innerHTML = '<div class="card intro"><h2>To do</h2><p>Everything that needs you, in one place. Check things off as you go.</p></div><div class="tgrid">' + TODO_CARDS.map(function (k) { return cardHtml(k, d); }).join("") + "</div>";
  }

  function sparkleAt(el) {
    if (!el) return;
    var s = document.createElement("span"); s.className = "sparkle"; s.setAttribute("aria-hidden", "true");
    var cols = ["#e7c27d", "#f3c6d3", "#f7d98f", "#c9a0b8", "#fff1c9"], h = '<span class="ring"></span>';
    for (var k = 0; k < 12; k++) { var a = k / 12 * Math.PI * 2, r = 34 + (k % 3) * 10; h += '<i style="background:' + cols[k % 5] + ";--dx:" + Math.round(Math.cos(a) * r) + "px;--dy:" + Math.round(Math.sin(a) * r) + 'px"></i>'; }
    s.innerHTML = h; el.style.position = el.style.position || "relative"; el.appendChild(s); setTimeout(function () { s.remove(); }, 1000);
    if (SM.sounds !== false && window.SMS) SMS.play("perk");
  }
  function phoenix() {
    var w = document.createElement("div"); w.className = "phoenix"; w.setAttribute("aria-hidden", "true");
    w.innerHTML = '<svg viewBox="0 0 240 240" width="240" height="240"><defs><linearGradient id="pg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c2577f"/><stop offset=".5" stop-color="#e7a24a"/><stop offset="1" stop-color="#f7d98f"/></linearGradient></defs>' +
      '<path class="wl" d="M118 118 C 90 80, 40 70, 10 40 C 30 90, 50 120, 112 132 Z" fill="url(#pg)"/>' +
      '<path class="wr" d="M122 118 C 150 80, 200 70, 230 40 C 210 90, 190 120, 128 132 Z" fill="url(#pg)"/>' +
      '<path d="M120 92 C 132 100, 134 124, 124 150 C 132 170, 150 196, 140 228 C 130 206, 122 196, 120 182 C 118 196, 110 206, 100 228 C 90 196, 108 170, 116 150 C 106 124, 108 100, 120 92 Z" fill="url(#pg)"/>' +
      '<circle cx="120" cy="84" r="11" fill="#f7d98f"/><path d="M120 66 C 116 56, 122 50, 128 46 C 126 56, 130 60, 124 70 Z" fill="#f7d98f"/></svg>';
    document.body.appendChild(w); setTimeout(function () { w.remove(); }, 3000);
  }
  ["todayBox", "todoBox"].forEach(function (bid) { $(bid).addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-rem]"); if (!b) return;
    var id = b.getAttribute("data-id"), list = rems(), r = list.find(function (x) { return x.id === id; }); if (!r) return;
    if (b.getAttribute("data-rem") === "done") { r.done = Date.now(); sparkleAt(b); toast("Done ✦"); }
    else { SM.rems[SM.cur] = list.filter(function (x) { return x.id !== id; }); toast("Removed"); }
    save(); renderTodo(); renderToday(); if (typeof renderMembers === "function") renderMembers();
  }); });
  ["todayBox", "todoBox"].forEach(function (bid) { $(bid).addEventListener("input", function (e) {
    var t = e.target, k = t.getAttribute && t.getAttribute("data-np"); if (!k) return;
    SM.notepad = SM.notepad || {}; SM.notepad[SM.cur] = SM.notepad[SM.cur] || {}; SM.notepad[SM.cur][k] = t.value;
    clearTimeout(renderToday.t); renderToday.t = setTimeout(save, 400);
  });
  $(bid).addEventListener("change", function (e) {
    var t = e.target, k = t.getAttribute && t.getAttribute("data-hk"); if (!k) return;
    var on = homeList(); if (t.checked && on.indexOf(k) < 0) on.push(k); if (!t.checked) on = on.filter(function (x) { return x !== k; });
    SM.home = on; save(); renderToday();
  });
  $(bid).addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var d = D(), go = b.getAttribute("data-go");
    if (b.getAttribute("data-home") === "hidestart") { SM.startHidden = true; save(); renderToday(); return; }
    if (b.getAttribute("data-ob") === "add") { $("addLink").value = ($("obLink") || {}).value || ""; $("addBtn").click(); show("today"); return; }
    if (b.getAttribute("data-hr")) { SM.homeRange = Number(b.getAttribute("data-hr")); save(); renderToday(); return; }
    if (go) { show(go); return; }
    if (b.getAttribute("data-home") === "custom") { customOpen = !customOpen; renderToday(); return; }
    if (b.getAttribute("data-home") === "copyplan") {
      var nb = (SM.notepad || {})[SM.cur] || {};
      var txt = "Here's my plan for next month in my Skool community, " + commName(SM.cur) + ". Help me turn it into posts and tasks.\n\nTheme: " + (nb.theme || "") + "\nGiveaway or challenge: " + (nb.give || "") + "\nKey dates and events: " + (nb.dates || "") + "\nWho to spotlight: " + (nb.spot || "") + "\nOne goal: " + (nb.goal || "") + "\n\nIdeas I've been collecting:\n" + (nb.ideas || "");
      navigator.clipboard.writeText(txt).then(function () { toast("Copied. Paste it into Claude ✦"); }, function () { toast("Couldn't copy. Try again."); });
      return;
    }
    var up = b.getAttribute("data-hup"), dn = b.getAttribute("data-hdn");
    if (up || dn) { var l = homeList(), k = up || dn, i = l.indexOf(k), j = up ? i - 1 : i + 1; if (i >= 0 && j >= 0 && j < l.length) { l[i] = l[j]; l[j] = k; SM.home = l; save(); renderToday(); } return; }
    var t3 = b.getAttribute("data-t3");
    if (t3) { SM.top3 = SM.top3 || {}; var dk = todayKey(); SM.top3 = (function (o) { var n = {}; n[dk] = o[dk] || {}; return n; })(SM.top3); var was = SM.top3[dk][t3]; SM.top3[dk][t3] = !was; save(); renderTodo(); if (!was) sparkleAt($("todoBox").querySelector('[data-t3="' + CSS.escape(t3) + '"]')); return; }
    var hw = b.getAttribute("data-hw");
    if (hw) { sparkleAt(b); bag("welcomed")[hw] = true; save(); setTimeout(function () { renderWelcome(); renderToday(); renderTodo(); }, 450); return; }
    var hc = b.getAttribute("data-hc");
    if (hc) { sparkleAt(b); bag("celebrated")[hc] = true; save(); setTimeout(function () { renderUpgrades(); renderToday(); renderTodo(); }, 450); return; }
    var hp = b.getAttribute("data-hp");
    if (hp) {
      var now = Date.now(), pid = b.getAttribute("data-p"), pk = P();
      if (b.getAttribute("data-src") === "contest") { var cx = contests().find(function (c) { return c.id === pid; }); if (cx) { cx.given = cx.given || {}; cx.given[hp] = now; } }
      else (pk.given[pid] = pk.given[pid] || []).push({ m: b.getAttribute("data-id"), t: now, why: b.getAttribute("data-why"), key: hp });
      sparkleAt(b); save(); setTimeout(function () { renderPerks(); renderToday(); renderTodo(); }, 450); return;
    }
  }); });

  // ---------- Paid members, by who's paying, on a trial or has free access ----------
  function tierName(t) { t = String(t || ""); return t === "vip" ? "VIP" : t ? t.charAt(0).toUpperCase() + t.slice(1) : "Paid"; }
  function showPaidList() {
    var d = D(); if (!d) return;
    var people = d.members.filter(function (m) { return !isStaff(m); });
    var byName = function (a, b) { return full(a).localeCompare(full(b)); };
    var paying = people.filter(function (m) { return m.paid && !m.trial; }).sort(byName);
    var trials = people.filter(function (m) { return m.paid && m.trial; }).sort(byName);
    var comps = people.filter(function (m) { return m.comp; }).sort(byName);
    var date = function (t) { return t ? new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""; };
    function row(m, extra) { return '<div class="plrow">' + pic(m) + '<div class="pln"><b>' + esc(full(m)) + "</b><span>" + extra + "</span></div></div>"; }
    function sec(title, note, list, fn) { return list.length ? '<h3 class="plh">' + title + " <small>" + list.length + "</small></h3>" + (note ? '<p class="meta">' + note + "</p>" : "") + list.map(fn).join("") : ""; }
    var h = '<div class="wn-wrap" id="paidWrap"><div class="wn-card plcard" role="dialog" aria-modal="true" aria-label="Paid members"><h2>Paid members</h2><p class="wn-sub">' + esc(d.name) + "</p>" +
      sec("Paying", "", paying, function (m) { return row(m, esc(tierName(m.tier)) + " · " + (d.isOwner && m.amount ? esc(money(m.amount)) + (m.interval === "year" ? " a year" : " a month") : (m.interval === "year" ? "Yearly" : m.interval === "month" ? "Monthly" : "Paying"))); }) +
      sec("On a trial", "They haven't been charged yet.", trials, function (m) { return row(m, esc(tierName(m.tier)) + (m.periodEnd ? " · trial ends " + esc(date(m.periodEnd)) : "")); }) +
      sec("Free access", "On a paid level without paying. Usually people you gave access to.", comps, function (m) { return row(m, esc(tierName(m.tier))); }) +
      (comps.length || d.members.some(function (m) { return "comp" in m; }) ? "" : '<p class="meta">Tap Update to see trials and free access too.</p>') +
      '<div class="row" style="margin-top:18px"><button class="btn primary" type="button" data-paidclose="1">Done</button></div></div></div>';
    document.body.insertAdjacentHTML("beforeend", h);
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-paidlist]")) { showPaidList(); return; }
    if (e.target.closest("[data-paidclose]") || e.target.id === "paidWrap") { var w = $("paidWrap"); if (w) w.remove(); }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var w = $("paidWrap"); if (w) w.remove(); } });

  // ---------- Celebration drop: a little moment when someone joins, upgrades or money comes in ----------
  var DROP_KINDS = { join: "newmem", paidjoin: "upgrades", upgrade: "upgrades", ref: "money", goal: "goals" };
  var dropQ = [], dropOn = false, dropTimer = null;
  function celebrate(list) {
    (list || []).forEach(function (n) { if (DROP_KINDS[n.kind]) dropQ.push(n); });
    // If She Manages is in a tab you're not looking at, save the moment for when you come back
    if (document.hidden) return;
    if (!dropOn) nextDrop();
  }
  var dropDone = {};
  function dropKey(n) { return (n.at || 0) + "|" + n.title + "|" + n.msg; }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    // Anything that pinged since the last banner and hasn't dropped yet
    var since = SM.dropSeenAt || 0, q = {}; dropQ.forEach(function (n) { q[dropKey(n)] = 1; });
    (SM.alerts || []).filter(function (a) { return a.at > since && Date.now() - a.at < 12 * 3600000 && !dropDone[dropKey(a)] && !q[dropKey(a)]; }).reverse().forEach(function (a) { if (DROP_KINDS[a.kind]) dropQ.push(a); });
    if (dropQ.length && !dropOn) setTimeout(nextDrop, 400);
    SM.badgeSeenAt = Date.now(); save(); try { chrome.action.setBadgeText({ text: "" }); chrome.action.setTitle({ title: "Open She Manages" }); } catch (e) {}
  });
  function nextDrop() {
    var old = $("smDrop"); if (old) old.remove();
    var n = dropQ.shift(); if (!n) { dropOn = false; SM.dropSeenAt = Date.now(); save(); return; }
    dropDone[dropKey(n)] = 1;
    dropOn = true;
    var big = n.kind !== "join", title = String(n.title || "").replace(/^[^A-Za-z0-9$]+/, "");
    var el = document.createElement("div"); el.id = "smDrop"; el.className = "smdrop k-" + n.kind + (big ? " big" : ""); el.setAttribute("role", "status");
    el.innerHTML = '<div class="sdglow"></div>' + (big ? '<div class="sdspark" aria-hidden="true">' + new Array(14).join("<i></i>") + "</div>" : "") +
      '<div class="sdic">' + ic(DROP_KINDS[n.kind]) + '</div><div class="sdtx"><b>' + esc(title) + "</b><span>" + esc(n.msg || "") + "</span></div>" +
      (n.tab ? '<button type="button" class="sdgo" data-dropgo="' + esc(n.tab) + '">View</button>' : "") +
      '<button type="button" class="sdx" data-dropx="1" aria-label="Close">&times;</button>' + (dropQ.length ? '<div class="sdmore">+' + dropQ.length + " more</div>" : "");
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add("in"); }, 30);
    var hide = function () { el.classList.remove("in"); setTimeout(nextDrop, 450); };
    clearTimeout(dropTimer); dropTimer = setTimeout(hide, big ? 8000 : 6000);
    el.addEventListener("mouseenter", function () { clearTimeout(dropTimer); });
    el.addEventListener("mouseleave", function () { clearTimeout(dropTimer); dropTimer = setTimeout(hide, 3000); });
  }
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-dropgo]"); if (g) { var t = g.getAttribute("data-dropgo"); clearTimeout(dropTimer); dropQ = []; var el = $("smDrop"); if (el) el.remove(); dropOn = false; show(t); return; }
    if (e.target.closest("[data-dropx]")) { clearTimeout(dropTimer); var el2 = $("smDrop"); if (el2) { el2.classList.remove("in"); setTimeout(nextDrop, 350); } }
  });

  // A sample of the celebration, so you can see it before the real thing happens
  function previewDrop(k) {
    var nm = (D() || {}).name || "your community";
    var S = { ref: { kind: "ref", title: "💸 You earned $9 from a referral", msg: "Maya Rivers · " + nm, tab: "earnings" },
      upgrade: { kind: "upgrade", title: "🎉 Upgrade in " + nm, msg: "Maya Rivers upgraded to VIP, yearly.", tab: "upgrades" },
      join: { kind: "join", title: "👋 New in " + nm, msg: "Maya Rivers just joined. Give her a welcome.", tab: "welcome" },
      goal: { kind: "goal", title: "🎯 You hit your goal!", msg: "250 members. Go celebrate!", tab: "goals" } };
    if (S[k]) celebrate([S[k]]);
  }

  // ---------- Alerts you might have missed ----------
  var TAB_NAME = { welcome: "Welcome", upgrades: "Upgrades", perks: "Perks", referrals: "Giveaways", goals: "Goals", earnings: "Referral Earnings" };
  function pingTime(t) { var d = new Date(t), now = new Date(), tm = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); if (d.toDateString() === now.toDateString()) return "Today at " + tm; var y = new Date(now); y.setDate(y.getDate() - 1); if (d.toDateString() === y.toDateString()) return "Yesterday at " + tm; return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " at " + tm; }
  function alertRow(a) {
    return '<div class="alrow"><div><b>' + esc(a.title) + '</b><p>' + esc(a.msg) + '</p><span class="meta">' + esc(ago(new Date(a.at).toISOString())) + "</span></div>" +
      (TAB_NAME[a.tab] ? '<button class="btn small ghost" type="button" data-algo="' + esc(a.tab) + '">Go to ' + TAB_NAME[a.tab] + "</button>" : "") + "</div>";
  }
  // Which community a ping belongs to ("" means it's about you, like referral money or a goal)
  function alertComm(a) {
    if (a.slug) return a.slug;
    var t = String(a.title || ""), hit = "";
    SM.comms.forEach(function (c) { var nm = (SM.data[c] || {}).name; if (nm && t.indexOf(" in " + nm) !== -1) hit = c; });
    return hit;
  }
  function unseen(c) {
    var by = SM.alertsSeenBy || {}, base = SM.alertsSeen || 0;
    return (SM.alerts || []).filter(function (a) { var ac = alertComm(a); return ac === c && a.at > Math.max(base, by[ac || "_you"] || 0); });
  }
  function alertsPanel() {
    var fresh = unseen(SM.cur).concat(unseen("")).sort(function (a, b) { return b.at - a.at; });
    var others = SM.comms.filter(function (c) { return c !== SM.cur && unseen(c).length; });
    var nudge = others.length ? '<div class="alother">' + others.map(function (c) { var n = unseen(c).length; return '<button class="btn small ghost" type="button" data-alcomm="' + esc(c) + '">' + n + (n === 1 ? " new ping" : " new pings") + " in " + esc((SM.data[c] || {}).name || c) + " ›</button>"; }).join("") + "</div>" : "";
    if (!fresh.length) return nudge ? '<div class="card alerts quiet">' + nudge + "</div>" : "";
    return '<div class="card alerts"><div class="alhead"><h3>' + (fresh.length === 1 ? "You got a ping" : "You got " + fresh.length + " pings") + '</h3><button class="btn small gold" type="button" data-al="seen">Got it</button></div>' +
      fresh.slice(0, 8).map(alertRow).join("") + nudge + "</div>";
  }
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-algo]"); if (g) { show(g.getAttribute("data-algo")); return; }
    var sw = e.target.closest("[data-alcomm]"); if (sw) { SM.cur = sw.getAttribute("data-alcomm"); save(); renderAll(); show("today"); return; }
    var b = e.target.closest('[data-al="seen"]'); if (!b) return;
    SM.alertsSeenBy = SM.alertsSeenBy || {}; SM.alertsSeenBy[SM.cur] = SM.alertsSeenBy._you = Date.now(); save(); renderComms(); renderToday(); renderNotify();
  });

  // ---------- Notifications ----------
  var NOTE = [["join", "Someone new joined"], ["upgrade", "Someone upgraded"], ["perk", "Someone earned a perk"], ["giveaway", "New giveaway entries"], ["goal", "You hit a goal"], ["ref", "You earned a referral fee from your link"]];
  function renderNotify() {
    var box = $("notifyBox"); if (!box) return;
    var on = Object.assign({ join: true, upgrade: true, perk: true, giveaway: true, goal: true, ref: true }, SM.notify || {});
    box.innerHTML = '<h2>Notifications</h2><p>She Manages checks your communities on its own about once an hour while Chrome is open, and lets you know when something needs you. No need to tap ↻ Update.</p>' +
      '<label class="ntog main"><input type="checkbox" data-nt="auto"' + (SM.autoOff ? "" : " checked") + "> <b>Check on its own every hour</b></label>" +
      '<div class="ntlist"' + (SM.autoOff ? ' style="opacity:.45"' : "") + ">" + NOTE.map(function (n) { return '<label class="ntog"><input type="checkbox" data-nt="' + n[0] + '"' + (on[n[0]] ? " checked" : "") + (SM.autoOff ? " disabled" : "") + "> " + esc(n[1]) + "</label>"; }).join("") + "</div>" +
      '<p class="meta">' + (SM.autoAt ? "Last checked " + esc(ago(new Date(SM.autoAt).toISOString())) + ". " : "") + 'Tap a notification to jump right to it. Using the She Posts Assistant too? It can also tell you about new members and referral money, so turn those off in one of them to skip double pings.</p>' +
      '<h3 class="sec" style="margin-top:18px">Your last pings</h3>' +
      ((SM.alerts || []).length ? '<div class="allist">' + SM.alerts.slice(0, 10).map(alertRow).join("") + "</div>" : '<p class="meta">Nothing yet. When She Manages pings you, it shows up here too.</p>') +
      '<p class="meta">Hear a ping but no pop-up? Your computer may be hiding Chrome\'s pop-ups. On a Mac, open System Settings, then Notifications, then Google Chrome, and turn on Allow notifications. On Windows, open Settings, then System, then Notifications, and turn on Google Chrome.</p>' +
      '<h3 class="sec" style="margin-top:18px">Sounds</h3>' +
      '<label class="ntog main"><input type="checkbox" data-nt="sounds"' + (SM.sounds === false ? "" : " checked") + "> <b>Play a sound for each kind</b></label>" +
      '<p class="meta">Tap to hear and see them: ' + [["ref", "Cha-ching"], ["upgrade", "Upgrade"], ["join", "New member"], ["perk", "Perk"], ["giveaway", "Giveaway"], ["goal", "Goal"]].map(function (x) { return '<button class="btn small ghost" type="button" data-snd="' + x[0] + '">' + x[1] + "</button>"; }).join(" ") + "</p>" +
      '<div class="row"><button class="btn small gold" type="button" data-nt="now">↻ Check now</button></div>';
  }
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t.matches || !t.matches("[data-nt]")) return;
    var k = t.getAttribute("data-nt");
    if (k === "auto") SM.autoOff = !t.checked; else if (k === "sounds") SM.sounds = t.checked; else { SM.notify = SM.notify || {}; SM.notify[k] = t.checked; }
    save(); renderNotify();
  });
  document.addEventListener("click", function (e) {
    var sb = e.target.closest("[data-snd]"); if (sb) { var kk = sb.getAttribute("data-snd"); if (window.SMS) SMS.play(kk); previewDrop(kk); return; }
    var b = e.target.closest('[data-nt="now"]'); if (!b || !hasChrome) return;
    b.disabled = true; b.textContent = "Checking… about a minute";
    chrome.runtime.sendMessage({ type: "autoNow" }).then(function () { toast("Checked ✦"); renderNotify(); }, function () { renderNotify(); });
  });
  function start() {
    if (started) return; started = true;
    load().then(function () {
    if (!SM.cur && SM.comms.length) SM.cur = SM.comms[0];
    SM.prevSeen = SM.lastSeen || 0; SM.lastSeen = Date.now(); save();
    var h = (location.hash || "").slice(1);
    renderAll(); show(h === "settings" || document.querySelector('.tabs [data-tab="' + h + '"]') ? h : "today");
    lastAuto = SM.autoAt || 0;
    // Opening She Manages clears the number on the icon
    SM.badgeSeenAt = Date.now(); save(); try { chrome.action.setBadgeText({ text: "" }); chrome.action.setTitle({ title: "Open She Manages" }); } catch (e) {}
    // Pinged while She Manages was closed? Show those celebrations when you open it (from the last 12 hours)
    if (!SM.dropSeenAt) SM.dropSeenAt = Date.now();
    var dropSince = SM.dropSeenAt;
    celebrate((SM.alerts || []).filter(function (a) { return a.at > dropSince && Date.now() - a.at < 12 * 3600000; }).reverse());
    // When the hourly check finds something new, show it here too
    if (hasChrome && chrome.storage.onChanged) chrome.storage.onChanged.addListener(function (ch, area) {
      if (area !== "local" || !ch.sm || !ch.sm.newValue) return;
      var nv = ch.sm.newValue; if (!nv.autoAt || nv.autoAt === lastAuto) return;
      var seenAt = (SM.alerts && SM.alerts[0] && SM.alerts[0].at) || 0;
      lastAuto = nv.autoAt; SM = Object.assign(SM, nv); renderAll();
      celebrate((nv.alerts || []).filter(function (a) { return a.at > seenAt; }).reverse());
      if (!document.hidden) { SM.badgeSeenAt = Date.now(); save(); try { chrome.action.setBadgeText({ text: "" }); } catch (e) {} }
    });
    window.addEventListener("hashchange", function () { var h2 = location.hash.slice(1); if (h2 === "settings" || document.querySelector('.tabs [data-tab="' + h2 + '"]')) show(h2); });
    var d = D(); if (SM.cur && (!d || Date.now() - new Date(d.at).getTime() > 6 * 3600000)) refresh();
    // What's new: once after an update (not on a brand new install)
    var ver = hasChrome && chrome.runtime.getManifest ? chrome.runtime.getManifest().version : "";
    if (ver && typeof smNotesSince === "function") {
      if (!SM.seenVer) { SM.seenVer = SM.comms.length ? "1.4.0" : ver; }
      if (SM.seenVer !== ver) { var nl = smNotesSince(SM.seenVer); SM.seenVer = ver; save(); smShowNotes(nl); } else save();
    }
    if (restored) { toast("Welcome back. I brought back your communities, giveaways, perks and goals. Tap Update to refresh members."); }
    syncSoon();
    if ($("wnBtn")) $("wnBtn").addEventListener("click", function () { smShowNotes(SM_NOTES); });
    });
  }
  if (hasChrome && chrome.runtime && chrome.runtime.sendMessage) {
    $("lock").hidden = false; lockView({ state: "checking" });
    checkAccess(false).then(function (a) { ACCESS = a; if (a.ok) { $("lock").hidden = true; pickFrom(a).then(start); } else lockView(a); });
  } else start();
})();
