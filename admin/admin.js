/* Gift Haveli Admin — products, empty boxes, gift boxes, orders, customers, discounts, delivery, settings, API keys.
   Talks to the Apps Script backend (window.GH.api). Login and sessions: Auth.gs. */
(() => {
  const D = window.GH, API = window.GH_DEV_API || D.api, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = $("#root");
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const rs = n => "Rs " + Number(n || 0).toLocaleString("en-PK");
  const rg = (lo, hi) => lo ? rs(lo) + (hi > lo ? " – " + Number(hi).toLocaleString("en-PK") : "") : "";
  const src = (r, w = 400) => !r ? "" : /^(p|assets)\//.test(r) ? "/" + r : /^https?:/.test(r) ? r : `https://lh3.googleusercontent.com/d/${r}=w${w}`;
  const slug = t => String(t || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const SITE = "https://gifthaveli.com";
  const ORDER_ST = ["New", "Confirmed", "Preparing", "Prepared", "Shipped", "Delivered", "Cancelled", "Returned"], PAY_ST = ["Unpaid", "Paid", "Refunded"];
  const SPACE = { S: "Small (1 point)", M: "Medium (2 points)", L: "Large (4 points)", "0": "Takes no space (0)" }, PTS = { S: 1, M: 2, L: 4, "0": 0 };
  const CUSTOM = ["None", "Text", "Photo", "Both"];
  const toast = (t, bad) => { const el = $("#toast"); el.textContent = t; el.className = "show" + (bad ? " err" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => el.className = "", 2600); };
  const store = {
    get: () => { try { return localStorage.getItem("gh_tok") || sessionStorage.getItem("gh_tok") || ""; } catch (e) { return ""; } },
    set: (t, remember) => { try { sessionStorage.removeItem("gh_tok"); localStorage.removeItem("gh_tok"); (remember ? localStorage : sessionStorage).setItem("gh_tok", t); } catch (e) {} },
    remembered: () => { try { return !!localStorage.getItem("gh_tok"); } catch (e) { return false; } },
    clear: () => { try { localStorage.removeItem("gh_tok"); sessionStorage.removeItem("gh_tok"); } catch (e) {} }
  };
  let token = store.get(), user = "", S = null, dirty = null, loading = false;
  const call = async (action, extra = {}) => { const r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, token, ...extra }) }); return r.json(); };
  const post = (action, extra) => call(action, extra).catch(() => ({ ok: false, error: "Could not reach the server. Check the internet and try again." }));
  const I = {
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    orders: '<svg viewBox="0 0 24 24"><path d="M5 4h14l-1 16H6z"/><path d="M9 8a3 3 0 0 0 6 0"/></svg>',
    tag: '<svg viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    gift: '<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="12" rx="1"/><path d="M2 9h20M12 9v12M12 9c-2-5-7-5-7-2s4 2 7 2c3 0 7 1 7-2s-5-3-7 2"/></svg>',
    people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c3 0 6 1.8 6 5"/></svg>',
    percent: '<svg viewBox="0 0 24 24"><path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/></svg>',
    truck: '<svg viewBox="0 0 24 24"><path d="M2 6h12v10H2zM14 10h4l4 4v2h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
    cog: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
    plug: '<svg viewBox="0 0 24 24"><path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/></svg>',
    list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>'
  };

  /* =================== login screens =================== */
  const savedUser = () => { try { return localStorage.getItem("gh_user") || ""; } catch (e) { return ""; } };
  const field = (label, name, type, icon, attrs = "") => `<label class="fld"><span>${label}</span><div class="inp">${I[icon]}<input name="${name}" type="${type}" ${attrs}>${type === "password" ? `<button type="button" class="eye" aria-label="Show password">${I.eye}</button>` : ""}</div></label>`;
  const note = n => n ? `<div class="note ${n.ok ? "ok" : "err"}" role="alert">${esc(n.text)}</div>` : "";
  function authPage(inner) {
    root.innerHTML = `<div class="auth"><aside class="auth-brand"><img src="/logo-reverse.svg" alt="Gift Haveli">
      <div style="position:relative;z-index:1"><div class="gold"></div><h1>Gifts that feel like home.</h1><p>Manage products, gift boxes, orders and your store settings, all in one place.</p></div>
      <small>Gift Haveli Admin · A Navifex Pro brand</small></aside>
      <section class="auth-form"><div class="auth-box">${inner}<div class="auth-foot"><a href="/">← Back to website</a></div></div></section></div>`;
    $$(".eye").forEach(b => b.onclick = () => { const i = b.previousElementSibling, show = i.type === "password"; i.type = show ? "text" : "password"; b.innerHTML = show ? I.eyeOff : I.eye; });
  }
  const busy = (btn, on, label) => { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.l = btn.innerHTML; btn.innerHTML = `<span class="spin"></span> Please wait…`; } else btn.innerHTML = label || btn.dataset.l || "Save"; };
  function login(n) {
    authPage(`<h2>Welcome back</h2><p class="sub">Sign in to the Gift Haveli dashboard.</p>${note(n)}
      <form id="lf" novalidate>${field("Username", "user", "text", "user", `autocomplete="username" autocapitalize="off" spellcheck="false" required value="${esc(savedUser())}"`)}
        ${field("Password", "pass", "password", "lock", 'autocomplete="current-password" required')}
        <div class="row"><label class="chk"><input type="checkbox" name="remember" ${savedUser() ? "checked" : ""}>Remember me</label><button type="button" class="lnk" id="fg">Forgot password?</button></div>
        <button class="btn wide" id="go">Sign in</button></form>`);
    const f = $("#lf"); (f.user.value ? f.pass : f.user).focus();
    $("#fg").onclick = () => forgot(null, f.user.value);
    f.onsubmit = async e => {
      e.preventDefault();
      if (!f.user.value.trim() || !f.pass.value) return login({ text: "Please enter your username and password." });
      const remember = f.remember.checked, u = f.user.value.trim(); busy($("#go"), true);
      const j = await post("admin_signin", { user: u, pass: f.pass.value, remember });
      if (!j.ok) { login({ text: j.error }); $("#lf").user.value = u; $("#lf").pass.focus(); return; }
      token = j.token; store.set(token, remember); user = j.user;
      try { remember ? localStorage.setItem("gh_user", u) : localStorage.removeItem("gh_user"); } catch (e) {}
      load();
    };
  }
  function forgot(n, u) {
    authPage(`<h2>Forgot password?</h2><p class="sub">Enter your username. We will email a 6-digit code to the Gift Haveli email.</p>${note(n)}
      <form id="ff">${field("Username", "user", "text", "user", `autocomplete="username" autocapitalize="off" required value="${esc(u || savedUser())}"`)}<button class="btn wide" id="go">Send code</button></form>
      <p style="text-align:center;margin-top:18px"><button class="lnk" id="bk">Back to sign in</button></p>`);
    const f = $("#ff"); f.user.focus(); $("#bk").onclick = () => login();
    f.onsubmit = async e => { e.preventDefault(); const v = f.user.value.trim(); if (!v) return; busy($("#go"), true); const j = await post("admin_forgot", { user: v }); j.ok ? reset({ ok: true, text: j.message }, v) : forgot({ text: j.error }, v); };
  }
  function reset(n, u) {
    authPage(`<h2>Set a new password</h2><p class="sub">Enter the code from the email and choose a new password.</p>${note(n)}
      <form id="rf"><label class="fld code"><span>6-digit code</span><div class="inp"><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div></label>
        ${field("New password", "np", "password", "key", 'autocomplete="new-password" minlength="8" required')}${field("Confirm new password", "np2", "password", "key", 'autocomplete="new-password" minlength="8" required')}
        <button class="btn wide" id="go">Change password</button></form>
      <p style="text-align:center;margin-top:18px;display:flex;justify-content:center;gap:18px"><button class="lnk" id="rs">Send a new code</button><button class="lnk" id="bk">Back to sign in</button></p>`);
    const f = $("#rf"); f.code.focus(); $("#bk").onclick = () => login(); $("#rs").onclick = () => forgot(null, u);
    f.onsubmit = async e => {
      e.preventDefault();
      if (!/^\d{6}$/.test(f.code.value.trim())) return reset({ text: "The code has 6 numbers." }, u);
      if (f.np.value.length < 8) return reset({ text: "Use at least 8 characters for the password." }, u);
      if (f.np.value !== f.np2.value) return reset({ text: "The two passwords do not match." }, u);
      busy($("#go"), true); const j = await post("admin_reset", { user: u, code: f.code.value.trim(), newPass: f.np.value });
      j.ok ? login({ ok: true, text: j.message }) : reset({ text: j.error }, u);
    };
  }

  /* =================== data =================== */
  async function load(quiet) {
    if (!quiet) root.innerHTML = `<div class="boot"><span class="spin dark"></span></div>`;
    loading = true;
    const j = await post("admin_data");
    loading = false;
    if (!j.ok) { if (j.expired || /session|password|log in/i.test(j.error || "")) { store.clear(); token = ""; return login({ text: j.error }); } if (!quiet) return login({ text: j.error }); toast(j.error, true); return; }
    if (!j.data || !j.data.items) { store.clear(); token = ""; return login({ text: "The server is still on the old version. Please wait a minute and try again." }); }
    S = { items: j.data.items, ready: j.data.ready, settings: j.data.settings, orders: j.orders || [], rows: j.settingsRows || [], rates: j.rates || [], discounts: j.discounts || [], keys: j.keys || [], log: j.log || [], version: j.version };
    S.items.forEach(x => { if (!x.gallery || !x.gallery.length) x.gallery = (D.gallery && D.gallery[x.id]) ? D.gallery[x.id].slice() : []; });
    S.ready.forEach(r => { if (!r.gallery || !r.gallery.length) r.gallery = (D.gallery && D.gallery[r.id]) ? D.gallery[r.id].slice() : []; });
    user = user || savedUser() || "admin";
    if (!quiet) route(); else if (!dirty) route();
  }
  const byId = id => S.items.find(x => x.id === id);
  const boxes = () => S.items.filter(x => x.type === "box");
  const products = () => S.items.filter(x => x.type !== "box");
  const boxable = () => products().filter(x => x.inBox && x.status !== "Archived");
  const pic = x => x && x.gallery && x.gallery[0] ? `<img class="thumb" src="${src(x.gallery[0], 120)}" alt="" loading="lazy">` : `<span class="thumb"></span>`;
  const badge = (t, cls) => `<span class="bdg b-${esc(cls || t)}">${esc(t)}</span>`;
  const cats = () => [...new Set(products().map(x => x.cat).filter(Boolean))].sort();
  const openOrders = () => S.orders.filter(o => ["Delivered", "Cancelled", "Returned"].indexOf(o.status) < 0);
  const readyPrice = r => { if (r.price && !r.priceAuto) return r.price; const parts = [r.box, ...r.items].map(byId); return parts.every(p => p && p.price) ? parts.reduce((s, p) => s + p.price, 0) : 0; };

  /* =================== shell & router =================== */
  const NAV = [["home", "Home", "home"], ["orders", "Orders", "orders"], ["products", "Products", "tag"], ["boxes", "Empty Boxes", "box"], ["giftboxes", "Gifts & Hampers", "gift"],
    ["customers", "Customers", "people"], ["discounts", "Discounts", "percent"], ["delivery", "Delivery", "truck"], ["settings", "Settings", "cog"], ["api", "API keys", "plug"], ["activity", "Activity", "list"]];
  function shell(active, body) {
    const nNew = S.orders.filter(o => o.status === "New").length;
    root.innerHTML = `<header class="top"><button class="burger" id="burger" aria-label="Menu">☰</button><img class="logo" src="/logo-reverse.svg" alt="Gift Haveli">
      <form class="search" id="gs">${I.search}<input id="gq" placeholder="Search orders, products, customers…" autocomplete="off"></form>
      <div class="who"><a href="${SITE}" target="_blank" rel="noopener">View store ${I.ext}</a><span class="avatar" title="${esc(user)}">${esc((user || "A")[0].toUpperCase())}</span></div></header>
      <div class="savebar" id="savebar"><b>Unsaved changes</b><button class="btn ghost sm" id="sbDiscard">Discard</button><button class="btn gold sm" id="sbSave">Save</button></div>
      <div class="layout"><nav class="side" id="side">
        ${NAV.slice(0, 5).map(n => navLink(n, active, n[0] === "orders" && nNew ? nNew : 0)).join("")}<div class="grp">Store</div>${NAV.slice(5).map(n => navLink(n, active)).join("")}
        <div class="foot">Backend v${esc(S.version)} · <button class="lnk" id="out">Log out</button></div></nav>
        <main class="main" id="main">${body}</main></div>`;
    $("#burger").onclick = () => $("#side").classList.toggle("open");
    $("#out").onclick = async () => { if (!confirmLeave()) return; post("admin_signout"); store.clear(); token = ""; S = null; login({ ok: true, text: "You have been signed out." }); };
    $("#gs").onsubmit = e => { e.preventDefault(); const q = $("#gq").value.trim(); if (q) go("search/" + encodeURIComponent(q)); };
    $("#sbDiscard").onclick = () => { dirty = null; route(); };
    $("#sbSave").onclick = () => dirty && dirty.save();
  }
  const navLink = ([k, n, ic], active, cnt) => `<a href="#${k}" class="${active === k ? "on" : ""}">${I[ic]}${n}${cnt ? `<span class="cnt">${cnt}</span>` : ""}</a>`;
  const go = h => { location.hash = h; };
  const confirmLeave = () => !dirty || confirm("You have unsaved changes. Leave without saving?");
  let lastHash = location.hash;
  window.addEventListener("hashchange", () => { if (!S) return; if (dirty && !confirmLeave()) { history.replaceState(null, "", lastHash); return; } dirty = null; route(); });
  window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  function setDirty(save) { dirty = { save }; $("#savebar").classList.add("show"); }
  function clean() { dirty = null; const sb = $("#savebar"); if (sb) sb.classList.remove("show"); }
  function route() {
    lastHash = location.hash; clean();
    const [page, a, b] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
    window.scrollTo(0, 0);
    const views = { home, orders: () => a ? orderView(a) : ordersList(), products: () => a ? productEdit(a, "product") : productsList(), boxes: () => a ? productEdit(a, "box") : boxesList(),
      giftboxes: () => a ? readyEdit(a) : readyList(), customers: () => a ? customerView(a) : customersList(), discounts, delivery, settings, api: apiPage, activity, search: () => searchPage(a || "") };
    (views[page] || home)();
  }

  /* =================== home =================== */
  function home() {
    const today = new Date().toDateString(), isToday = o => { const d = new Date(String(o.date).replace(/(\d+) (\w+) (\d{4})/, "$2 $1 $3")); return d.toDateString() === today; };
    const live = S.orders.filter(o => o.status !== "Cancelled" && o.status !== "Returned"), sales = live.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const act = products().filter(x => x.status === "Active");
    const noPrice = S.items.filter(x => x.status === "Active" && !x.price), noPhoto = S.items.filter(x => x.status === "Active" && !(x.gallery || []).length), out = S.items.filter(x => x.stock === "out" && x.status === "Active");
    const todo = [
      [S.orders.filter(o => o.status === "New").length, "new orders to confirm", "#orders"],
      [noPrice.length, "active products have no price (show Rs 0000)", "#products?f=noprice"],
      [noPhoto.length, "active products have no photo", "#products?f=nophoto"],
      [out.length, "products are out of stock", "#products?f=out"]
    ].filter(t => t[0]);
    shell("home", `<div class="ph"><h1>Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, ${esc(user)}</h1><span class="sp"></span><a class="btn" href="#products/new">Add product</a></div>
      <div class="stats">
        <div class="stat"><small>Orders today</small><b>${S.orders.filter(isToday).length}</b><span>${S.orders.length} orders in total</span></div>
        <div class="stat"><small>Open orders</small><b>${openOrders().length}</b><span>not delivered yet</span></div>
        <div class="stat"><small>Sales</small><b>${rs(sales)}</b><span>all orders except cancelled</span></div>
        <div class="stat"><small>Live products</small><b>${act.length}</b><span>${boxes().filter(x => x.status === "Active").length} empty boxes · ${S.ready.filter(r => r.status === "Active").length} gift boxes</span></div>
      </div>
      <div class="two"><div>
        <div class="tbl"><div class="tools"><b style="flex:1">Latest orders</b><a class="btn ghost sm" href="#orders">See all</a></div>${orderTable(S.orders.slice(0, 8), true)}</div>
      </div><div>
        <div class="card"><h3>To do</h3>${todo.length ? todo.map(t => `<p style="margin:0 0 10px"><a href="${t[2]}"><b>${t[0]}</b> ${t[1]}</a></p>`).join("") : `<p class="hint" style="margin:0">All good. Nothing waiting.</p>`}</div>
        <div class="card"><h3>How changes go live</h3><p class="hint" style="margin:0">Prices, text, photos and stock show to customers within about 5 minutes. Google's copy of the pages refreshes on its own every 30 minutes.</p></div>
      </div></div>`);
    bindOrderRows();
  }

  /* =================== orders =================== */
  let OF = { tab: "All", q: "", pay: "" };
  const orderTable = (list, small) => list.length ? `<table><thead><tr><th>Order</th><th>Date</th><th>Customer</th>${small ? "" : `<th class="hide-m">City</th>`}<th class="r">Total</th><th class="hide-m">Payment</th><th>Status</th></tr></thead><tbody>
    ${list.map(o => `<tr data-o="${esc(o.id)}"><td class="nowrap"><b>${esc(o.id)}</b></td><td class="nowrap">${esc(String(o.date).replace(/ \d\d:\d\d$/, ""))}</td><td class="nm"><b>${esc(o.name)}</b><small>${esc(o.phone)}</small></td>
      ${small ? "" : `<td class="hide-m">${esc(o.city)}</td>`}<td class="r nowrap">${Number(o.total) ? rs(o.total) : `<span style="color:#a86a12">${esc(o.estimate || "To confirm")}</span>`}</td><td class="hide-m">${badge(o.payment)}</td><td>${badge(o.status)}</td></tr>`).join("")}</tbody></table>`
    : `<div class="empty"><b>No orders here yet</b>When customers order on the website, the orders show here and in the Google Sheet.</div>`;
  const bindOrderRows = () => $$("[data-o]").forEach(r => r.onclick = () => go("orders/" + r.dataset.o));
  function ordersList() {
    const tabs = ["All", ...ORDER_ST], cnt = t => t === "All" ? S.orders.length : S.orders.filter(o => o.status === t).length;
    let list = S.orders.filter(o => OF.tab === "All" || o.status === OF.tab);
    if (OF.pay) list = list.filter(o => o.payment === OF.pay);
    if (OF.q) { const q = OF.q.toLowerCase(); list = list.filter(o => [o.id, o.name, o.phone, o.recName, o.recPhone, o.city, o.email, o.items].join(" ").toLowerCase().includes(q)); }
    shell("orders", `<div class="ph"><h1>Orders</h1><span class="sp"></span><button class="btn ghost" id="refresh">Refresh</button><button class="btn ghost" id="csv">Export CSV</button></div>
      <div class="tbl"><div class="tabs">${tabs.map(t => `<button data-tab="${t}" class="${OF.tab === t ? "on" : ""}">${t}<i>${cnt(t)}</i></button>`).join("")}</div>
      <div class="tools"><input class="grow" id="oq" placeholder="Search by order number, name, phone, city…" value="${esc(OF.q)}"><select id="op"><option value="">Any payment</option>${PAY_ST.map(p => `<option ${OF.pay === p ? "selected" : ""}>${p}</option>`).join("")}</select></div>
      ${orderTable(list)}</div>`);
    $$("[data-tab]").forEach(b => b.onclick = () => { OF.tab = b.dataset.tab; ordersList(); });
    $("#oq").oninput = e => { OF.q = e.target.value; clearTimeout(ordersList.t); ordersList.t = setTimeout(() => { ordersList(); const i = $("#oq"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    $("#op").onchange = e => { OF.pay = e.target.value; ordersList(); };
    $("#refresh").onclick = async () => { busy($("#refresh"), true); const j = await post("admin_orders"); if (j.ok) { S.orders = j.orders; toast("Orders refreshed"); } ordersList(); };
    $("#csv").onclick = () => downloadCsv("gift-haveli-orders.csv", list, ["id", "date", "status", "payment", "name", "phone", "email", "recName", "recPhone", "city", "address", "deliveryDate", "items", "itemsTotal", "discount", "delivery", "total", "payMethod", "courier", "notes"]);
    bindOrderRows();
  }
  function downloadCsv(name, rows, keys) {
    const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const csv = [keys.join(","), ...rows.map(r => keys.map(k => q(r[k])).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })); a.download = name; a.click();
  }
  const waLink = (phone, text) => { let p = String(phone || "").replace(/\D/g, ""); if (p.startsWith("0")) p = "92" + p.slice(1); return `https://wa.me/${p}?text=${encodeURIComponent(text)}`; };
  const STATUS_MSG = { New: "we have received it", Confirmed: "it is confirmed", Preparing: "we are preparing it", Prepared: "it is ready to send", Shipped: "it is on the way", Delivered: "it has been delivered", Cancelled: "it has been cancelled", Returned: "it has been returned" };
  function orderView(id) {
    const o = S.orders.find(x => x.id === id);
    if (!o) return shell("orders", `<div class="ph"><a class="back" href="#orders">←</a><h1>Order not found</h1></div><div class="card">This order is not in the list. Try Refresh on the Orders page.</div>`);
    const steps = ["New", "Confirmed", "Preparing", "Prepared", "Shipped", "Delivered"], at = steps.indexOf(o.status);
    const hist = String(o.history || "").split("\n").filter(Boolean).reverse();
    shell("orders", `<div class="ph noprint"><a class="back" href="#orders">←</a><h1>${esc(o.id)}</h1>${badge(o.status)}${badge(o.payment)}<span class="sp"></span>
        <a class="btn ghost" target="_blank" rel="noopener" href="${waLink(o.phone, `Assalam o Alaikum ${o.name}! This is Gift Haveli about your order ${o.id}: ${STATUS_MSG[o.status] || o.status}. Thank you!`)}">WhatsApp customer</a>
        <button class="btn ghost" id="inv">Print invoice</button><button class="btn ghost" id="slip">Packing slip</button></div>
      <div class="two"><div>
        <div class="card"><h3>Items</h3><div class="lines">${esc(o.items)}</div>
          <dl class="kv" style="margin-top:14px">${o.estimate ? `<dt>Price range</dt><dd>${esc(o.estimate)}</dd>` : ""}<dt>Items</dt><dd>${Number(o.itemsTotal) ? rs(o.itemsTotal) : "To confirm"}</dd>${Number(o.discount) ? `<dt>Discount</dt><dd>− ${rs(o.discount)} ${o.code ? "(" + esc(o.code) + ")" : ""}</dd>` : ""}<dt>Delivery</dt><dd>${rs(o.delivery)}</dd><dt>Final price</dt><dd style="font-size:1.1rem">${Number(o.total) ? rs(o.total) : "Not set yet"}</dd><dt>Payment</dt><dd>${esc(o.payMethod || "Cash on Delivery")}</dd></dl>
          ${o.notes ? `<p class="note info" style="margin:14px 0 0">${esc(o.notes)}</p>` : ""}${o.photos ? `<p style="margin:12px 0 0"><b>Customer photos:</b><br>${String(o.photos).split("\n").map((l, i) => `<a href="${esc(l)}" target="_blank" rel="noopener">Photo ${i + 1}</a>`).join(" · ")}</p>` : ""}</div>
        <div class="card"><h3>Gift details</h3><dl class="kv"><dt>Occasion</dt><dd>${esc(o.occasion || "—")}</dd><dt>Gift message</dt><dd>${esc(o.message || "—")}</dd><dt>Custom text</dt><dd>${esc(o.custom || "—")}</dd><dt>Delivery date</dt><dd>${esc(o.deliveryDate || "Any time")}</dd></dl></div>
        <div class="card"><h3>History</h3><ul class="timeline">${hist.length ? hist.map(h => { const [t, ...m] = h.split(" — "); return `<li><b>${esc(m.join(" — "))}</b><br>${esc(t)}</li>`; }).join("") : `<li>No changes yet.</li>`}</ul></div>
      </div><div>
        <div class="card"><h3>Update order</h3><div class="steps">${steps.map((s, i) => `<span class="${i < at ? "done" : i === at ? "now" : ""}">${s}</span>`).join("")}</div>
          <label class="f">Order status<select id="ust">${ORDER_ST.map(s => `<option ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
          <label class="f">Payment<select id="upy">${PAY_ST.map(s => `<option ${o.payment === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
          <label class="f">Final price agreed on WhatsApp <small>(with delivery)</small><div class="pre"><span>Rs</span><input id="ufp" inputmode="numeric" value="${Number(o.total) || ""}" placeholder="e.g. 3500"></div></label>
          <label class="f">Courier and tracking number<input id="ucr" value="${esc(o.courier || "")}" placeholder="e.g. TCS 123456789"></label>
          <label class="f">Note for the history <small>(optional)</small><input id="unt" placeholder="e.g. Called the customer, confirmed address"></label>
          <label class="f">Private notes <small>(only you see these)</small><textarea id="uin" style="min-height:70px">${esc(o.internal || "")}</textarea></label>
          <button class="btn" id="usave" style="width:100%">Save changes</button></div>
        <div class="card"><h3>Customer</h3><dl class="kv"><dt>Name</dt><dd><a href="#customers/${esc(String(o.phone).replace(/\D/g, ""))}">${esc(o.name)}</a></dd><dt>Phone</dt><dd><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></dd><dt>Email</dt><dd>${esc(o.email || "—")}</dd><dt>Country</dt><dd>${esc(o.country || "Pakistan")}</dd></dl></div>
        <div class="card"><h3>Deliver to</h3><dl class="kv"><dt>Name</dt><dd>${esc(o.recName)}</dd><dt>Phone</dt><dd><a href="tel:${esc(o.recPhone)}">${esc(o.recPhone)}</a></dd><dt>City</dt><dd>${esc(o.city)}</dd><dt>Address</dt><dd>${esc(o.address)}</dd></dl></div>
        <div class="card"><h3>Placed</h3><p style="margin:0">${esc(o.date)} · ${esc(o.source || "Website")}</p></div>
      </div></div>`);
    $("#usave").onclick = async () => {
      const b = $("#usave"); busy(b, true);
      const j = await post("admin_order_update", { id: o.id, status: $("#ust").value, payment: $("#upy").value, final: $("#ufp").value.replace(/[^\d]/g, ""), courier: $("#ucr").value, internal: $("#uin").value, note: $("#unt").value });
      busy(b, false, "Save changes");
      if (!j.ok) return toast(j.error, true);
      Object.assign(o, j.order); toast("Order updated"); orderView(o.id);
    };
    $("#inv").onclick = () => printDoc(o, true); $("#slip").onclick = () => printDoc(o, false);
  }
  function printDoc(o, invoice) {
    const w = window.open("", "_blank"); if (!w) return toast("Please allow pop-ups to print", true);
    w.document.write(`<!DOCTYPE html><html><head><title>${invoice ? "Invoice" : "Packing slip"} ${esc(o.id)}</title><style>body{font-family:Arial,sans-serif;color:#2B0F17;max-width:720px;margin:30px auto;padding:0 20px}
      .h{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #6A1B2E;padding-bottom:14px}.h img{height:46px}h1{font-size:22px;margin:0;color:#6A1B2E}
      .g{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:20px 0}.g h3{font-size:12px;text-transform:uppercase;color:#8a7768;margin:0 0 6px}pre{white-space:pre-wrap;font-family:inherit;line-height:1.6;background:#faf3e7;padding:14px;border-radius:8px}
      table{width:100%;border-collapse:collapse;margin-top:12px}td{padding:6px 0}td.r{text-align:right}.t td{border-top:2px solid #2B0F17;font-weight:bold;font-size:17px}.f{margin-top:30px;font-size:12px;color:#8a7768;text-align:center}</style></head><body>
      <div class="h"><img src="${location.origin}/logo.svg" alt="Gift Haveli"><div style="text-align:right"><h1>${invoice ? "Invoice" : "Packing slip"}</h1><div>${esc(o.id)}<br>${esc(String(o.date).replace(/ \d\d:\d\d$/, ""))}</div></div></div>
      <div class="g"><div><h3>${invoice ? "Bill to" : "From"}</h3>${esc(o.name)}<br>${esc(o.phone)}${o.email ? "<br>" + esc(o.email) : ""}</div><div><h3>Deliver to</h3>${esc(o.recName)}<br>${esc(o.recPhone)}<br>${esc(o.address)}<br>${esc(o.city)}</div></div>
      <h3 style="font-size:12px;text-transform:uppercase;color:#8a7768">Items</h3><pre>${esc(invoice ? o.items : String(o.items).replace(/ — (Rs [\d,]+( – [\d,]+)?|price (to confirm|on WhatsApp))/g, ""))}</pre>
      ${o.message ? `<p><b>Gift message:</b> ${esc(o.message)}</p>` : ""}
      ${invoice ? `<table><tr><td>Items</td><td class="r">${rs(o.itemsTotal)}</td></tr>${Number(o.discount) ? `<tr><td>Discount ${esc(o.code || "")}</td><td class="r">− ${rs(o.discount)}</td></tr>` : ""}<tr><td>Delivery</td><td class="r">${rs(o.delivery)}</td></tr><tr class="t"><td>Total</td><td class="r">${rs(o.total)}</td></tr></table><p>Payment: ${esc(o.payMethod || "Cash on Delivery")} · ${esc(o.payment)}</p>` : ""}
      <div class="f">Gift Haveli · gifthaveli.com · WhatsApp 0313-0111349 · Gifts that feel like home.</div><script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`);
    w.document.close();
  }

  /* =================== products list =================== */
  let PF = { status: "Active", section: "", cat: "", q: "", sel: new Set(), extra: "" };
  function productsList() {
    const f = new URLSearchParams(location.hash.split("?")[1] || ""); if (f.get("f")) { PF.extra = f.get("f"); PF.status = "All"; history.replaceState(null, "", "#products"); }
    let list = products();
    if (PF.status !== "All") list = list.filter(x => x.status === PF.status);
    if (PF.section === "custom") list = list.filter(x => x.inCustom); if (PF.section === "box") list = list.filter(x => x.inBox); if (PF.section === "both") list = list.filter(x => x.inBox && x.inCustom); if (PF.section === "none") list = list.filter(x => !x.inBox && !x.inCustom);
    if (PF.cat) list = list.filter(x => x.cat === PF.cat);
    if (PF.extra === "noprice") list = list.filter(x => !x.price && x.status === "Active"); if (PF.extra === "nophoto") list = list.filter(x => !(x.gallery || []).length && x.status === "Active"); if (PF.extra === "out") list = list.filter(x => x.stock === "out");
    if (PF.q) { const q = PF.q.toLowerCase(); list = list.filter(x => [x.id, x.name, x.cat, x.tags].join(" ").toLowerCase().includes(q)); }
    const cnt = s => s === "All" ? products().length : products().filter(x => x.status === s).length, sel = PF.sel;
    shell("products", `<div class="ph"><h1>Products</h1><span class="sp"></span><button class="btn ghost" id="pcsv">Export CSV</button><a class="btn" href="#products/new">Add product</a></div>
      ${PF.extra ? `<div class="note info">Showing: ${{ noprice: "products with no price", nophoto: "products with no photo", out: "out of stock" }[PF.extra]} · <button class="lnk" id="clrx">Show all</button></div>` : ""}
      <div class="tbl"><div class="tabs">${["Active", "Draft", "Archived", "All"].map(t => `<button data-st="${t}" class="${PF.status === t ? "on" : ""}">${t}<i>${cnt(t)}</i></button>`).join("")}</div>
      <div class="tools"><input class="grow" id="pq" placeholder="Search products" value="${esc(PF.q)}">
        <select id="psec"><option value="">All sections</option><option value="custom" ${PF.section === "custom" ? "selected" : ""}>Customized Gifts</option><option value="box" ${PF.section === "box" ? "selected" : ""}>Make Your Box</option><option value="both" ${PF.section === "both" ? "selected" : ""}>In both</option><option value="none" ${PF.section === "none" ? "selected" : ""}>In no section</option></select>
        <select id="pcat"><option value="">All categories</option>${cats().map(c => `<option ${PF.cat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
      ${sel.size ? `<div class="bulk"><b>${sel.size} selected</b>
        <select id="bk"><option value="">Change…</option><option value="status:Active">Make active</option><option value="status:Draft">Make draft</option><option value="status:Archived">Archive</option>
          <option value="inBox:true">Add to Make Your Box</option><option value="inBox:false">Remove from Make Your Box</option><option value="inCustom:true">Add to Customized Gifts</option><option value="inCustom:false">Remove from Customized Gifts</option>
          <option value="space:S">Space: Small</option><option value="space:M">Space: Medium</option><option value="space:L">Space: Large</option><option value="stock:In">In stock</option><option value="stock:Out">Out of stock</option><option value="price">Set price…</option><option value="cat">Set category…</option></select>
        <button class="btn gold sm" id="bkgo">Apply</button><button class="btn ghost sm" id="bkclr">Clear</button></div>` : ""}
      ${list.length ? `<table><thead><tr><th class="ck"><input type="checkbox" id="ckall" ${list.length && list.every(x => sel.has(x.id)) ? "checked" : ""}></th><th></th><th>Product</th><th class="hide-m">Sections</th><th class="hide-m">Space</th><th class="r">Price</th><th>Status</th></tr></thead><tbody>
        ${list.map(x => `<tr data-p="${x.id}" class="${sel.has(x.id) ? "sel" : ""}"><td class="ck"><input type="checkbox" data-ck="${x.id}" ${sel.has(x.id) ? "checked" : ""}></td><td>${pic(x)}</td>
          <td class="nm"><b>${esc(x.name)}</b><small>${esc(x.id)} · ${esc(x.cat)}${x.stock === "out" ? " · <span style='color:#a3281f'>Out of stock</span>" : ""}</small></td>
          <td class="hide-m"><div class="chipset">${x.inCustom ? `<span class="chip">Customized</span>` : ""}${x.inBox ? `<span class="chip">Make Your Box</span>` : ""}</div></td>
          <td class="hide-m">${x.inBox ? `<span class="pts">${PTS[x.space] ?? 2}</span>` : "—"}</td><td class="r nowrap">${x.price ? rg(x.price, x.priceTo) : `<span style="color:#a86a12">No price</span>`}</td><td>${badge(x.status)}</td></tr>`).join("")}</tbody></table>
        <div class="pager">${list.length} products</div>` : `<div class="empty"><b>No products found</b>Try another filter, or add a product.</div>`}</div>`);
    $$("[data-st]").forEach(b => b.onclick = () => { PF.status = b.dataset.st; PF.sel.clear(); productsList(); });
    $("#pq").oninput = e => { PF.q = e.target.value; clearTimeout(productsList.t); productsList.t = setTimeout(() => { productsList(); const i = $("#pq"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    $("#psec").onchange = e => { PF.section = e.target.value; productsList(); }; $("#pcat").onchange = e => { PF.cat = e.target.value; productsList(); };
    const cx = $("#clrx"); if (cx) cx.onclick = () => { PF.extra = ""; PF.status = "Active"; productsList(); };
    $$("[data-p]").forEach(r => r.onclick = e => { if (e.target.closest(".ck")) return; go("products/" + r.dataset.p); });
    $$("[data-ck]").forEach(c => c.onchange = () => { c.checked ? sel.add(c.dataset.ck) : sel.delete(c.dataset.ck); productsList(); });
    const ca = $("#ckall"); if (ca) ca.onchange = () => { list.forEach(x => ca.checked ? sel.add(x.id) : sel.delete(x.id)); productsList(); };
    $("#pcsv").onclick = () => downloadCsv("gift-haveli-products.csv", list, ["id", "name", "cat", "status", "price", "compare", "inCustom", "inBox", "space", "stock", "seoTitle", "seoDesc", "slug"]);
    if (sel.size) {
      $("#bkclr").onclick = () => { sel.clear(); productsList(); };
      $("#bkgo").onclick = async () => {
        const v = $("#bk").value; if (!v) return toast("Choose a change first", true);
        const patch = {};
        if (v === "price") { const p = prompt("New price in Rs for " + sel.size + " products:"); if (!p || !(+p > 0)) return; patch.price = +p; }
        else if (v === "cat") { const c = prompt("New category name:"); if (!c) return; patch.cat = c.trim(); }
        else { const [k, val] = v.split(":"); patch[k] = val === "true" ? true : val === "false" ? false : val; }
        if (patch.status === "Archived" && !confirm(`Archive ${sel.size} products? They leave the website but stay in the sheet, and you can bring them back any time.`)) return;
        busy($("#bkgo"), true); const j = await post("admin_bulk", { ids: [...sel], patch });
        if (!j.ok) { busy($("#bkgo"), false, "Apply"); return toast(j.error, true); }
        toast(`${j.done} products updated`); sel.clear(); await load(true); productsList();
      };
    }
  }

  /* =================== product / empty box editor =================== */
  function productEdit(id, kind) {
    const isNew = id === "new", orig = isNew ? { id: "", name: "", type: kind, cat: kind === "box" ? "Boxes" : "", price: 0, compare: 0, cost: 0, status: "Draft", inBox: false, inCustom: kind !== "box", space: "M", cap: kind === "box" ? 8 : 0, stock: "in", custom: "none", gallery: [], desc: "", short: "", seoTitle: "", seoDesc: "", slug: "", tags: "", size: "", notes: "", drive: "", only: [], max: 0 } : byId(id);
    if (!orig) return shell(kind === "box" ? "boxes" : "products", `<div class="ph"><a class="back" href="#${kind === "box" ? "boxes" : "products"}">←</a><h1>Not found</h1></div>`);
    const box = orig.type === "box", back = box ? "#boxes" : "#products";
    const E = JSON.parse(JSON.stringify(orig)); E.only = E.only || []; E.gallery = E.gallery || [];
    const urlFor = () => box ? "/box/" + (E.slug || slug(E.name)) : "/product/" + (E.slug || slug(E.name));
    const render = () => {
      const title = E.seoTitle || `${E.name || "Product name"} | Gift Haveli Pakistan`, desc = E.seoDesc || E.short || E.desc || "";
      shell(box ? "boxes" : "products", `<div class="ph"><a class="back" href="${back}">←</a><h1>${isNew ? (box ? "Add empty box" : "Add product") : esc(orig.name)}</h1>${isNew ? "" : badge(E.status)}<span class="sp"></span>
          ${!isNew && E.status === "Active" ? `<a class="btn ghost" href="${SITE}${urlFor()}" target="_blank" rel="noopener">View on store ${I.ext}</a>` : ""}${!isNew ? `<button class="btn ghost" id="dup">Duplicate</button>` : ""}</div>
        <div class="two"><div>
          <div class="card"><label class="f">Title<input data-k="name" value="${esc(E.name)}" placeholder="${box ? "e.g. Gift Box Heart Red" : "e.g. Printed Mug"}"></label>
            <label class="f">Short text <small>— one line shown on cards and at the top of the page</small><input data-k="short" maxlength="160" value="${esc(E.short)}"></label>
            <label class="f">Description <small>— the full paragraph on the product page. Write it for people first; mention what it is, who it is for and the occasion. This also helps Google.</small><span class="count" id="dc"></span><textarea data-k="desc" style="min-height:160px">${esc(E.desc)}</textarea></label></div>
          <div class="card"><h3>Photos</h3><p class="hint">The first photo is the main one. JPG or PNG, up to 8 MB. Square photos look best.</p><div class="media" id="media"></div><input type="file" id="up" accept="image/jpeg,image/png,image/webp" multiple hidden></div>
          <div class="card"><h3>Pricing</h3><div class="g3">
            <label class="f">Lowest price<div class="pre"><span>Rs</span><input data-k="price" inputmode="numeric" value="${E.price || ""}" placeholder="Not set"></div><small>Empty = "Price on WhatsApp".</small></label>
            <label class="f">Highest price<div class="pre"><span>Rs</span><input data-k="priceTo" inputmode="numeric" value="${E.priceTo || ""}" placeholder="Same as lowest"></div><small>Shown as "Rs lowest – highest".</small></label>
            <label class="f">Compare-at price<div class="pre"><span>Rs</span><input data-k="compare" inputmode="numeric" value="${E.compare || ""}" placeholder="Not set"></div><small>Old price, shown crossed out.</small></label>
            <label class="f">Cost <small>(only you see it)</small><div class="pre"><span>Rs</span><input data-k="cost" inputmode="numeric" value="${E.cost || ""}" placeholder="Not set"></div><small id="margin"></small></label></div></div>
          ${box ? `<div class="card"><h3>Box space</h3><p class="hint">How much the box can hold. Items use points: Small = 1, Medium = 2, Large = 4. Example: a box with 8 points holds 4 medium items, or 2 large ones, or 8 small ones.</p>
              <div class="g2"><label class="f">Space in this box (points)<input data-k="cap" inputmode="numeric" value="${E.cap || ""}"></label><label class="f">Outside size <small>(inches, optional)</small><input data-k="size" value="${esc(E.size)}" placeholder="e.g. 12 x 8 x 2.5"></label></div>
              <p class="hint" style="margin:0" id="capEx"></p></div>`
            : `<div class="card"><h3>Make Your Box</h3><label class="check"><input type="checkbox" data-k="inBox" ${E.inBox ? "checked" : ""}><span>Customers can put this inside their own box<small>It shows in "Make Your Box".</small></span></label>
              <div id="boxset" ${E.inBox ? "" : "hidden"}><div class="g2" style="margin-top:8px"><label class="f">How much space it takes<select data-k="space">${Object.keys(SPACE).map(k => `<option value="${k}" ${String(E.space) === k ? "selected" : ""}>${SPACE[k]}</option>`).join("")}</select></label>
                <label class="f">Most in one box <small>(empty = no limit)</small><input data-k="max" inputmode="numeric" value="${E.max || ""}" placeholder="e.g. 1"></label></div>
                <label class="f">Fits only in these boxes <small>(empty = fits in any box that has space)</small></label><div class="chipset" id="only">${boxes().filter(b => b.status !== "Archived").map(b => `<label class="chip" style="cursor:pointer;display:inline-flex;gap:5px;align-items:center"><input type="checkbox" data-only="${b.id}" ${E.only.includes(b.id) ? "checked" : ""} style="width:14px;height:14px">${esc(b.name.replace(/^Gift (Box )?/, ""))}</label>`).join("")}</div></div></div>`}
          <div class="card"><h3>Search engine listing</h3><p class="hint">How this page can look on Google. Leave empty to use the title and short text.</p>
            <div class="serp"><div class="u">gifthaveli.com › ${esc(urlFor().replace(/^\//, "").replace("/", " › "))}</div><div class="t">${esc(title.slice(0, 70))}${title.length > 70 ? "…" : ""}</div><div class="d">${esc(desc.slice(0, 160))}${desc.length > 160 ? "…" : ""}</div></div>
            <label class="f" style="margin-top:12px">Page title <span class="count" id="tc"></span><input data-k="seoTitle" value="${esc(E.seoTitle)}" placeholder="${esc(E.name || "")} | Gift Haveli Pakistan"></label>
            <label class="f">Meta description <span class="count" id="mc"></span><textarea data-k="seoDesc" style="min-height:70px" placeholder="1–2 sentences, about 150 characters">${esc(E.seoDesc)}</textarea></label>
            <label class="f">URL handle <small>— changing it changes the page link</small><div class="inrow"><span class="mono">${box ? "/box/" : "/product/"}</span><input data-k="slug" value="${esc(E.slug)}" placeholder="${esc(slug(E.name))}"></div></label></div>
        </div><div>
          <div class="card"><h3>Status</h3><select data-k="status">${["Active", "Draft", "Archived"].map(s => `<option ${E.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
            <p class="hint" style="margin:8px 0 0">Active = on the website. Draft = hidden while you work on it. Archived = removed from the website but kept safe.</p></div>
          ${box ? "" : `<div class="card"><h3>Sections</h3><label class="check"><input type="checkbox" data-k="inCustom" ${E.inCustom ? "checked" : ""}><span>Customized Gifts<small>Sold on its own, on the Customize pages.</small></span></label>
            <label class="check"><input type="checkbox" data-k="inBox2" ${E.inBox ? "checked" : ""}><span>Make Your Box<small>Can go inside a box.</small></span></label></div>`}
          <div class="card"><h3>Organize</h3>${box ? "" : `<label class="f">Category<input data-k="cat" list="catlist" value="${esc(E.cat)}"><datalist id="catlist">${cats().map(c => `<option>${esc(c)}</option>`).join("")}</datalist></label>
            <label class="f">Customer can add<select data-k="custom">${CUSTOM.map(c => `<option value="${c.toLowerCase()}" ${E.custom === c.toLowerCase() ? "selected" : ""}>${{ None: "Nothing (ready to gift)", Text: "A name or text", Photo: "A photo", Both: "A photo and text" }[c]}</option>`).join("")}</select></label>`}
            <label class="f">Stock<select data-k="stock"><option value="in" ${E.stock !== "out" ? "selected" : ""}>In stock</option><option value="out" ${E.stock === "out" ? "selected" : ""}>Out of stock</option></select></label>
            <label class="f">Tags <small>(comma separated, for search)</small><input data-k="tags" value="${esc(E.tags)}" placeholder="eid, for her, birthday"></label>
            ${box ? "" : `<label class="f">Size <small>(optional)</small><input data-k="size" value="${esc(E.size)}"></label>`}</div>
          <div class="card"><h3>Private</h3><label class="f">Drive folder link<input data-k="drive" value="${esc(E.drive)}" placeholder="https://drive.google.com/drive/folders/…"></label><label class="f">Notes<textarea data-k="notes" style="min-height:60px">${esc(E.notes)}</textarea></label>
            ${isNew ? "" : `<p class="hint" style="margin:0">ID ${esc(E.id)}${E.updated ? " · last saved " + esc(E.updated) : ""}</p>`}</div>
          ${isNew ? "" : `<div class="card"><button class="btn danger" id="arch" style="width:100%">${E.status === "Archived" ? "Bring back (make draft)" : "Archive " + (box ? "box" : "product")}</button></div>`}
        </div></div>`);
      bindEditor();
    };
    const counters = () => {
      const c = (el, n, max) => { if (!el) return; el.textContent = n + (max ? " / " + max : " characters"); el.classList.toggle("over", !!(max && n > max)); };
      c($("#tc"), (E.seoTitle || "").length, 60); c($("#mc"), (E.seoDesc || "").length, 160); c($("#dc"), (E.desc || "").length);
      const m = $("#margin"); if (m) m.textContent = E.price && E.cost ? `Profit ${rs(E.price - E.cost)} (${Math.round((E.price - E.cost) / E.price * 100)}%)` : "";
      const ce = $("#capEx"); if (ce) { const p = +E.cap || 0; ce.textContent = p ? `Holds about ${p} small, ${Math.floor(p / 2)} medium or ${Math.floor(p / 4)} large items.` : ""; }
      const serp = $(".serp"); if (serp) { const t = E.seoTitle || `${E.name || "Product name"} | Gift Haveli Pakistan`, d = E.seoDesc || E.short || E.desc || ""; serp.querySelector(".t").textContent = t.slice(0, 70) + (t.length > 70 ? "…" : ""); serp.querySelector(".d").textContent = d.slice(0, 160) + (d.length > 160 ? "…" : ""); }
    };
    const media = () => {
      $("#media").innerHTML = E.gallery.map((g, i) => `<div class="m ${i === 0 ? "first" : ""}"><img src="${src(g, 500)}" alt=""><button class="x" data-rm="${i}" title="Remove">×</button><div class="mv">${i ? `<button data-mv="${i}" data-d="-1" title="Move left">◀</button>` : ""}${i < E.gallery.length - 1 ? `<button data-mv="${i}" data-d="1" title="Move right">▶</button>` : ""}</div></div>`).join("")
        + `<label class="add" for="up">+ Add photos</label><button type="button" class="add" id="addref" style="font:inherit">+ Add by link or file name</button>`;
      $$("[data-rm]", $("#media")).forEach(b => b.onclick = () => { E.gallery.splice(+b.dataset.rm, 1); media(); mark(); });
      $$("[data-mv]", $("#media")).forEach(b => b.onclick = () => { const i = +b.dataset.mv, j = i + +b.dataset.d; [E.gallery[i], E.gallery[j]] = [E.gallery[j], E.gallery[i]]; media(); mark(); });
      $("#addref").onclick = () => { const v = prompt("Paste a Google Drive file link or ID, or a website file name like p/g/GH-068-1.jpg"); if (!v) return; const m = v.match(/[-\w]{25,}/); E.gallery.push(/^p\//.test(v.trim()) ? v.trim() : m ? m[0] : v.trim()); media(); mark(); };
    };
    const mark = () => { counters(); setDirty(save); };
    function bindEditor() {
      media(); counters();
      $$("[data-k]").forEach(el => {
        const k = el.dataset.k, ev = el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
        el.addEventListener(ev, () => {
          let v = el.type === "checkbox" ? el.checked : el.value;
          if (["price", "priceTo", "compare", "cost", "cap", "max"].includes(k)) v = Number(String(v).replace(/[^\d.]/g, "")) || 0;
          if (k === "inBox2") { E.inBox = v; const x = $('[data-k="inBox"]'); if (x) x.checked = v; $("#boxset").hidden = !v; }
          else E[k] = v;
          if (k === "inBox") { const x = $('[data-k="inBox2"]'); if (x) x.checked = v; $("#boxset").hidden = !v; }
          mark();
        });
      });
      $$("[data-only]").forEach(c => c.onchange = () => { E.only = $$("[data-only]").filter(x => x.checked).map(x => x.dataset.only); mark(); });
      $("#up").onchange = async e => {
        const files = [...e.target.files]; e.target.value = ""; if (!files.length) return;
        toast(`Uploading ${files.length} photo${files.length > 1 ? "s" : ""}…`);
        for (const file of files) {
          const img = await shrink(file); if (!img) { toast("Could not read " + file.name, true); continue; }
          const j = await post("admin_upload", { data: img.data, type: img.type, name: (E.id || "new") + "-" + file.name.replace(/\.\w+$/, "") + ".jpg", drive: E.drive });
          if (!j.ok) { toast(j.error, true); continue; }
          E.gallery.push(j.id); media(); mark();
        }
        toast("Photos added. Press Save to keep them.");
      };
      const dup = $("#dup"); if (dup) dup.onclick = () => { if (!confirmLeave()) return; clean(); const c = JSON.parse(JSON.stringify(E)); c.id = ""; c.name = E.name + " (copy)"; c.slug = ""; c.status = "Draft"; productEditCopy = c; go((box ? "boxes" : "products") + "/new"); };
      const ar = $("#arch"); if (ar) ar.onclick = async () => {
        const to = E.status === "Archived" ? "Draft" : "Archived";
        if (to === "Archived" && !confirm(`Archive "${E.name}"? It leaves the website but stays in the sheet. You can bring it back any time.`)) return;
        busy(ar, true); const j = await post("admin_save_product", { p: { id: E.id, status: to } });
        if (!j.ok) { busy(ar, false); return toast(j.error, true); }
        toast(to === "Archived" ? "Archived" : "Brought back as draft"); clean(); await load(true); go(back.slice(1));
      };
    }
    async function save() {
      if (!E.name.trim()) return toast("Please add a title", true);
      if (E.status === "Active" && !E.gallery.length && !confirm("This has no photo. Make it active anyway?")) return;
      const b = $("#sbSave"); busy(b, true);
      const p = { id: E.id, type: box ? "box" : "product", name: E.name, short: E.short, desc: E.desc, price: E.price, priceTo: E.priceTo, compare: E.compare, cost: E.cost, status: E.status, stock: E.stock === "out" ? "Out" : "In",
        tags: E.tags, size: E.size, drive: E.drive, notes: E.notes, gallery: E.gallery, seoTitle: E.seoTitle, seoDesc: E.seoDesc, slug: E.slug };
      if (box) { p.cap = E.cap; p.cat = E.cat || "Boxes"; p.inBox = false; p.inCustom = false; }
      else { p.cat = E.cat; p.custom = E.custom; p.inBox = E.inBox; p.inCustom = E.inCustom; p.space = E.space; p.max = E.max; p.only = E.only; }
      const j = await post("admin_save_product", { p });
      busy(b, false, "Save");
      if (!j.ok) return toast(j.error, true);
      clean(); toast(isNew ? "Added. It is a draft until you make it active." : "Saved");
      await load(true); if (isNew) go((box ? "boxes" : "products") + "/" + j.id); else route();
    }
    if (isNew && productEditCopy) { Object.assign(E, productEditCopy); productEditCopy = null; render(); mark(); return; }
    render();
  }
  let productEditCopy = null;
  function shrink(file) {
    return new Promise(res => {
      const r = new FileReader(); r.onerror = () => res(null);
      r.onload = () => { const i = new Image(); i.onerror = () => res(null); i.onload = () => { const k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement("canvas"); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); res({ type: "image/jpeg", data: c.toDataURL("image/jpeg", .88).split(",")[1] }); }; i.src = r.result; };
      r.readAsDataURL(file);
    });
  }

  /* =================== empty boxes =================== */
  function boxesList() {
    const list = boxes().sort((a, b) => (a.status === "Archived") - (b.status === "Archived"));
    shell("boxes", `<div class="ph"><h1>Empty Boxes</h1><span class="sp"></span><a class="btn" href="#boxes/new">Add empty box</a></div>
      <div class="note info">Each box has <b>space points</b>. In Make Your Box, items use space: Small = 1, Medium = 2, Large = 4. The customer cannot add more than the box holds. Please check these numbers against your real boxes.</div>
      <div class="tbl"><table><thead><tr><th></th><th>Box</th><th>Space</th><th class="hide-m">Fits about</th><th class="r">Price</th><th>Status</th></tr></thead><tbody>
      ${list.map(x => `<tr data-b="${x.id}"><td>${pic(x)}</td><td class="nm"><b>${esc(x.name)}</b><small>${esc(x.id)}${x.size ? " · " + esc(x.size) + " in" : ""}</small></td><td><span class="pts">${x.cap}</span> points</td>
        <td class="hide-m">${x.cap} small · ${Math.floor(x.cap / 2)} medium · ${Math.floor(x.cap / 4)} large</td><td class="r">${x.price ? rg(x.price, x.priceTo) : `<span style="color:#a86a12">No price</span>`}</td><td>${badge(x.status)}</td></tr>`).join("")}</tbody></table></div>`);
    $$("[data-b]").forEach(r => r.onclick = () => go("boxes/" + r.dataset.b));
  }

  /* =================== gift boxes (ready boxes) =================== */
  function readyList() {
    const list = S.ready.slice().sort((a, b) => (a.status === "Archived") - (b.status === "Archived"));
    shell("giftboxes", `<div class="ph"><h1>Gifts &amp; Hampers</h1><span class="sp"></span><a class="btn" href="#giftboxes/new">Add gift / hamper / bouquet</a></div>
      <div class="tbl"><table><thead><tr><th></th><th>Gift box</th><th class="hide-m">Inside</th><th class="r">Price</th><th>Status</th></tr></thead><tbody>
      ${list.map(r => { const bx = byId(r.box), p = readyPrice(r); return `<tr data-r="${esc(r.id)}"><td>${pic(r)}</td><td class="nm"><b>${esc(r.name)}</b><small>${esc(r.id)} · ${esc(bx ? bx.name : r.box)}</small></td>
        <td class="hide-m" style="max-width:320px">${esc(r.items.map(i => (byId(i) || { name: i }).name).join(", ") || r.short || "")}</td><td class="r nowrap">${p ? rs(p) : `<span style="color:#a86a12">No price</span>`}${r.price && !r.priceAuto ? "" : `<br><small style="color:#8d7c70">added up</small>`}</td><td>${badge(r.status)}</td></tr>`; }).join("")}</tbody></table></div>`);
    $$("[data-r]").forEach(r => r.onclick = () => go("giftboxes/" + r.dataset.r));
  }
  function readyEdit(id) {
    const isNew = id === "new", orig = isNew ? { id: "", name: "", box: (boxes()[0] || {}).id, items: [], price: 0, compare: 0, status: "Draft", short: "", desc: "", gallery: [], seoTitle: "", seoDesc: "", slug: "" } : S.ready.find(r => r.id === id && r.status !== "Archived") || S.ready.find(r => r.id === id);
    if (!orig) return shell("giftboxes", `<div class="ph"><a class="back" href="#giftboxes">←</a><h1>Not found</h1></div>`);
    const E = JSON.parse(JSON.stringify(orig)); if (E.priceAuto) E.price = 0;
    let filt = "";
    const used = () => E.items.reduce((s, i) => s + (PTS[(byId(i) || {}).space] ?? 2), 0);
    const render = () => {
      const bx = byId(E.box), cap = bx ? bx.cap : 0, u = used(), auto = [E.box, ...E.items].map(byId).every(p => p && p.price) ? [E.box, ...E.items].reduce((s, i) => s + (byId(i).price || 0), 0) : 0;
      const counts = {}; E.items.forEach(i => counts[i] = (counts[i] || 0) + 1);
      const avail = boxable().filter(x => !filt || (x.name + " " + x.cat).toLowerCase().includes(filt.toLowerCase()));
      shell("giftboxes", `<div class="ph"><a class="back" href="#giftboxes">←</a><h1>${isNew ? "Add gift box" : esc(orig.name)}</h1>${isNew ? "" : badge(E.status)}<span class="sp"></span>${!isNew && E.status === "Active" ? `<a class="btn ghost" target="_blank" rel="noopener" href="${SITE}/ready/${esc(E.slug || slug(E.name))}">View on store ${I.ext}</a>` : ""}</div>
        <div class="two"><div>
          <div class="card"><label class="f">Name<input data-k="name" value="${esc(E.name)}" placeholder="e.g. The Gentleman"></label>
            <label class="f">Short text<input data-k="short" value="${esc(E.short)}" maxlength="160"></label>
            <label class="f">Description<textarea data-k="desc" style="min-height:130px">${esc(E.desc)}</textarea></label></div>
          <div class="card"><h3>Photos</h3><div class="media" id="media"></div><input type="file" id="up" accept="image/jpeg,image/png,image/webp" multiple hidden></div>
          <div class="card"><h3>What's inside</h3><label class="f">Empty box <small>(none for bouquets)</small><select data-k="box"><option value="" ${E.box ? "" : "selected"}>No box</option>${boxes().filter(b => b.status !== "Archived" || b.id === E.box).map(b => `<option value="${b.id}" ${E.box === b.id ? "selected" : ""}>${esc(b.name)} — ${b.cap} points</option>`).join("")}</select></label>
            <div class="inrow"><b style="flex:1">Space used: ${u} of ${cap} points</b>${u > cap ? `<span class="bdg b-Cancelled">Too full</span>` : ""}</div><div class="space ${u > cap ? "over" : ""}"><i style="width:${cap ? Math.min(100, u / cap * 100) : 0}%"></i></div>
            ${E.items.length ? `<div class="picker" style="margin:10px 0">${Object.keys(counts).map(i => { const x = byId(i) || { name: i }; return `<div class="row">${pic(x)}<div class="n"><b>${esc(x.name)}</b><small>${x.price ? rs(x.price) : "no price"} · <span class="pts">${PTS[x.space] ?? 2}</span> each</small></div><div class="qty"><button data-dec="${i}">−</button><span>${counts[i]}</span><button data-inc="${i}">+</button></div></div>`; }).join("")}</div>` : `<p class="hint" style="margin:10px 0">Add items from the list below.</p>`}
            <input id="pf" placeholder="Search items that can go in a box…" value="${esc(filt)}" style="margin:6px 0 8px">
            <div class="picker">${avail.map(x => `<div class="row">${pic(x)}<div class="n"><b>${esc(x.name)}</b><small>${esc(x.cat)} · ${x.price ? rs(x.price) : "no price"} · <span class="pts">${PTS[x.space] ?? 2}</span></small></div><button class="btn ghost sm" data-inc="${x.id}">Add</button></div>`).join("") || `<p class="hint" style="padding:10px">No items. Tick "Make Your Box" on a product first.</p>`}</div></div>
          <div class="card"><h3>Search engine listing</h3><label class="f">Page title<input data-k="seoTitle" value="${esc(E.seoTitle)}" placeholder="${esc(E.name)} Gift Box | Gift Haveli"></label><label class="f">Meta description<textarea data-k="seoDesc" style="min-height:60px">${esc(E.seoDesc)}</textarea></label>
            <label class="f">URL handle<div class="inrow"><span class="mono">/ready/</span><input data-k="slug" value="${esc(E.slug)}" placeholder="${esc(slug(E.name))}"></div></label></div>
        </div><div>
          <div class="card"><h3>Status</h3><select data-k="status">${["Active", "Draft", "Archived"].map(s => `<option ${E.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
          <div class="card"><h3>Type</h3><select data-k="kind">${["Gift Box", "Hamper", "Bouquet"].map(s => `<option ${(E.kind || "Gift Box") === s ? "selected" : ""}>${s}</option>`).join("")}</select><p class="hint">Shows under this tab on the website.</p></div>
          <div class="card"><h3>Price</h3><label class="f">Fixed price <small>(empty = box + items added up)</small><div class="pre"><span>Rs</span><input data-k="price" inputmode="numeric" value="${E.price || ""}"></div></label>
            <p class="hint" style="margin:0 0 10px">Added up now: ${auto ? rs(auto) : "some items have no price yet"}</p>
            <label class="f">Highest price <small>(with a fixed price)</small><div class="pre"><span>Rs</span><input data-k="priceTo" inputmode="numeric" value="${E.priceTo || ""}"></div></label>
            <label class="f">Compare-at price<div class="pre"><span>Rs</span><input data-k="compare" inputmode="numeric" value="${E.compare || ""}"></div></label></div>
          ${isNew ? "" : `<div class="card"><button class="btn danger" id="arch" style="width:100%">${E.status === "Archived" ? "Bring back (make draft)" : "Archive gift box"}</button></div>`}
        </div></div>`);
      bind();
    };
    const media = () => {
      $("#media").innerHTML = E.gallery.map((g, i) => `<div class="m ${i === 0 ? "first" : ""}"><img src="${src(g, 500)}" alt=""><button class="x" data-rm="${i}">×</button></div>`).join("") + `<label class="add" for="up">+ Add photos</label>`;
      $$("[data-rm]", $("#media")).forEach(b => b.onclick = () => { E.gallery.splice(+b.dataset.rm, 1); media(); setDirty(save); });
    };
    function bind() {
      media();
      $$("[data-k]").forEach(el => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { let v = el.value; if (["price", "priceTo", "compare"].includes(el.dataset.k)) v = Number(String(v).replace(/[^\d.]/g, "")) || 0; E[el.dataset.k] = v; setDirty(save); if (el.dataset.k === "box") render(); }));
      $$("[data-inc]").forEach(b => b.onclick = () => { E.items.push(b.dataset.inc); setDirty(save); render(); });
      $$("[data-dec]").forEach(b => b.onclick = () => { const i = E.items.lastIndexOf(b.dataset.dec); if (i >= 0) E.items.splice(i, 1); setDirty(save); render(); });
      $("#pf").oninput = e => { filt = e.target.value; clearTimeout(bind.t); bind.t = setTimeout(() => { render(); const i = $("#pf"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
      $("#up").onchange = async e => {
        const files = [...e.target.files]; e.target.value = "";
        for (const file of files) { const img = await shrink(file); if (!img) continue; const j = await post("admin_upload", { data: img.data, type: img.type, name: (E.id || "giftbox") + ".jpg" }); if (j.ok) { E.gallery.push(j.id); media(); setDirty(save); } else toast(j.error, true); }
      };
      const ar = $("#arch"); if (ar) ar.onclick = async () => { const to = E.status === "Archived" ? "Draft" : "Archived"; if (to === "Archived" && !confirm(`Archive "${E.name}"? You can bring it back any time.`)) return; const j = await post("admin_save_ready", { r: { id: E.id, status: to } }); if (!j.ok) return toast(j.error, true); clean(); await load(true); go("giftboxes"); };
      if (dirty) $("#savebar").classList.add("show");
    }
    async function save() {
      if (!E.name.trim()) return toast("Please add a name", true);
      const bx = byId(E.box); if (bx && used() > bx.cap && !confirm(`These items need ${used()} points but the box holds ${bx.cap}. Save anyway?`)) return;
      const b = $("#sbSave"); busy(b, true);
      const j = await post("admin_save_ready", { r: { id: E.id, name: E.name, box: E.box, items: E.items, price: E.price, priceTo: E.priceTo, compare: E.compare, status: E.status, kind: E.kind || "Gift Box", short: E.short, desc: E.desc, gallery: E.gallery, seoTitle: E.seoTitle, seoDesc: E.seoDesc, slug: E.slug } });
      busy(b, false, "Save"); if (!j.ok) return toast(j.error, true);
      clean(); toast("Saved"); await load(true); go("giftboxes/" + j.id);
    }
    render();
  }

  /* =================== customers =================== */
  const customers = () => {
    const m = {};
    S.orders.forEach(o => { const k = String(o.phone || "").replace(/\D/g, "").replace(/^92/, "0"); if (!k) return; const c = m[k] || (m[k] = { key: k, name: o.name, phone: o.phone, email: o.email, country: o.country, orders: [], spent: 0 }); c.orders.push(o); if (o.status !== "Cancelled" && o.status !== "Returned") c.spent += Number(o.total) || 0; if (o.email && !c.email) c.email = o.email; });
    return Object.values(m).sort((a, b) => b.orders.length - a.orders.length || b.spent - a.spent);
  };
  function customersList() {
    const list = customers();
    shell("customers", `<div class="ph"><h1>Customers</h1><span class="sp"></span>${list.length ? `<button class="btn ghost" id="ccsv">Export CSV</button>` : ""}</div>
      <div class="tbl">${list.length ? `<table><thead><tr><th>Customer</th><th class="hide-m">Email</th><th>Orders</th><th class="r">Spent</th><th class="hide-m">Last order</th></tr></thead><tbody>
      ${list.map(c => `<tr data-c="${c.key}"><td class="nm"><b>${esc(c.name)}</b><small>${esc(c.phone)}</small></td><td class="hide-m">${esc(c.email || "—")}</td><td>${c.orders.length}</td><td class="r">${rs(c.spent)}</td><td class="hide-m">${esc(String(c.orders[0].date).replace(/ \d\d:\d\d$/, ""))}</td></tr>`).join("")}</tbody></table>`
      : `<div class="empty"><b>No customers yet</b>Customers are listed here after their first order.</div>`}</div>`);
    $$("[data-c]").forEach(r => r.onclick = () => go("customers/" + r.dataset.c));
    const b = $("#ccsv"); if (b) b.onclick = () => downloadCsv("gift-haveli-customers.csv", list.map(c => ({ ...c, orders: c.orders.length })), ["name", "phone", "email", "country", "orders", "spent"]);
  }
  function customerView(key) {
    const c = customers().find(x => x.key === key);
    if (!c) return shell("customers", `<div class="ph"><a class="back" href="#customers">←</a><h1>Not found</h1></div>`);
    shell("customers", `<div class="ph"><a class="back" href="#customers">←</a><h1>${esc(c.name)}</h1><span class="sp"></span><a class="btn ghost" target="_blank" rel="noopener" href="${waLink(c.phone, `Assalam o Alaikum ${c.name}! This is Gift Haveli.`)}">WhatsApp</a></div>
      <div class="stats"><div class="stat"><small>Orders</small><b>${c.orders.length}</b></div><div class="stat"><small>Spent</small><b>${rs(c.spent)}</b></div><div class="stat"><small>Phone</small><b style="font-size:1.1rem">${esc(c.phone)}</b><span>${esc(c.email || "")}</span></div></div>
      <div class="tbl">${orderTable(c.orders)}</div>`);
    bindOrderRows();
  }

  /* =================== discounts =================== */
  function discounts() {
    let rows = S.discounts.map(r => r.slice());
    const draw = () => {
      shell("discounts", `<div class="ph"><h1>Discounts</h1><span class="sp"></span><button class="btn ghost" id="add">Add code</button></div>
        <div class="note info">Customers type the code at checkout. "%" takes a percent off the items; "Rs" takes a fixed amount off. Leave "Uses left" empty for no limit.</div>
        <div class="tbl"><table><thead><tr><th>Code</th><th>Type</th><th>Value</th><th class="hide-m">Min order</th><th class="hide-m">Uses left</th><th class="hide-m">Expires</th><th>Active</th><th class="hide-m">Used</th><th></th></tr></thead><tbody>
        ${rows.length ? rows.map((r, i) => `<tr style="cursor:default"><td><input data-i="${i}" data-c="0" value="${esc(r[0])}" style="text-transform:uppercase;min-width:110px"></td>
          <td><select data-i="${i}" data-c="1"><option ${r[1] !== "Rs" ? "selected" : ""}>%</option><option ${r[1] === "Rs" ? "selected" : ""}>Rs</option></select></td>
          <td><input data-i="${i}" data-c="2" value="${esc(r[2])}" inputmode="numeric" style="width:80px"></td><td class="hide-m"><input data-i="${i}" data-c="3" value="${esc(r[3])}" inputmode="numeric" style="width:90px"></td>
          <td class="hide-m"><input data-i="${i}" data-c="4" value="${esc(r[4])}" inputmode="numeric" style="width:70px"></td><td class="hide-m"><input type="date" data-i="${i}" data-c="5" value="${esc(String(r[5] || "").slice(0, 10))}"></td>
          <td><select data-i="${i}" data-c="6"><option value="Y" ${String(r[6]).toUpperCase() === "Y" ? "selected" : ""}>Yes</option><option value="N" ${String(r[6]).toUpperCase() !== "Y" ? "selected" : ""}>No</option></select></td>
          <td class="hide-m">${esc(r[7] || 0)}</td><td><button class="btn ghost sm" data-del="${i}" title="Remove">×</button></td></tr>`).join("") : `<tr><td colspan="9"><div class="empty"><b>No discount codes</b>Add one for Eid, a launch or loyal customers.</div></td></tr>`}</tbody></table></div>`);
      $$("[data-i]").forEach(el => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { rows[+el.dataset.i][+el.dataset.c] = el.dataset.c === "0" ? el.value.toUpperCase().replace(/\s/g, "") : el.value; setDirty(save); }));
      $$("[data-del]").forEach(b => b.onclick = () => { rows.splice(+b.dataset.del, 1); setDirty(save); draw(); $("#savebar").classList.add("show"); });
      $("#add").onclick = () => { rows.push(["", "%", "10", "", "", "", "Y", 0, ""]); setDirty(save); draw(); $("#savebar").classList.add("show"); };
    };
    async function save() {
      const codes = rows.map(r => r[0]).filter(Boolean); if (new Set(codes).size !== codes.length) return toast("Two codes have the same name", true);
      const b = $("#sbSave"); busy(b, true); const j = await post("admin_discounts", { rows }); busy(b, false, "Save");
      if (!j.ok) return toast(j.error, true); clean(); toast("Discounts saved"); await load(true); discounts();
    }
    draw();
  }

  /* =================== delivery =================== */
  function delivery() {
    let rows = S.rates.map(r => r.slice()), s = { freeAbove: S.settings.freeAbove || "" };
    const draw = () => {
      shell("delivery", `<div class="ph"><h1>Delivery</h1></div>
        <div class="card"><h3>Charges by city</h3><p class="hint">The customer picks a city at checkout. "Other cities" is used for any city not in the list.</p>
          <div class="tbl" style="box-shadow:none"><table><thead><tr><th>City</th><th>Charge</th><th class="hide-m">Days</th><th>On</th><th></th></tr></thead><tbody>
          ${rows.map((r, i) => `<tr style="cursor:default"><td><input data-i="${i}" data-c="0" value="${esc(r[0])}" ${/^other/i.test(r[0]) ? "readonly" : ""}></td><td><div class="pre"><span>Rs</span><input data-i="${i}" data-c="1" value="${esc(r[1])}" inputmode="numeric" style="width:110px"></div></td>
            <td class="hide-m"><input data-i="${i}" data-c="2" value="${esc(r[2])}" placeholder="2-3" style="width:80px"></td><td><select data-i="${i}" data-c="3"><option value="Y" ${String(r[3] || "Y").toUpperCase() === "Y" ? "selected" : ""}>Yes</option><option value="N" ${String(r[3]).toUpperCase() === "N" ? "selected" : ""}>No</option></select></td>
            <td>${/^other/i.test(r[0]) ? "" : `<button class="btn ghost sm" data-del="${i}">×</button>`}</td></tr>`).join("")}</tbody></table></div>
          <p style="margin:10px 0 0"><button class="btn ghost sm" id="addc">Add city</button></p></div>
        <div class="card"><h3>Free delivery</h3><label class="f" style="max-width:280px">Free delivery on orders above<div class="pre"><span>Rs</span><input id="fa" value="${esc(s.freeAbove)}" inputmode="numeric" placeholder="empty = never free"></div></label></div>`);
      $$("[data-i]").forEach(el => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { rows[+el.dataset.i][+el.dataset.c] = el.value; setDirty(save); }));
      $$("[data-del]").forEach(b => b.onclick = () => { rows.splice(+b.dataset.del, 1); draw(); setDirty(save); });
      $("#addc").onclick = () => { rows.push(["", "", "", "Y", ""]); draw(); setDirty(save); };
      $("#fa").oninput = e => { s.freeAbove = e.target.value; setDirty(save); };
    };
    async function save() {
      if (!rows.some(r => /^other/i.test(r[0]))) rows.unshift(["Other cities", S.settings.delivery || 250, "", "Y", ""]);
      const b = $("#sbSave"); busy(b, true);
      const other = rows.find(r => /^other/i.test(r[0]));
      const [a, c] = await Promise.all([post("admin_rates", { rows }), post("admin_settings", { s: { freeAbove: s.freeAbove, delivery: other ? other[1] : undefined } })]);
      busy(b, false, "Save"); if (!a.ok || !c.ok) return toast((a.error || c.error), true);
      clean(); toast("Delivery saved"); await load(true); delivery();
    }
    draw();
  }

  /* =================== settings =================== */
  function settings() {
    const st = S.settings, s = { whatsapp: st.whatsapp, email: st.email, alerts: st.alerts, cod: st.cod, bank: st.bank, bankDetails: st.bankDetails };
    shell("settings", `<div class="ph"><h1>Settings</h1></div>
      <div class="two"><div>
        <div class="card"><h3>Store</h3><div class="g2"><label class="f">WhatsApp number <small>(with 92, no + or spaces)</small><input data-k="whatsapp" value="${esc(s.whatsapp)}"></label><label class="f">Store email<input data-k="email" value="${esc(s.email)}"></label></div>
          <label class="check"><input type="checkbox" data-k="alerts" ${s.alerts ? "checked" : ""}><span>Email me for every new order</span></label></div>
        <div class="card"><h3>Payments at checkout</h3><label class="check"><input type="checkbox" data-k="cod" ${s.cod ? "checked" : ""}><span>Cash on Delivery</span></label>
          <label class="check"><input type="checkbox" data-k="bank" ${s.bank ? "checked" : ""}><span>Bank transfer<small>The customer sees your bank details after ordering.</small></span></label>
          <label class="f">Bank details<textarea data-k="bankDetails" placeholder="Bank name, account title, account number / IBAN">${esc(s.bankDetails)}</textarea></label></div>
      </div><div>
        <div class="card"><h3>Your login</h3><form id="acc"><label class="f">Username<input name="nu" value="${esc(user)}" autocomplete="username"></label><label class="f">New password <small>(empty = keep)</small><input name="np" type="password" autocomplete="new-password"></label>
          <label class="f">Current password<input name="cp" type="password" autocomplete="current-password" required></label><button class="btn" id="accgo" style="width:100%">Update login</button></form></div>
        <div class="card"><h3>Google Sheet</h3><p class="hint" style="margin:0">Everything is saved in the "Gift Haveli" Google Sheet. Products, orders, discounts and delivery each have their own tab, and every change is listed in the "Activity Log" tab.</p></div>
      </div></div>`);
    $$("[data-k]").forEach(el => el.addEventListener(el.type === "checkbox" ? "change" : "input", () => { s[el.dataset.k] = el.type === "checkbox" ? el.checked : el.value; setDirty(save); }));
    async function save() {
      if (s.cod === false && s.bank === false) return toast("Keep at least one way to pay", true);
      const b = $("#sbSave"); busy(b, true); const j = await post("admin_settings", { s }); busy(b, false, "Save");
      if (!j.ok) return toast(j.error, true); clean(); toast("Settings saved"); await load(true); settings();
    }
    $("#acc").onsubmit = async e => {
      e.preventDefault(); const f = e.target; if (f.np.value && f.np.value.length < 8) return toast("Use at least 8 characters", true);
      busy($("#accgo"), true); const j = await post("admin_account", { curPass: f.cp.value, newUser: f.nu.value.trim() !== user ? f.nu.value.trim() : "", newPass: f.np.value, remember: store.remembered() }); busy($("#accgo"), false, "Update login");
      if (!j.ok) return toast(j.error, true); if (j.token) { token = j.token; store.set(token, store.remembered()); } user = j.user; try { if (localStorage.getItem("gh_user")) localStorage.setItem("gh_user", user); } catch (x) {} toast(j.message || "Saved"); f.cp.value = ""; f.np.value = "";
    };
  }

  /* =================== API keys =================== */
  function apiPage(newKey) {
    shell("api", `<div class="ph"><h1>API keys</h1><span class="sp"></span><button class="btn" id="mk">Create API key</button></div>
      ${newKey ? `<div class="card" style="border-color:#c9a24b"><h3>Your new key — copy it now</h3><p class="hint">For safety it is shown only once. If you lose it, turn it off and make a new one.</p><div class="keybox"><span style="flex:1">${esc(newKey)}</span><button class="btn gold sm" id="cp">Copy</button></div>
        <p class="hint" style="margin:12px 0 4px">For a custom GPT (ChatGPT): Configure › Actions › Import from URL:</p><div class="keybox"><span style="flex:1">${esc(API)}?action=openapi&key=${esc(newKey)}</span><button class="btn gold sm" id="cp2">Copy</button></div></div>` : ""}
      <div class="tbl"><table><thead><tr><th>Name</th><th>Key</th><th class="hide-m">Created</th><th class="hide-m">Last used</th><th></th></tr></thead><tbody>
      ${S.keys.length ? S.keys.map(k => `<tr style="cursor:default"><td><b>${esc(k.name)}</b></td><td><span class="mono">${esc(k.hint)}</span></td><td class="hide-m">${esc(k.created)}</td><td class="hide-m">${esc(k.last || "never")}</td><td class="r"><button class="btn danger sm" data-rv="${esc(k.kid)}">Turn off</button></td></tr>`).join("")
        : `<tr><td colspan="5"><div class="empty"><b>No API keys</b>Make one to let Claude or ChatGPT manage your store.</div></td></tr>`}</tbody></table></div>
      <div class="card" style="margin-top:14px"><h3>What the key can do</h3><p class="hint">With a key, Claude or a custom GPT can list, add and edit products and gift boxes, change prices, archive items, and read and update orders (status, payment, courier). Every change is saved in the Activity log with the key's name. It cannot change your password, keys or settings.</p>
        <h3 style="margin-top:14px">Use with Claude</h3><p class="hint">Tell Claude: "Use the Gift Haveli API at <span class="mono">${esc(API)}</span> with key ghk_…". Example call: <span class="mono">?action=api&op=products.list&key=…</span></p>
        <h3 style="margin-top:14px">Use with ChatGPT</h3><p class="hint" style="margin:0">Create a custom GPT, open Actions, choose "Import from URL" and paste the link shown after you create a key. Keep that GPT private, because the link holds the key.</p></div>`);
    $("#mk").onclick = async () => {
      const n = prompt("Name for this key (so you know where it is used), e.g. Claude or ChatGPT:"); if (!n) return;
      const j = await post("admin_key_create", { name: n }); if (!j.ok) return toast(j.error, true); S.keys = j.keys; apiPage(j.key);
    };
    const cp = (id, text) => { const b = $(id); if (b) b.onclick = () => { navigator.clipboard.writeText(text).then(() => toast("Copied")); }; };
    if (newKey) { cp("#cp", newKey); cp("#cp2", `${API}?action=openapi&key=${newKey}`); }
    $$("[data-rv]").forEach(b => b.onclick = async () => { if (!confirm("Turn off this key? Anything using it stops working right away.")) return; const j = await post("admin_key_revoke", { kid: b.dataset.rv }); if (!j.ok) return toast(j.error, true); S.keys = j.keys; toast("Key turned off"); apiPage(); });
  }

  /* =================== activity & search =================== */
  function activity() {
    shell("activity", `<div class="ph"><h1>Activity</h1><span class="sp"></span><span class="hint">Last ${S.log.length} changes · full list in the "Activity Log" tab of the sheet</span></div>
      <div class="tbl">${S.log.length ? `<table><thead><tr><th>When</th><th>Who</th><th>What</th><th>Item</th><th class="hide-m">Details</th></tr></thead><tbody>${S.log.map(l => `<tr style="cursor:default"><td class="nowrap">${esc(l.time)}</td><td>${esc(l.by)}</td><td>${esc(l.action)}</td><td>${esc(l.item)}</td><td class="hide-m" style="max-width:340px;color:#6f6158">${esc(l.details)}</td></tr>`).join("")}</tbody></table>` : `<div class="empty"><b>Nothing yet</b>Changes you make show here.</div>`}</div>`);
  }
  function searchPage(q) {
    const s = q.toLowerCase(), os = S.orders.filter(o => [o.id, o.name, o.phone, o.recName, o.email, o.city].join(" ").toLowerCase().includes(s)), ps = S.items.filter(x => [x.id, x.name, x.cat, x.tags].join(" ").toLowerCase().includes(s)), rb = S.ready.filter(r => (r.id + " " + r.name).toLowerCase().includes(s));
    shell("", `<div class="ph"><h1>Results for "${esc(q)}"</h1></div>
      <div class="tbl"><div class="tools"><b>Orders (${os.length})</b></div>${orderTable(os.slice(0, 20))}</div>
      <div class="tbl" style="margin-top:14px"><div class="tools"><b>Products and boxes (${ps.length + rb.length})</b></div>${ps.length + rb.length ? `<table><tbody>${ps.slice(0, 40).map(x => `<tr data-go="${x.type === "box" ? "boxes" : "products"}/${x.id}"><td style="width:56px">${pic(x)}</td><td class="nm"><b>${esc(x.name)}</b><small>${esc(x.id)} · ${esc(x.cat)}</small></td><td>${badge(x.status)}</td></tr>`).join("")}${rb.map(r => `<tr data-go="giftboxes/${r.id}"><td>${pic(r)}</td><td class="nm"><b>${esc(r.name)}</b><small>${esc(r.id)} · Gift box</small></td><td>${badge(r.status)}</td></tr>`).join("")}</tbody></table>` : `<div class="empty">Nothing found.</div>`}</div>`);
    $("#gq").value = q; bindOrderRows(); $$("[data-go]").forEach(r => r.onclick = () => go(r.dataset.go));
  }

  /* =================== start =================== */
  if (token) load(); else login();
  setInterval(() => { if (S && !dirty && !loading && document.visibilityState === "visible" && /^#?(home|orders)?$/.test(location.hash.replace("#", ""))) post("admin_orders").then(j => { if (j.ok && j.orders.length !== S.orders.length) { S.orders = j.orders; toast("New order received"); route(); } }); }, 90000);
})();
