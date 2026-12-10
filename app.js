/* Gift Haveli — front-end (clean URLs, product pages, box builder).
   Catalogue, orders and tracking go through the Apps Script backend (D.api). */
(() => {
  const D = window.GH, $ = (s, r = document) => r.querySelector(s), app = $("#app");
  const rs = n => "Rs " + Number(n).toLocaleString("en-PK");
  const icon = (k, cls = "") => `<svg viewBox="0 0 64 64" class="${cls}">${D.icons[k] || D.icons.box}</svg>`;
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const slug = t => String(t).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const catIcon = c => D.catIcons[c] || "box";
  const askWa = t => `https://wa.me/${D.whatsapp}?text=${encodeURIComponent(t)}`;
  const freeLine = () => D.freeAbove ? `Rs ${D.delivery} per order. Free on orders above ${rs(D.freeAbove)}.` : `Rs ${D.delivery} per order.`;
  const rg = (lo, hi) => lo ? rs(lo) + (hi > lo ? " – " + Number(hi).toLocaleString("en-PK") : "") : "Price on WhatsApp";
  const price = p => p && p.price ? (p.compare > (p.priceTo || p.price) ? `<s class="was">${rs(p.compare)}</s> ` : "") + rg(p.price, p.priceTo) : "Price on WhatsApp";
  const REF_NOTE = `<p class="ref-note">Pictures are for reference only. The final product may look a little different. We confirm your order only after you are happy with the design.</p>`;
  const PTS = { S: 1, M: 2, L: 4, "0": 0 }, ptsOf = x => x ? (x.pts != null ? x.pts : (PTS[x.space] ?? 2)) : 0, capOf = b => b ? (b.cap || b.slots || 8) : 0;
  const SITE = "https://gifthaveli.com";
  // image ref: "p/..." = file on this site, anything else = Drive file ID shared by link
  const src = (ref, w = 900) => !ref ? "" : /^(p|assets)\//.test(ref) ? "/" + ref : /^https?:/.test(ref) ? ref : `https://lh3.googleusercontent.com/d/${ref}=w${w}`;
  const mainImg = x => x && x.gallery && x.gallery[0] ? src(x.gallery[0]) : "";
  const thumb = ref => /^p\/[^?]+\.(jpe?g|png)$/i.test(ref || "") ? "/p/t/" + ref.slice(2).replace(/\.(jpe?g|png)$/i, ".webp") : src(ref, 480);
  const tImg = (ref, alt, extra) => { const t = thumb(ref), o = src(ref); return `<img src="${t}" alt="${esc(alt)}" loading="lazy" decoding="async"${t !== o ? ` onerror="this.onerror=null;this.src='${o}'"` : ""}${extra || ""}>`; };
  const pic = (x, ic, alt) => mainImg(x) ? tImg(x.gallery[0], alt || x.name) : icon(ic || "box");
  const store = {
    get() { try { return JSON.parse(localStorage.getItem("gh_cart") || "[]"); } catch (e) { return mem; } },
    set(v) { mem = v; try { localStorage.setItem("gh_cart", JSON.stringify(v)); } catch (e) {} updCount(); }
  };
  let mem = [];
  const updCount = () => { const c = $("#cartCount"); if (c) c.textContent = store.get().length; };
  const toast = t => { const el = $("#toast"); el.textContent = t; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2200); };
  const photos = {};   // cart photos live in memory only (too big for browser storage)
  let ready = false, loadErr = "";

  /* ---------- lookups ---------- */
  const all = () => [...D.products, ...D.boxes, ...D.fillers, ...D.addons];
  // simple (non-customized) items: offered in Make Your Box, not on the Customize pages
  const SIMPLE = /^(eatables|flowers|apparels|extras|add-ons?)$/i;
  const byId = id => all().find(x => x.id === id);
  const pslug = p => p.slug || (slug(p.name) + (all().filter(x => slug(x.name) === slug(p.name)).length > 1 ? "-" + p.id.toLowerCase() : "")); // same rule as before, so old links keep working
  const pUrl = p => "/product/" + pslug(p);
  const rslug = r => r.slug || slug(r.name), rUrl = r => "/ready/" + rslug(r);
  const bUrl = b => "/box/" + pslug(b);
  const readyList = () => (D.ready || []).filter(r => (r.kind || "Gift Box") === "Gift Box" && (r.price || D.boxes.some(b => b.id === r.box)));
  const KINDS = [["gift-boxes", "Gift Boxes", "Gift Box"]];
  const kindOf = r => r.kind || "Gift Box";
  const daysFor = city => { const rates = D.rates || [], c = String(city || "").trim().toLowerCase(); const hit = rates.find(r => r.city.toLowerCase() === c) || rates.find(r => /^other/i.test(r.city)); return hit && hit.days ? hit.days : ""; };
  const deliveryLine = () => { const rs2 = (D.rates || []).filter(r => r.days); const g = {}; rs2.forEach(r => (g[r.days] = g[r.days] || []).push(r.city)); return rs2.length ? `<p class="muted deliv">🚚 Delivery: ${Object.entries(g).map(([d, c]) => `${esc(c.join(", "))} ${esc(d)} days`).join(" · ")}</p>` : `<p class="muted deliv">🚚 Delivery all over Pakistan</p>`; };
  const CUSTOM_NOTE = () => `<div class="custom-note"><p><b>Want something made just for you?</b> For a customized gift box, contact us on WhatsApp.</p><a class="btn ghost" target="_blank" rel="noopener" href="${askWa("Assalam o Alaikum Gift Haveli 🎁, I want a customized gift box.")}">Ask on WhatsApp</a></div>`;
  const rParts = r => r.items.map(byId).filter(Boolean);
  const rTotal = r => { if (r.price) return r.price; if (!byId(r.box)) return 0; const xs = [byId(r.box), ...rParts(r)]; return xs.every(x => x && x.price) ? xs.reduce((s, x) => s + x.price, 0) : 0; };
  const rTo = r => { if (r.price) return Math.max(r.price, r.priceTo || 0); if (!byId(r.box)) return 0; const xs = [byId(r.box), ...rParts(r)]; return xs.every(x => x && x.price) ? xs.reduce((s, x) => s + (x.priceTo || x.price), 0) : 0; };
  const rPrice = r => rTotal(r) ? (r.compare > rTo(r) ? `<s class="was">${rs(r.compare)}</s> ` : "") + rg(rTotal(r), rTo(r)) : "Price on WhatsApp";
  const inCustom = p => p.inCustom !== undefined ? p.inCustom : !SIMPLE.test(p.cat);
  const customLabel = c => ({ photo: "Add a photo", text: "Add a name", both: "Photo + name", none: "Ready to gift" })[c] || "Gift";
  const descFor = p => p.desc || p.short || ({
    photo: `Upload your photo and we print it on your ${p.name.toLowerCase()}. We confirm the design with you on WhatsApp before we make it.`,
    text: `Add a name or short message and we make your ${p.name.toLowerCase()} just for them. We confirm the design with you on WhatsApp before we make it.`,
    both: `Add a photo, a name or a short message and we make your ${p.name.toLowerCase()} just for them. We confirm the design with you on WhatsApp before we make it.`,
    none: `${p.name} from Gift Haveli, ready to gift.`
  })[p.custom] || "";


  /* ---------- category SEO text (titles, descriptions, intro lines) ---------- */
  const CAT_SEO = {
    "Jewellery": ["Name Jewellery in Pakistan — Name Lockets, Couple Rings & Bracelets", "Name jewellery made for them: name lockets, picture lockets, couple rings, bracelets and dog tags with a name. Delivery all over Pakistan.", "Lockets, rings and bracelets with a name engraved on them. Pick a design, add the name, and we deliver it anywhere in Pakistan."],
    "Wedding & Nikkah": ["Nikkah Gifts & Nikkah Items in Pakistan — Nikkah Frames, Pens & Booklets", "Customized Nikkah gifts and items: Nikkah frames, Nikkah pens, Nikkah booklets, Nikkah certificate boxes, thumb boards and more. Delivery all over Pakistan.", "Nikkah frames, pens, booklets, certificate boxes and thumb boards, made with the couple's names. A keepsake for the Nikkah day, delivered anywhere in Pakistan."],
    "Frames": ["Customized Photo Frames in Pakistan — LED, Neon & Crystal Frames", "Photo frames made with your photo and name: crystal, LED, neon, acrylic and baby frames. Delivery all over Pakistan.", "Photo frames printed with your photo and a name or message. Crystal, LED, neon and acrylic frames, delivered anywhere in Pakistan."],
    "Cushions": ["Customized Cushions in Pakistan — Photo Cushions with Name", "Photo cushions and pillows printed with your photo, a name or a message. Magic cushions, calendar cushions and more. Delivery all over Pakistan.", "Cushions printed with your photo, a name or a short message. A soft gift for birthdays and anniversaries, delivered anywhere in Pakistan."],
    "Wall Decor": ["Name Wall Decor in Pakistan — MDF, Wooden & Acrylic Name Cutouts", "Wall decor made with a name: wooden name cutouts, MDF frames, acrylic and golden cutouts and birthday boards. Delivery all over Pakistan.", "Name cutouts, MDF frames and birthday boards for the wall, made with their name or photo. Delivered anywhere in Pakistan."],
    "Personal Accessories": ["Customized Keychains, Mobile Covers & Water Bottles in Pakistan", "Keychains, mobile covers, photo puzzles, table calendars and water bottles with a photo or name. Delivery all over Pakistan.", "Everyday things made personal: keychains, mobile covers, water bottles, photo puzzles and table calendars with a photo or name."],
    "Mens Gifts": ["Gifts for Men in Pakistan — Engraved Pens, Wallets & Watches", "Gifts for him with his name: engraved pens, wallets, wallet sets and watches. Delivery all over Pakistan.", "Gifts for him with his name engraved: pens, wallets and watches. Delivered anywhere in Pakistan."],
    "Clocks": ["Customized Wall Clocks in Pakistan — Photo & Name Clocks", "Acrylic, wooden and wall clocks made with your photo or name. Delivery all over Pakistan.", "Wall clocks made with your photo or a name. Acrylic, wooden and classic designs, delivered anywhere in Pakistan."],
    "Lamps": ["Customized Lamps in Pakistan — 3D Illusion Name Lamps", "3D illusion lamps, table lamps and wooden alphabet lamps made with a name or photo. Delivery all over Pakistan.", "Lamps that light up a name: 3D illusion lamps, table lamps and wooden alphabet lamps, delivered anywhere in Pakistan."],
    "Apparel": ["Printed Shirts & Caps in Pakistan — Customized with Photo or Name", "Printed shirts, caps and masks with your photo, name or design. Delivery all over Pakistan.", "Shirts, caps and masks printed with your photo, a name or a design."],
    "Corporate & Awards": ["Corporate Gifts & Wooden Shields in Pakistan", "Corporate gifts and awards: wooden shields and office gifts with your company name. Delivery all over Pakistan.", "Wooden shields and office gifts with your company name. For bulk orders, message us on WhatsApp."],
    "Neon Signs": ["Customized Neon Name Signs in Pakistan", "Neon name signs and neon MDF signs made with a name or a short word. Delivery all over Pakistan.", "Neon signs made with a name or a short word, for a room, a shop or an event."],
    "Mugs": ["Printed Mugs in Pakistan — Mugs with Photo or Name", "Mugs printed with your photo, a name or a message. Delivery all over Pakistan.", "Mugs printed with your photo, a name or a message."],
    "Gift Boxes": ["Acrylic Gift Boxes in Pakistan", "Acrylic gift boxes, ready to gift. Delivery all over Pakistan.", "Acrylic gift boxes, ready to fill and gift."]
  };
  const catSeo = c => CAT_SEO[c.name] || [`Customized ${c.name} in Pakistan`, `Customized ${c.name.toLowerCase()} with a name or photo. Delivery all over Pakistan.`, `${c.name} made with a name or photo, delivered anywhere in Pakistan.`];

  /* ---------- page meta (title, description, canonical, JSON-LD) ---------- */
  function meta(title, desc, path, ld, img) {
    document.title = title;
    const set = (sel, attr, val, mk) => { let el = document.head.querySelector(sel); if (!el) { el = document.createElement(mk[0]); Object.entries(mk[1]).forEach(([k, v]) => el.setAttribute(k, v)); document.head.appendChild(el); } el.setAttribute(attr, val); };
    set('meta[name="description"]', "content", desc, ["meta", { name: "description" }]);
    set('link[rel="canonical"]', "href", SITE + path, ["link", { rel: "canonical" }]);
    set('meta[property="og:title"]', "content", title, ["meta", { property: "og:title" }]);
    set('meta[property="og:description"]', "content", desc, ["meta", { property: "og:description" }]);
    set('meta[property="og:url"]', "content", SITE + path, ["meta", { property: "og:url" }]);
    set('meta[property="og:image"]', "content", img ? (img.startsWith("http") ? img : SITE + img) : SITE + "/hero-hamper.jpg", ["meta", { property: "og:image" }]);
    let s = document.getElementById("ld-page");
    if (!s) { s = document.createElement("script"); s.type = "application/ld+json"; s.id = "ld-page"; document.head.appendChild(s); }
    s.textContent = ld ? JSON.stringify(ld) : "{}";
  }
  const crumbs = list => ({ "@type": "BreadcrumbList", itemListElement: list.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: SITE + u })) });
  const productLd = (p, url) => ({ "@context": "https://schema.org", "@graph": [{
    "@type": "Product", name: p.name, sku: p.id, category: p.cat, description: p.seoDesc || descFor(p), image: (p.gallery || []).map(g => { const u = src(g); return u.startsWith("http") ? u : SITE + u; }),
    brand: { "@type": "Brand", name: "Gift Haveli" },
    ...(p.price ? { offers: { "@type": "AggregateOffer", priceCurrency: "PKR", lowPrice: p.price, highPrice: p.priceTo || p.price, offerCount: 1, availability: p.stock === "out" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock", url: SITE + url } } : {})
  }, crumbs([["Home", "/"], ["Customize", "/customize"], ...(p.cat ? [[p.cat, "/category/" + slug(p.cat)]] : []), [p.name, url]])] });

  /* ---------- cards ---------- */
  const card = (p, tag) => `<a class="prod" href="${pUrl(p)}"><div class="ph">${pic(p, catIcon(p.cat))}</div><div class="in">
    <span class="tag">${p.stock === "out" ? "Out of stock" : esc(tag || p.cat || customLabel(p.custom))}</span><h3>${esc(p.name)}</h3><span class="price">${price(p)}</span>
    <span class="btn sm" style="margin-top:auto">View</span></div></a>`;
  const rCard = r => `<a class="prod" href="${rUrl(r)}"><div class="ph">${r.gallery && r.gallery[0] ? tImg(r.gallery[0], `${r.name} ${kindOf(r).toLowerCase()}`) : byId(r.box) ? boxSvg(byId(r.box), r.items) : icon("box")}</div><div class="in">
    <span class="tag">${esc(kindOf(r))}</span><h3>${esc(r.name)}</h3><p class="muted" style="font-size:.88rem;margin:0">${esc(r.short || (rParts(r).length ? [...new Set(rParts(r).map(x => x.name))].join(", ") : (r.desc || "")))}</p>
    <span class="price">${rPrice(r)}</span><span class="btn sm" style="margin-top:auto">View</span></div></a>`;
  const loading = () => `<p class="muted">${loadErr || "Loading…"}</p>`;

  /* ---------- box drawing (top view, items inside) ---------- */
  const boxColor = n => /red/i.test(n) ? "#8E1F35" : /white/i.test(n) ? "#EFE3CF" : /black/i.test(n) ? "#2B0F17" : /gold/i.test(n) ? "#B8913F" : /blue/i.test(n) ? "#2E4A7A" : "#6A1B2E";
  function boxSvg(box, items, text) {
    if (!box) return icon("box");
    const col = boxColor(box.name), heart = box.shape === "heart", n = items.length;
    const cols = n <= 4 ? 2 : 3, rows = Math.max(1, Math.ceil(n / cols)), W = 320, H = heart ? 230 : 210, x0 = 100, y0 = heart ? 95 : 75;
    const cw = W / cols, ch = Math.min(H / rows, cw);
    const tiles = items.map((id, i) => {
      const it = byId(id); if (!it) return "";
      const cx = x0 + cw * (i % cols) + cw / 2, cy = y0 + ch * Math.floor(i / cols) + ch / 2 + (H - ch * rows) / 2, r = Math.min(cw, ch) / 2 - 8;
      const im = mainImg(it);
      return `<g class="item-pop"><clipPath id="c${i}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#FAF3E7" stroke="#C9A24B" stroke-width="2"/>
        ${im ? `<image href="${im}" x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="url(#c${i})"/>` : `<g transform="translate(${cx - 18} ${cy - 18}) scale(.56)" fill="none" stroke="#6A1B2E" stroke-width="3">${D.icons[it.icon || catIcon(it.cat)] || D.icons.box}</g>`}</g>`;
    }).join("");
    const shape = heart
      ? `<path d="M260 345 C95 255 60 120 160 80 C215 60 250 95 260 125 C270 95 305 60 360 80 C460 120 425 255 260 345Z" fill="${col}" stroke="#C9A24B" stroke-width="3"/><path d="M260 325 C120 245 92 135 165 102 C212 84 246 112 260 145 C274 112 308 84 355 102 C428 135 400 245 260 325Z" fill="rgba(0,0,0,.18)"/>`
      : `<rect x="70" y="45" width="380" height="270" rx="16" fill="${col}" stroke="#C9A24B" stroke-width="3"/><rect x="86" y="61" width="348" height="238" rx="10" fill="rgba(0,0,0,.2)"/><path d="M86 61 L434 61" stroke="rgba(255,255,255,.15)"/>`;
    const paper = heart ? "" : Array.from({ length: 18 }, (_, i) => `<path d="M${96 + (i * 37) % 330} ${70 + (i * 53) % 220} q8 -6 16 0 t16 0" stroke="#E9C9C3" stroke-width="2" fill="none" opacity=".35"/>`).join("");
    return `<svg viewBox="0 0 520 380" role="img" aria-label="${esc(box.name)} with ${n} items">${shape}${paper}${tiles}
      ${text ? `<text x="260" y="370" text-anchor="middle" font-family="Fraunces" font-style="italic" font-size="22" fill="#C9A24B">${esc(text)}</text>` : ""}</svg>`;
  }

  /* ---------- pages ---------- */
  const pages = {
    "/": () => {
      meta("Gift Haveli — Customized Gifts & Gift Boxes in Lahore, Pakistan",
        "Customized gifts and gift boxes from Lahore: name jewellery, photo frames, lamps and Nikkah gifts. Delivery all over Pakistan, overseas orders welcome.", "/",
        { "@context": "https://schema.org", "@type": "WebSite", name: "Gift Haveli", alternateName: ["GiftHaveli", "Gift Haweli"], url: SITE + "/" });
      const featured = D.products.filter(p => /box/i.test(p.cat));
      return `
      <section class="hero"><div class="hero-bg"></div>
        <div class="wrap">
          <p class="eyebrow fade-up">Customized gifts · Delivery all over Pakistan</p>
          <h1 class="fade-up d1">Gifts that feel like home.</h1>
          <p class="fade-up d2">Gift boxes and gifts made with their name or photo — delivered to their door, anywhere in Pakistan.</p>
          <div class="actions fade-up d3"><a class="btn gold" href="/gift-boxes">See gift boxes</a><a class="btn ghost" href="/customize">Customized gifts</a></div>
        </div>
      </section>
      <section class="block"><div class="wrap">
        <p class="eyebrow">Ready to order</p><h2>Gift Boxes</h2>
        <p class="muted" style="max-width:60ch">Gift boxes, already put together. Just order and we deliver.</p>
        <div class="grid prods" style="margin-top:26px">${ready || D.products.length ? readyList().map(rCard).join("") : loading()}</div>
        <p style="margin-top:22px"><a class="btn" href="/gift-boxes">See all gift boxes</a></p>
        ${CUSTOM_NOTE()}
      </div></section>
      <section class="block" style="padding-top:0"><div class="wrap">
        <div class="two-cats">
          <a class="big-cat" href="/gift-boxes"><img src="/hero-hamper.jpg" alt="Premium gift box with gold ribbon" loading="lazy" decoding="async"><span><b>Gift Boxes</b><small>Ready to order, delivered</small></span></a>
          <a class="big-cat" href="/customize"><img src="/p/g/GH-062-5.jpg" alt="Customized 3D illusion lamp with a name" loading="lazy" style="object-position:center 15%"><span><b>Customized Gifts</b><small>Made with their name or photo</small></span></a>
        </div>
      </div></section>
      <section class="block" style="padding-top:0"><div class="wrap">
        <p class="eyebrow">Customized gifts in Lahore and all over Pakistan</p><h2>A gift with their name on it</h2>
        <p style="max-width:62ch">Birthday, anniversary, Nikkah, Eid or a new baby: pick a gift, add their name or photo, and we make it for them. We confirm the design with you on WhatsApp before we make it.</p>
        <p class="cat-links">${D.categories.length ? D.categories.map(x => `<a class="tab" href="/category/${x.id}">${esc(x.name === "Wedding & Nikkah" ? "Nikkah gifts" : x.name)}</a>`).join("") : ""}</p>
      </div></section>
      <section class="block band"><div class="wrap">
        <p class="eyebrow">From anywhere to home</p><h2>Far from family? We'll take it home for you.</h2>
        <p style="max-width:60ch">Living in the UK, USA, Gulf or anywhere else — order online and we deliver your gift to your loved ones in Pakistan, with your message inside.</p>
        <div class="grid three" style="margin-top:28px">
          <div class="card"><h3>Delivery all over Pakistan</h3><p>${freeLine()}</p></div>
          <div class="card"><h3>Confirm on WhatsApp</h3><p>We agree the final price and design with you on WhatsApp before we make your gift.</p></div>
          <div class="card"><h3>Track every step</h3><p>Use your order number to see when it's made, shipped and delivered.</p></div>
        </div></div></section>
`;
    },

    "/customize": (q, rest) => {
      const cat = rest[0] || "all", c = D.categories.find(x => x.id === cat);
      const list = D.products.filter(p => inCustom(p) && (cat === "all" || slug(p.cat) === cat));
      const name = c ? c.name : "Customized gifts";
      const cs = c ? catSeo(c) : null;
      meta(c ? `${cs[0]} | Gift Haveli` : "Customized Gifts in Lahore & Pakistan — Name Gifts, Frames, Lamps | Gift Haveli",
        c ? cs[1] : "Personalised gifts made with a name or photo: name jewellery, photo frames, lamps, cushions, wall decor and Nikkah items. From Lahore, delivered all over Pakistan.",
        c ? "/category/" + cat : "/customize", { "@context": "https://schema.org", "@graph": [{ "@type": "CollectionPage", name }, crumbs([["Home", "/"], ["Customize", "/customize"], ...(c ? [[c.name, "/category/" + cat]] : [])])] });
      return `<section class="page-head"><div class="wrap"><p class="eyebrow">Customize</p><h1>${esc(c ? (CAT_SEO[c.name] ? c.name : "Customized " + c.name) : name)}</h1><p class="muted" style="max-width:62ch">${esc(c ? cs[2] : "Personalised gifts made with their name or photo. You choose the gift, we confirm the design with you on WhatsApp, and we deliver it anywhere in Pakistan.")}</p>${ready ? "" : `<p class="note">${loadErr || "Loading gifts…"}</p>`}</div></section>
      <section style="padding-bottom:70px"><div class="wrap">
        <nav class="tabs" aria-label="Categories"><a class="tab ${cat === "all" ? "on" : ""}" href="/customize">All</a>${D.categories.map(x => `<a class="tab ${cat === x.id ? "on" : ""}" href="/category/${x.id}">${esc(x.name)}</a>`).join("")}</nav>
        <div class="grid prods">${list.map(p => card(p)).join("")}</div>
      </div></section>`;
    },

    "/product": (q, rest) => {
      const p = all().find(x => pslug(x) === rest[0]);
      if (!p) return ready ? notFound() : `<section class="page-head"><div class="wrap">${loading()}</div></section>`;
      const url = pUrl(p);
      meta(p.seoTitle || `${p.name}${p.custom !== "none" ? " — Customized" : ""} | Gift Haveli Pakistan`, (p.seoDesc || p.short || descFor(p)).slice(0, 160), url, productLd(p, url), mainImg(p));
      const g = (p.gallery || []).length ? p.gallery : [];
      const custom = p.custom !== "none";
      return `<section class="pdp"><div class="wrap">
        <nav class="crumbs"><a href="/">Home</a> / <a href="/customize">Customize</a>${p.cat && D.categories.some(c => c.name === p.cat) ? ` / <a href="/category/${slug(p.cat)}">${esc(p.cat)}</a>` : ""}</nav>
        <div class="pdp-grid">
          <div class="gal">
            <div class="gal-main">${g.length ? `<img id="galMain" src="${src(g[0], 1200)}" alt="${esc(p.name)}${custom ? " customized by Gift Haveli" : ""}">` : icon(catIcon(p.cat), "big")}</div>
            ${g.length > 1 ? `<div class="gal-thumbs">${g.map((x, i) => `<button class="${i ? "" : "on"}" data-g="${esc(src(x, 1200))}" aria-label="Photo ${i + 1}">${tImg(x, `${p.name} photo ${i + 1}`)}</button>`).join("")}</div>` : ""}
          </div>
          <div class="pdp-info">
            <span class="tag">${esc(p.cat || "")}</span><h1>${esc(p.name)}</h1>
            <p class="price big">${price(p)}</p>${REF_NOTE}
            ${p.size ? `<p class="muted">Size: ${esc(p.size)} inches</p>` : ""}
            ${p.short && p.desc ? `<p class="lead">${esc(p.short)}</p>` : ""}${descFor(p).split(/\n+/).map(t => `<p>${esc(t)}</p>`).join("")}
            ${custom ? `<div class="custom card">
              <h3>Your details for this gift</h3>
              ${p.custom === "text" || p.custom === "both" ? `<div class="field"><label for="tx">Name or short text</label><input id="tx" maxlength="30" placeholder="e.g. Ayesha"></div>` : ""}
              ${p.custom === "photo" || p.custom === "both" ? `<div class="field"><label for="ph">Photo (optional)</label><input type="file" id="ph" accept="image/*"><span class="warn" id="pw"></span></div>` : ""}
              <p class="muted" style="font-size:.85rem;margin:6px 0 0">We use these only to make your gift. You can also send them on WhatsApp. We confirm the design with you before we make it.</p></div>` : ""}
            <div class="actions" style="margin-top:16px">${p.stock === "out" ? `<button class="btn" disabled>Out of stock</button>` : `<button class="btn" id="addP">Add to basket</button>`}
              <a class="btn ghost" target="_blank" rel="noopener" id="waP" href="${askWa(`Assalam o Alaikum Gift Haveli 🎁, I want to order ${p.name} (${p.id}).`)}">Order on WhatsApp</a></div>
            ${deliveryLine()}
            <ul class="perks"><li>Delivery all over Pakistan</li><li>Overseas orders welcome</li><li>Final price confirmed on WhatsApp</li></ul>
          </div></div>
        ${related(p)}
      </div></section>`;
    },

    "/ready": (q, rest) => {
      if (!rest[0]) {
        const k = KINDS.find(x => x[0] === q.get("type")), list = readyList().filter(r => !k || kindOf(r) === k[2]);
        const t = "Gift Boxes";
        meta("Gift Boxes in Pakistan — Ready Gift Boxes Delivered | Gift Haveli",
          "Ready gift boxes for birthdays, weddings, Eid and more. Delivery all over Pakistan, overseas orders welcome.", "/gift-boxes",
          { "@context": "https://schema.org", "@graph": [{ "@type": "CollectionPage", name: t }, crumbs([["Home", "/"], ["Gift Boxes", "/gift-boxes"]])] });
        return `<section class="page-head"><div class="wrap"><p class="eyebrow">Ready to order</p><h1>${esc(t)}</h1><p class="muted">Gift boxes, already put together. Just order and we deliver.</p></div></section>
        <section style="padding-bottom:70px"><div class="wrap">
        <div class="grid prods">${list.length ? list.map(rCard).join("") : ready ? `<p class="muted">New ${esc(t.toLowerCase())} are coming soon. Ask us on WhatsApp.</p>` : loading()}</div>
        ${CUSTOM_NOTE()}</div></section>`;
      }
      const r = readyList().find(x => rslug(x) === rest[0]);
      if (!r) return ready ? notFound() : `<section class="page-head"><div class="wrap">${loading()}</div></section>`;
      const box = byId(r.box), parts = rParts(r), url = rUrl(r), t = rTotal(r), kd = kindOf(r);
      meta(r.seoTitle || `${r.name} ${kd} | Gift Haveli Pakistan`, (r.seoDesc || r.short || r.desc || `${r.name} gift box with ${parts.map(x => x.name).join(", ")}.`).slice(0, 160), url,
        { "@context": "https://schema.org", "@graph": [{ "@type": "Product", name: r.name + " " + kd, sku: r.id, description: r.desc || r.short, brand: { "@type": "Brand", name: "Gift Haveli" }, image: (r.gallery || []).map(g => SITE + src(g)),
          ...(t ? { offers: { "@type": "AggregateOffer", priceCurrency: "PKR", lowPrice: t, highPrice: rTo(r) || t, offerCount: 1, availability: "https://schema.org/InStock", url: SITE + url } } : {}) }, crumbs([["Home", "/"], ["Gift Boxes", "/gift-boxes"], [r.name, url]])] }, r.gallery && r.gallery[0] ? src(r.gallery[0]) : "");
      const g = r.gallery || [];
      return `<section class="pdp"><div class="wrap"><nav class="crumbs"><a href="/">Home</a> / <a href="/gift-boxes">Gift Boxes</a></nav>
        <div class="pdp-grid">
          <div class="gal"><div class="gal-main">${g.length ? `<img id="galMain" src="${src(g[0], 1200)}" alt="${esc(r.name)} ${kd.toLowerCase()}">` : box ? boxSvg(box, r.items) : icon("box")}</div>
            <div class="gal-thumbs">${g.map((x, i) => `<button class="${i ? "" : "on"}" data-g="${esc(src(x, 1200))}" aria-label="Photo ${i + 1}">${tImg(x, `${r.name} ${kd.toLowerCase()} photo ${i + 1}`)}</button>`).join("")}</div></div>
          <div class="pdp-info"><span class="tag">${esc(kd)}</span><h1>${esc(r.name)}</h1><p class="price big">${rPrice(r)}</p>${REF_NOTE}
            ${r.short ? `<p class="lead">${esc(r.short)}</p>` : ""}${String(r.desc || "").split(/\n+/).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join("")}
            ${parts.length ? `<h3 style="margin-top:18px">What's inside</h3>
            <div class="inside">${[...(box ? [box] : []), ...new Set(parts)].map(x => `<a href="${pUrl(x)}">${pic(x, x.icon || catIcon(x.cat))}<span>${esc(x.name)}</span></a>`).join("")}</div>` : ""}
            <div class="field" style="margin-top:14px"><label for="rbText">Message for the card (optional)</label><input id="rbText" maxlength="60" placeholder="e.g. Happy Birthday Ammi"></div>
            <div class="actions"><button class="btn" id="addR" data-r="${esc(r.id)}">Add to basket</button><a class="btn ghost" target="_blank" rel="noopener" href="${askWa(`Assalam o Alaikum Gift Haveli 🎁, I want to order ${r.name} (${r.id}).`)}">Order on WhatsApp</a></div>
            ${deliveryLine()}
            <ul class="perks"><li>Delivery all over Pakistan</li><li>Overseas orders welcome</li><li>Final price confirmed on WhatsApp</li></ul>
          </div></div></div></section>`;
    },

    "/build": (q, rest) => {
      if (!rest[0]) {
        meta("Make Your Own Gift Box — Customized Gift Boxes in Pakistan | Gift Haveli", "Pick a gift box, fill it with chocolates, flowers, perfumes and customized items, add a message, and we deliver all over Pakistan.", "/build",
          { "@context": "https://schema.org", "@graph": [crumbs([["Home", "/"], ["Build a box", "/build"]])] });
        return `<section class="page-head"><div class="wrap"><p class="eyebrow">Make your box · Step 1</p><h1>Choose your box</h1><p class="muted">Pick a box. Next, you fill it with the things they love. Every box has space: small items use 1, medium items 2 and large items 4.</p></div></section>
        <section style="padding-bottom:70px"><div class="wrap"><div class="grid prods">${D.boxes.length ? D.boxes.map(b => `<a class="prod" href="${bUrl(b)}"><div class="ph">${pic(b, "box")}</div><div class="in"><span class="tag">${esc(b.size ? b.size + " in · " : "")}Space ${capOf(b)}</span><h3>${esc(b.name)}</h3><span class="price">${price(b)}</span><span class="btn sm" style="margin-top:auto">Choose this box</span></div></a>`).join("") : loading()}</div></div></section>`;
      }
      const box = D.boxes.find(b => pslug(b) === rest[0]);
      if (!box) return ready ? notFound() : `<section class="page-head"><div class="wrap">${loading()}</div></section>`;
      meta(`${box.name} — Build Your Gift Box | Gift Haveli`, `Fill the ${box.name} with chocolates, flowers, perfumes and customized gifts. Delivery all over Pakistan.`, bUrl(box),
        { "@context": "https://schema.org", "@graph": [crumbs([["Home", "/"], ["Build a box", "/build"], [box.name, bUrl(box)]])] });
      return `<section class="page-head" style="padding-bottom:6px"><div class="wrap"><nav class="crumbs"><a href="/build">Build a box</a> / Step 2</nav><h1>Fill your ${esc(box.name)}</h1></div></section>
      <section style="padding-bottom:70px"><div class="wrap bb">
        <div class="stage" id="stage"></div>
        <div class="bb-cats" id="bbCats"><p class="eyebrow">Categories</p>${boxCats().map((c, i) => `<button class="bb-cat${i ? "" : " on"}" data-cat="${esc(c)}">${icon(catIcon(c) === "box" ? ({ Eatables: "star", Flowers: "flower", Apparels: "lamp", "Customized Items": "frame", "Extras": "balloon" })[c] || "box" : catIcon(c))}<span>${esc(c)}</span></button>`).join("")}</div>
        <div class="bb-items" id="bbItems"></div>
        <div class="bb-foot"><div class="field"><label for="boxText">Name or message for the box (optional)</label><input id="boxText" maxlength="40" placeholder="e.g. Happy Birthday Ammi"></div>
          <button class="btn" id="addBox">Add box to basket</button></div>
      </div></section>`;
    },

    "/finder": () => {
      meta("Gift Finder — Gift Ideas for Every Occasion | Gift Haveli", "Not sure what to gift? Pick the occasion, who it is for and your budget, and get customized gift ideas. Delivery all over Pakistan.", "/finder");
      return `<section class="page-head"><div class="wrap"><p class="eyebrow">Gift Finder</p><h1>Find the right gift</h1><p class="muted">Answer three quick questions.</p></div></section>
      <section style="padding-bottom:70px"><div class="wrap two grid">
        <form class="card" id="finder">
          <div class="field"><label>Occasion</label><div class="chips" data-g="occ">${["Birthday", "Anniversary", "Eid", "Nikkah / Wedding", "Thank you", "Just because"].map(x => `<button type="button" class="chip">${x}</button>`).join("")}</div></div>
          <div class="field"><label>Who is it for?</label><div class="chips" data-g="rel">${["Wife", "Husband", "Mother", "Father", "Sister", "Brother", "Friend", "Child", "Boss / Client"].map(x => `<button type="button" class="chip">${x}</button>`).join("")}</div></div>
          <div class="field"><label for="budget">Budget</label><select id="budget"><option value="2000">Up to Rs 2,000</option><option value="4000">Rs 2,000 – 4,000</option><option value="8000" selected>Rs 4,000 – 8,000</option><option value="99999">Above Rs 8,000</option></select></div>
          <button class="btn">Show gift ideas</button>
        </form>
        <div id="ideas"></div></div></section>`;
    },

    "/cart": () => {
      meta("Your Basket | Gift Haveli", "Your Gift Haveli basket.", "/cart");
      const c = store.get();
      const cities = (D.rates || []).filter(r => !/^other/i.test(r.city)).map(r => r.city);
      return `<section class="page-head"><div class="wrap"><p class="eyebrow">Your basket</p><h1>${c.length ? "Checkout" : "Your basket"}</h1></div></section>
      <section style="padding-bottom:70px"><div class="wrap grid two checkout">
        <div>${c.length ? c.map((i, n) => `<div class="line"><div><b>${esc(i.name)}</b><br><small class="muted">${esc(i.detail || "")}${i.hasPhoto && !photos[i.uid] ? ` <span class="warn">Photo lost after page reload — remove and add again.</span>` : ""}</small></div><div class="nowrap">${rg(i.price, i.priceTo)} <button class="btn sm ghost" data-del="${n}">Remove</button></div></div>`).join("") : `<p class="muted">Your basket is empty. <a href="/boxes">See gift boxes</a>, <a href="/build">make your own box</a> or <a href="/customize">customize a gift</a>.</p>`}
          ${c.length ? `<form id="order" class="card" style="margin-top:26px" novalidate>
            <h3>Your details</h3>
            <div class="f2"><div class="field"><label for="o-name">Your name</label><input id="o-name" name="name" required autocomplete="name"></div>
            <div class="field"><label for="o-phone">Your phone / WhatsApp</label><input id="o-phone" name="phone" required inputmode="tel" autocomplete="tel" placeholder="03xx… or +44…"></div></div>
            <div class="f2"><div class="field"><label for="o-email">Email <small class="muted">(optional)</small></label><input id="o-email" name="email" type="email" autocomplete="email"></div>
            <div class="field"><label for="o-country">You live in</label><input id="o-country" name="country" placeholder="Pakistan" list="countries"><datalist id="countries"><option>Pakistan</option><option>United Kingdom</option><option>United Arab Emirates</option><option>Saudi Arabia</option><option>United States</option><option>Canada</option><option>Qatar</option></datalist></div></div>
            <h3 style="margin-top:10px">Deliver to (in Pakistan)</h3>
            <label class="check"><input type="checkbox" id="same"> Deliver to me (same name and phone)</label>
            <div class="f2"><div class="field"><label for="o-rn">Receiver's name</label><input id="o-rn" name="recName" required></div>
            <div class="field"><label for="o-rp">Receiver's phone</label><input id="o-rp" name="recPhone" required inputmode="tel"></div></div>
            <div class="field"><label for="o-city">City</label><input id="o-city" name="city" required list="citylist" autocomplete="address-level2" placeholder="e.g. Lahore"><datalist id="citylist">${cities.map(x => `<option>${esc(x)}</option>`).join("")}</datalist></div>
            <div class="field"><label for="o-addr">Full address</label><textarea id="o-addr" name="address" rows="2" required autocomplete="street-address"></textarea></div>
            <div class="f2"><div class="field"><label for="o-date">Delivery date <small class="muted">(optional)</small></label><input id="o-date" type="date" name="date"></div>
            <div class="field"><label for="o-occ">Occasion</label><select id="o-occ" name="occasion"><option value="">Choose…</option><option>Birthday</option><option>Anniversary</option><option>Eid</option><option>Nikkah / Wedding</option><option>New baby</option><option>Thank you</option><option>Other</option></select></div></div>
            <div class="field"><label for="o-msg">Gift message card <small class="muted">(optional)</small></label><textarea id="o-msg" name="message" rows="2" maxlength="300"></textarea></div>
            <h3 style="margin-top:14px">Payment</h3>
            <div class="pay">${D.cod !== false ? `<label class="check"><input type="radio" name="payment" value="COD" checked> Cash on Delivery</label>` : ""}${D.bank ? `<label class="check"><input type="radio" name="payment" value="Bank" ${D.cod === false ? "checked" : ""}> Bank transfer <small class="muted">(we share the details after you order)</small></label>` : ""}</div>
            <div class="field"><label for="o-notes">Notes for us <small class="muted">(optional)</small></label><input id="o-notes" name="notes" maxlength="300"></div>
            <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
            <button class="btn" id="placeBtn" style="margin-top:16px;width:100%">Send order on WhatsApp</button><p class="warn" id="orderErr" role="alert"></p>
            <p class="muted" style="font-size:.85rem;margin:6px 0 0">We save your order and open WhatsApp with your full order written out. Press send, and we reply with the final price.</p></form>` : ""}
        </div>
        ${c.length ? `<aside class="sum" id="sum"></aside>` : ""}
      </div></section>`;
    },

    "/thanks": q => { meta("Thank you | Gift Haveli", "Order received.", "/thanks");
      const id = q.get("id") || "", bank = sessionGet("gh_bank"), wa = sessionGet("gh_wa") || askWa(`Assalam o Alaikum Gift Haveli 🎁, I placed order ${id} on the website.`);
      return `<section class="block"><div class="wrap" style="text-align:center;max-width:640px">
      <p class="eyebrow">Order received</p><h1>Thank you!</h1><p>Your order number is</p><h2 class="order-no">${esc(id)}</h2>
      <p>We saved your order. WhatsApp is opening with your full order. <b>Please press send</b> — we reply with the final price and confirm your design.</p>
      <div class="actions" style="justify-content:center;margin:14px 0"><a class="btn" href="${esc(wa)}" rel="noopener">Send my order on WhatsApp</a></div>
      ${bank ? `<div class="card" style="text-align:left;margin:18px 0"><h3>Bank transfer details</h3><p style="white-space:pre-line">${esc(bank)}</p><p class="muted" style="font-size:.88rem">Please send a screenshot of the payment on WhatsApp with your order number.</p></div>` : ""}
      <p class="muted">Keep your order number to <a href="/track?id=${encodeURIComponent(id)}">track your gift</a>.</p>
      <div class="actions" style="justify-content:center"><a class="btn ghost" href="/">Back to the shop</a></div></div></section>`; },

    "/track": q => { meta("Track Your Order | Gift Haveli", "Track your Gift Haveli order with your order number.", "/track");
      return `<section class="page-head"><div class="wrap"><p class="eyebrow">Track order</p><h1>Where is my gift?</h1></div></section>
      <section style="padding-bottom:80px"><div class="wrap" style="max-width:560px"><form class="card" id="track">
      <div class="field"><label for="tid">Order number</label><input id="tid" placeholder="e.g. GH-7K3P9" required autocapitalize="characters" value="${esc(q.get("id") || "")}"></div>
      <button class="btn">Check status</button><div id="tres" style="margin-top:18px" aria-live="polite"></div></form></div></section>`; },

    "/corporate": () => { meta("Corporate Gifts in Pakistan — Eid Hampers, Branded Mugs & Awards | Gift Haveli", "Corporate and bulk gifts: Eid hampers for staff, client gifts with your logo, shields and awards. Delivered to many addresses across Pakistan.", "/corporate");
      return `<section class="page-head"><div class="wrap"><p class="eyebrow">Corporate gifting</p><h1>Gifts your team and clients remember</h1></div></section>
      <section style="padding-bottom:80px"><div class="wrap split"><img src="/hero-hamper.jpg" alt="Premium cream gift hamper with gold ribbon" style="aspect-ratio:4/3">
      <div><ul class="steps"><li>Eid and festive hampers for staff</li><li>Client gifts with your logo on mugs, pens and boxes</li><li>Wooden shields and awards</li><li>Delivery to many addresses across Pakistan</li></ul>
      <a class="btn" href="${askWa("Assalam o Alaikum Gift Haveli 🎁, I want to discuss bulk gifts.")}" target="_blank" rel="noopener">Talk to us on WhatsApp</a></div></div></section>`; },

    "/faq": () => {
      const qa = [["Where do you deliver?", "All over Pakistan."], ["How much is delivery?", freeLine()], ["I live abroad. Can I order?", "Yes. Order here and we deliver to your family in Pakistan."],
        ["Are the flowers real?", "We use high-quality artificial flowers, so they stay beautiful."], ["How do I add a name or photo?", "Open a product and type the name or add the photo there, or send it to us on WhatsApp. We confirm the design with you before we make it."],
        ["Is the price final?", "Prices on the website give you an idea. We tell you the final price on WhatsApp before we confirm your order."],
        ["Will my gift look exactly like the picture?", "Pictures are for reference only. The final product may look a little different. We confirm your order only after you are happy with the design."]];
      meta("Questions — Delivery, Overseas Orders & Customization | Gift Haveli", "Answers about delivery across Pakistan, ordering from abroad, prices, artificial flowers and adding a name or photo to a gift.", "/faq",
        { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
      return `<section class="page-head"><div class="wrap"><p class="eyebrow">Questions</p><h1>Good to know</h1></div></section>
      <section style="padding-bottom:80px"><div class="wrap" style="max-width:760px">${qa.map(([q, a]) => `<details class="card" style="margin-bottom:12px"><summary><b>${q}</b></summary><p style="margin-top:10px">${a}</p></details>`).join("")}</div></section>`;
    }
  };

  /* ---------- info & policy pages ---------- */
  const infoPage = (key, eyebrow, title, desc, body) => { pages[key] = () => { meta(title + " | Gift Haveli", desc, key, { "@context": "https://schema.org", "@graph": [{ "@type": "WebPage", name: title }, crumbs([["Home", "/"], [title, key]])] });
    return `<section class="page-head"><div class="wrap"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1></div></section><section style="padding-bottom:80px"><div class="wrap prose">${body()}</div></section>`; }; };
  const wa = () => `<a href="${askWa("Assalam o Alaikum Gift Haveli 🎁, I want to order a gift.")}" target="_blank" rel="noopener">WhatsApp 0313-0111349</a>`;
  const mail = `<a href="mailto:thegifthaveli@gmail.com">thegifthaveli@gmail.com</a>`;
  const updated = `<p class="muted" style="font-size:.85rem">Last updated: 22 November 2026</p>`;
  infoPage("/about", "Our story", "About Gift Haveli", "Gift Haveli, a Navifex Pro brand, makes gift boxes and customized gifts in Lahore and delivers them all over Pakistan.", () => `
    <p>Gift Haveli is a Lahore-based gift shop and a brand of <a href="https://navifexpro.com" target="_blank" rel="noopener">Navifex Pro</a>. We make gift boxes and customized gifts — printed mugs, photo frames, lamps, jewellery and Nikkah keepsakes — and deliver them all over Pakistan.</p>
    <p>Every gift is made for one person. You choose the gift, add a name, a photo or a message, and we put it together by hand.</p>
    <p>Many of our customers live abroad. You can order here from anywhere and we deliver your gift to your family in Pakistan, with your message inside.</p>
    <p>You may also see our name written as GiftHaveli, Gift Haweli or گفٹ حویلی. It is the same shop.</p>
    <h2>Talk to us</h2><p>${wa()} · ${mail}</p>`);
  infoPage("/contact", "Contact", "Contact Us", "Contact Gift Haveli on WhatsApp 0313-0111349 or email thegifthaveli@gmail.com for orders, bulk and corporate gifts.", () => `
    <div class="grid two" style="gap:20px"><div class="card"><h3>WhatsApp</h3><p>The fastest way to reach us for orders, prices and order updates.</p><p>${wa()}</p></div>
    <div class="card"><h3>Email</h3><p>For corporate and bulk orders, or anything else.</p><p>${mail}</p></div></div>
    <p style="margin-top:20px">Based in Lahore · Delivery all over Pakistan.</p><p class="muted">Gift Haveli is a Navifex Pro brand, so our WhatsApp shows the name Navifex Pro. You are in the right place.</p>`);
  infoPage("/shipping-policy", "Policies", "Shipping & Delivery Policy", "Gift Haveli delivers all over Pakistan. Delivery charges, delivery dates and order tracking explained.", () => `${updated}
    <h2>Where we deliver</h2><p>We deliver all over Pakistan. We do not deliver outside Pakistan, but you can order from anywhere in the world for someone in Pakistan.</p>
    <h2>Delivery charges</h2><p>Delivery is ${freeLine()} The delivery charge is shown in your basket before you place the order.</p>
    <h2>Delivery date</h2><p>Every gift is made to order. You choose a delivery date when you order. We confirm the date with you on WhatsApp after we check your order. If we cannot make it on that date, we will tell you before we start.</p>
    <h2>Tracking</h2><p>You get an Order ID when you place your order. Use it on the <a href="/track">Track Order</a> page to see when your gift is confirmed, being made, shipped and delivered.</p>
    <h2>Wrong address</h2><p>Please check the receiver's name, phone number and address. If the address is wrong or the receiver cannot be reached, delivery may be late and extra delivery charges may apply.</p>
    <h2>Questions</h2><p>${wa()} · ${mail}</p>`);
  infoPage("/refund-policy", "Policies", "Returns & Refund Policy", "Gift Haveli returns and refund policy for customized and ready-made gifts.", () => `${updated}
    <h2>Customized gifts</h2><p>Customized gifts are made only for you, with your name, photo or message. Because of this, we cannot take them back or refund them if you change your mind.</p>
    <h2>Damaged or wrong item</h2><p>If your gift arrives damaged, or it is not what you ordered, message us on ${wa()} as soon as you receive it, with photos of the gift and the packaging. We will check it and remake the item or give you a refund for that item.</p>
    <h2>Mistakes in your details</h2><p>We print exactly the name, text and photo you send. Please check spelling and photo quality before you order. We cannot remake a gift for free if the mistake was in the details sent to us.</p>
    <h2>Cancelling an order</h2><p>You can cancel before we start making your gift. Once we have started, we cannot cancel a customized order.</p>
    <h2>How refunds are paid</h2><p>If a refund is approved, we send it back the same way you paid, or by bank transfer. We will confirm the details with you on WhatsApp.</p>`);
  infoPage("/privacy-policy", "Policies", "Privacy Policy", "How Gift Haveli collects, uses and protects your personal information and photos.", () => `${updated}
    <h2>What we collect</h2><p>When you order, we collect your name, WhatsApp number and country, the receiver's name, phone number and address, the delivery date, your gift message, and any photo or text you add to a customized gift.</p>
    <h2>How we use it</h2><p>We use this information only to make, deliver and support your order, and to talk to you about it on WhatsApp. We do not sell your information.</p>
    <h2>Your photos</h2><p>Photos you upload are saved privately with your order so we can make your gift. We do not post your photos or your gift on our social media without your permission.</p>
    <h2>Who we share it with</h2><p>We share the receiver's name, phone number and address only with the delivery company, so they can deliver the gift.</p>
    <h2>Keeping it safe</h2><p>Order details are kept in our private order records. Only the Gift Haveli team can see them.</p>
    <h2>Your basket</h2><p>Your basket is saved in your own browser so it is still there when you come back. We do not use advertising cookies on this website.</p>
    <h2>Your choices</h2><p>You can ask us to show, correct or delete your information at any time: ${wa()} · ${mail}</p>`);
  infoPage("/terms", "Policies", "Terms & Conditions", "Terms for ordering customized gifts from Gift Haveli.", () => `${updated}
    <h2>Orders</h2><p>When you place an order, we confirm it with you on WhatsApp. Your order is final once we confirm it with you.</p>
    <h2>Prices</h2><p>Prices are in Pakistani Rupees (PKR). Most prices are shown as a range (lowest to highest), because every gift is made to order. We tell you the final price on WhatsApp before we confirm your order. Pictures are for reference only, and the final product may look a little different.</p>
    <h2>Your content</h2><p>You must have the right to use any photo, name or text you send us. We do not print content that is hateful, offensive or that copies someone else's brand or artwork.</p>
    <h2>Product photos</h2><p>Photos on this website show examples. Every gift is handmade, so colours, flowers and packaging may look a little different.</p>
    <h2>Flowers</h2><p>We use high-quality artificial flowers so your gift stays beautiful.</p>
    <h2>Delivery, returns and privacy</h2><p>See our <a href="/shipping-policy">Shipping & Delivery Policy</a>, <a href="/refund-policy">Returns & Refund Policy</a> and <a href="/privacy-policy">Privacy Policy</a>.</p>
    <h2>Contact</h2><p>${wa()} · ${mail}</p>`);
  pages["/category"] = pages["/customize"]; pages["/gift-boxes"] = q => pages["/ready"](q, []); pages["/boxes"] = q => pages["/ready"](q, []); pages["/box"] = (q, rest) => rest[0] ? pages["/build"](q, rest) : notFound();
  const notFound = () => { meta("Page not found | Gift Haveli", "This page could not be found.", location.pathname); return `<section class="block"><div class="wrap" style="text-align:center"><h1>We couldn't find that page</h1><p class="muted">It may have moved.</p><a class="btn" href="/">Go to home</a></div></section>`; };
  const related = p => { const r = D.products.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 4);
    return r.length ? `<div style="margin-top:56px"><h2>More ${esc(p.cat || "gifts")}</h2><div class="grid prods" style="margin-top:18px">${r.map(x => card(x)).join("")}</div></div>` : ""; };
  const BOX_ORDER = ["Eatables", "Flowers", "Apparels", "Customized Items", "Extras"];
  const boxCats = () => [...new Set([...D.fillers.map(f => f.cat || "Other"), ...(D.addons.length ? ["Extras"] : [])])].sort((a, b) => (BOX_ORDER.indexOf(a) + 1 || 50) - (BOX_ORDER.indexOf(b) + 1 || 50));

  /* ---------- router (clean URLs) ---------- */
  function route(push) {
    let path = location.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/\/+$/, "") || "/";
    const moved = { "/finder": "/customize", "/corporate": "/customize", "/boxes": "/gift-boxes", "/build": "/gift-boxes", "/gifts-and-hampers": "/gift-boxes" };
    if (moved[path] || /^\/box\//.test(path)) { const to = moved[path] || "/gift-boxes"; history.replaceState(null, "", to); path = to; }
    const q = new URLSearchParams(location.search), parts = path.split("/").filter(Boolean);
    const key = parts.length ? "/" + parts[0] : "/", rest = parts.slice(1);
    app.innerHTML = (pages[key] || notFound)(q, rest);
    document.querySelectorAll(".links a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === key || (key === "/category" && a.getAttribute("href") === "/customize") || (key === "/box" && a.getAttribute("href") === "/build") || ((key === "/ready" || key === "/boxes" || key === "/gifts-and-hampers") && a.getAttribute("href") === "/gifts-and-hampers")));
    $("#links").classList.remove("open");
    if (push !== false) window.scrollTo(0, 0);
    if (!window.__PRERENDER_ONLY__) { if (key === "/box" && rest[0]) initBuilder(q.get("from")); if (key === "/product") initProduct(rest[0]); bind(); }
  }
  // in-site links change the page without reloading
  document.addEventListener("click", e => {
    const a = e.target.closest("a"); if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const href = a.getAttribute("href"); if (!href || !href.startsWith("/") || href.startsWith("//") || /\.(pdf|jpg|png|xml|txt)$/.test(href)) return;
    e.preventDefault(); history.pushState(null, "", href); route();
  });
  window.addEventListener("popstate", () => route(false));
  const go = u => { history.pushState(null, "", u); route(); };

  /* ---------- product page: gallery + live preview ---------- */
  function initProduct(s) {
    const p = all().find(x => pslug(x) === s); if (!p) return;
    document.querySelectorAll(".gal-thumbs button").forEach(b => b.onclick = () => { $("#galMain").src = b.dataset.g; document.querySelectorAll(".gal-thumbs button").forEach(x => x.classList.toggle("on", x === b)); });
    let img = null, photo = null;
    const getT = () => (($("#tx") || {}).value || "").trim();
    const draw = () => {};
    const tx = $("#tx"); if (tx) tx.oninput = () => waLink();
    const ph = $("#ph");
    if (ph) ph.onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { const i = new Image(); i.onload = () => { img = i; photo = shrink(i); $("#pw").textContent = (i.width < 800 || i.height < 800) ? "This photo is small and may print blurry. A bigger photo will look better." : ""; draw(); }; i.src = r.result; };
      r.readAsDataURL(f);
    };
    const waLink = () => { const w = $("#waP"); if (w) w.href = askWa(`Assalam o Alaikum Gift Haveli 🎁, I want to order ${p.name} (${p.id}).${getT() ? `\nText: ${getT()}` : ""}${photo ? "\nI will send my photo here." : ""}`); };
    const ap = $("#addP"); if (ap) ap.onclick = () => {
      const t = getT();
      const type = D.products.includes(p) ? "product" : "item";
      addCart({ type, id: p.id, name: p.name, price: p.price, priceTo: p.priceTo || p.price, text: t, detail: [t && `Text: ${t}`, photo && "Photo added"].filter(Boolean).join(" · ") }, photo);
    };
  }

  /* product mock-ups for the preview (drawn, so every product gets one) */
  function drawMock(cv, p, img, t) {
    const x = cv.getContext("2d"), W = 800, kind = mockKind(p);
    x.clearRect(0, 0, W, W); const g = x.createRadialGradient(400, 360, 50, 400, 400, 560); g.addColorStop(0, "#fbf4e8"); g.addColorStop(1, "#ecdcc4"); x.fillStyle = g; x.fillRect(0, 0, W, W);
    const fit = (X, Y, w, h, r) => { x.save(); x.beginPath(); x.roundRect(X, Y, w, h, r || 0); x.clip();
      if (img) { const s = Math.max(w / img.width, h / img.height); x.drawImage(img, X + w / 2 - img.width * s / 2, Y + h / 2 - img.height * s / 2, img.width * s, img.height * s); }
      else { x.fillStyle = "#f3e6d3"; x.fillRect(X, Y, w, h); x.fillStyle = "#b69a6b"; x.font = "500 26px 'DM Sans'"; x.textAlign = "center"; x.fillText(p.custom === "text" ? "" : "Your photo", X + w / 2, Y + h / 2 + 8); }
      x.restore(); };
    const text = (s, X, Y, size, col, font) => { if (!s) return; x.fillStyle = col || "#6A1B2E"; x.textAlign = "center"; x.font = font || `italic 600 ${size}px Fraunces, serif`; x.fillText(s, X, Y); };
    const T = t || (p.custom === "photo" ? "" : "Your name");
    const shadow = () => { x.shadowColor = "rgba(43,15,23,.25)"; x.shadowBlur = 30; x.shadowOffsetY = 14; }, noShadow = () => { x.shadowColor = "transparent"; x.shadowBlur = 0; x.shadowOffsetY = 0; };
    if (kind === "mug") {
      shadow(); x.fillStyle = "#fff"; x.beginPath(); x.roundRect(190, 190, 380, 440, 26); x.fill(); noShadow();
      x.lineWidth = 40; x.strokeStyle = "#fff"; x.beginPath(); x.arc(580, 400, 100, -1.1, 1.1); x.stroke(); x.lineWidth = 3; x.strokeStyle = "#e4d5bd"; x.beginPath(); x.roundRect(190, 190, 380, 440, 26); x.stroke();
      if (p.custom !== "text") fit(225, 235, 310, 260, 14); text(T, 380, img || p.custom !== "text" ? 570 : 430, 46);
    } else if (kind === "cushion") {
      shadow(); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(150, 170); x.quadraticCurveTo(400, 130, 650, 170); x.quadraticCurveTo(690, 400, 650, 630); x.quadraticCurveTo(400, 670, 150, 630); x.quadraticCurveTo(110, 400, 150, 170); x.fill(); noShadow();
      if (p.custom !== "text") fit(215, 215, 370, 300, 30); text(T, 400, img || p.custom !== "text" ? 585 : 420, 50);
    } else if (kind === "clock") {
      shadow(); x.fillStyle = "#2b2b2b"; x.beginPath(); x.arc(400, 400, 290, 0, 7); x.fill(); noShadow();
      x.save(); x.beginPath(); x.arc(400, 400, 265, 0, 7); x.clip(); fit(135, 135, 530, 530); x.restore();
      x.strokeStyle = "#fff"; x.lineWidth = 10; x.lineCap = "round"; x.beginPath(); x.moveTo(400, 400); x.lineTo(400, 250); x.moveTo(400, 400); x.lineTo(500, 450); x.stroke();
      text(T, 400, 600, 40, "#fff");
    } else if (kind === "lamp") {
      x.fillStyle = "#7a4f2c"; x.beginPath(); x.roundRect(220, 610, 360, 70, 12); x.fill();
      x.save(); x.shadowColor = "rgba(255,214,140,.9)"; x.shadowBlur = 60; x.fillStyle = "rgba(255,255,255,.55)"; x.beginPath(); x.roundRect(250, 150, 300, 470, 16); x.fill(); x.restore();
      x.globalAlpha = .9; fit(270, 175, 260, 300, 10); x.globalAlpha = 1; text(T, 400, 550, 40);
    } else if (kind === "shirt") {
      shadow(); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(300, 140); x.lineTo(180, 200); x.lineTo(130, 330); x.lineTo(220, 360); x.lineTo(240, 300); x.lineTo(240, 690); x.lineTo(560, 690); x.lineTo(560, 300); x.lineTo(580, 360); x.lineTo(670, 330); x.lineTo(620, 200); x.lineTo(500, 140); x.quadraticCurveTo(400, 210, 300, 140); x.fill(); noShadow();
      if (p.custom !== "text") fit(300, 260, 200, 220, 8); text(T, 400, p.custom !== "text" ? 540 : 420, 40);
    } else if (kind === "engrave") {
      shadow(); const gg = x.createLinearGradient(200, 300, 600, 500); gg.addColorStop(0, "#e9cf8a"); gg.addColorStop(.5, "#c9a24b"); gg.addColorStop(1, "#a9822f");
      x.fillStyle = gg; x.beginPath(); x.roundRect(170, 330, 460, 150, 75); x.fill(); noShadow();
      if (img) { x.save(); x.beginPath(); x.arc(250, 405, 58, 0, 7); x.clip(); fit(192, 347, 116, 116); x.restore(); }
      text(T, img ? 440 : 400, 425, 52, "#5a3d10");
    } else if (kind === "neon") {
      x.fillStyle = "#1d1014"; x.fillRect(0, 0, W, W); x.save(); x.shadowColor = "#ff6ec7"; x.shadowBlur = 40; text(T, 400, 430, 110, "#ffd6f0"); x.restore();
    } else if (kind === "bouquet") {
      x.fillStyle = "#6A1B2E"; x.beginPath(); x.moveTo(250, 180); x.lineTo(550, 180); x.lineTo(430, 650); x.lineTo(370, 650); x.closePath(); x.fill();
      for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? "#a3172f" : "#7a3b16"; x.beginPath(); x.arc(290 + (i % 5) * 55, 190 + Math.floor(i / 5) * 55, 38, 0, 7); x.fill(); }
      x.fillStyle = "#FAF3E7"; x.beginPath(); x.roundRect(280, 420, 240, 90, 10); x.fill(); text(T, 400, 478, 34);
    } else if (kind === "box") {
      shadow(); x.fillStyle = "#6A1B2E"; x.beginPath(); x.roundRect(150, 180, 500, 450, 18); x.fill(); noShadow();
      x.fillStyle = "#C9A24B"; x.fillRect(385, 180, 30, 450); if (p.custom !== "text") fit(210, 240, 380, 260, 12); text(T, 400, 580, 44, "#FAF3E7");
    } else { // frame and other flat prints
      shadow(); x.fillStyle = "#2b1a14"; x.fillRect(180, 120, 440, 560); noShadow(); x.fillStyle = "#fff"; x.fillRect(205, 145, 390, 510);
      if (p.custom !== "text") fit(230, 170, 340, 380); text(T, 400, p.custom !== "text" ? 615 : 420, 40);
    }
    // watermark (preview only)
    x.save(); x.translate(400, 400); x.rotate(-0.5); x.globalAlpha = 0.14; x.fillStyle = "#6A1B2E"; x.textAlign = "center"; x.font = "600 34px 'DM Sans', sans-serif";
    for (let y = -560; y < 560; y += 110) x.fillText("GIFT HAVELI  ·  PREVIEW  ·  GIFT HAVELI  ·  PREVIEW", 0, y);
    x.restore();
  }
  const mockKind = p => {
    const n = (p.name + " " + p.cat).toLowerCase();
    if (/mug/.test(n)) return "mug"; if (/cushion/.test(n)) return "cushion"; if (/clock/.test(n)) return "clock"; if (/neon/.test(n)) return "neon";
    if (/lamp/.test(n)) return "lamp"; if (/shirt|cap|hood|apparel/.test(n)) return "shirt"; if (/bouquet/.test(n)) return "bouquet";
    if (/jewel|locket|ring|bracelet|pendant|pen|wallet|watch|keychain|brooch|case|men/.test(n)) return "engrave";
    if (/box|hamper|jar/.test(n)) return "box"; return "frame";
  };

  /* ---------- box builder (box | categories | items) ---------- */
  let B = { box: null, items: [], addons: [], cat: null };
  const bbAll = () => [...B.items, ...B.addons];
  const bbUsed = () => bbAll().reduce((t, id) => t + ptsOf(byId(id)), 0);
  const bbCount = id => bbAll().filter(x => x === id).length;
  // why an item cannot go in (or "" when it fits)
  const bbWhy = (f, box) => {
    if (f.stock === "out") return "Out of stock";
    if (f.only && f.only.length && !f.only.includes(box.id)) return "Doesn't fit this box";
    if (f.max && bbCount(f.id) >= f.max) return `Max ${f.max} per box`;
    if (bbUsed() + ptsOf(f) > capOf(box)) return "Not enough space";
    return "";
  };
  function initBuilder(from) {
    const box = D.boxes.find(b => pslug(b) === location.pathname.split("/").filter(Boolean)[1]); if (!box) return;
    const r = from && readyList().find(x => x.id === from);
    B = { box: box.id, items: [], addons: [], cat: boxCats()[0] };
    if (r) r.items.forEach(id => { const f = byId(id); if (!f || bbWhy(f, box)) return; (D.addons.some(a => a.id === id) ? B.addons : B.items).push(id); });
    renderItems(); renderStage();
  }
  const sizeWord = f => ({ 0: "takes no space", 1: "small", 2: "medium", 4: "large" })[ptsOf(f)] || ptsOf(f) + " space";
  function renderItems() {
    const box = byId(B.box), list = B.cat === "Extras" ? D.addons : D.fillers.filter(f => (f.cat || "Other") === B.cat);
    $("#bbItems").innerHTML = `<p class="eyebrow">${esc(B.cat || "")}</p>` + (list.length ? list.map(f => { const n = bbCount(f.id), why = bbWhy(f, box);
      return `<div class="bb-item${n ? " on" : ""}${why && !n ? " off" : ""}">${pic(f, f.icon)}<span><b>${esc(f.name)}</b><small>${price(f)} · ${sizeWord(f)}${f.custom && f.custom !== "none" ? " · " + customLabel(f.custom) : ""}</small>${why ? `<em>${why}</em>` : ""}</span>
        <div class="bb-q">${n ? `<button data-minus="${f.id}" aria-label="Remove one ${esc(f.name)}">−</button><b>${n}</b>` : ""}<button data-it="${f.id}" ${why ? "disabled" : ""} aria-label="Add ${esc(f.name)}">+</button></div></div>`; }).join("") : `<p class="muted">Nothing here yet.</p>`);
    document.querySelectorAll("[data-it]").forEach(b => b.onclick = () => {
      const f = byId(b.dataset.it), why = bbWhy(f, byId(B.box)); if (why) return toast(why === "Not enough space" ? `This box is full. Remove something, or choose a bigger box.` : why);
      (B.cat === "Extras" ? B.addons : B.items).push(f.id); renderItems(); renderStage();
    });
    document.querySelectorAll("[data-minus]").forEach(b => b.onclick = () => { const id = b.dataset.minus, arr = B.addons.includes(id) ? B.addons : B.items; arr.splice(arr.lastIndexOf(id), 1); renderItems(); renderStage(); });
  }
  function renderStage() {
    const box = byId(B.box), ids = bbAll(), parts = [box, ...ids.map(byId)], priced = parts.every(x => x && x.price), sub = parts.reduce((t, x) => t + ((x && x.price) || 0), 0), subTo = parts.reduce((t, x) => t + ((x && (x.priceTo || x.price)) || 0), 0);
    const used = bbUsed(), cap = capOf(box), uniq = [...new Set(ids)];
    $("#stage").innerHTML = boxSvg(box, ids.slice(0, 12), ($("#boxText") || {}).value || "") +
      `<div class="space-meter"><div class="sm-top"><span>Space used</span><b>${used} / ${cap}</b></div><div class="sm-bar"><i style="width:${cap ? Math.min(100, used / cap * 100) : 0}%"></i></div>${used >= cap ? `<small>The box is full.</small>` : `<small>${cap - used} space left</small>`}</div>
      <div class="total"><span>${esc(box.name)} · ${ids.length} item${ids.length === 1 ? "" : "s"}</span><b>${priced ? rg(sub, subTo) : "Price on WhatsApp"}</b></div>
      ${uniq.length ? `<div class="chips-in">${uniq.map(id => { const n = ids.filter(x => x === id).length; return `<button data-rm="${id}">${n > 1 ? n + " × " : ""}${esc(byId(id).name)} ×</button>`; }).join("")}</div>` : `<p class="muted-l" style="margin:8px 0 0">Pick a category, then tap + to put items in the box.</p>`}`;
    document.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { const id = b.dataset.rm; B.items = B.items.filter(x => x !== id); B.addons = B.addons.filter(x => x !== id); renderItems(); renderStage(); });
    B.total = sub; B.totalTo = subTo; B.priced = priced;
  }

  /* ---------- cart & order ---------- */
  function shrink(i) {
    const k = Math.min(1, 2000 / Math.max(i.width, i.height)), c = document.createElement("canvas");
    c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
    c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
    return { type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.9).split(",")[1] };
  }
  function addCart(item, photo) {
    item.uid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (photo) { photos[item.uid] = photo; item.hasPhoto = true; }
    store.set([...store.get(), item]); toast("Added to your basket");
    try { if (window.gtag) gtag("event", "add_to_cart", { currency: "PKR", value: Number(item.price) || 0, items: [{ item_id: item.id || item.ready || item.box || "", item_name: item.name || "" }] }); } catch (e) {}
  }
  let lastWa = "";
  const sessionGet = k => { try { return sessionStorage.getItem(k) || ""; } catch (e) { return ""; } };
  const sessionSet = (k, v) => { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch (e) {} };
  let disc = null; // { code, amount }
  const deliveryFor = (city, items) => {
    if (D.freeAbove && items >= D.freeAbove) return 0;
    const c = String(city || "").trim().toLowerCase(), rates = D.rates || [];
    const hit = rates.find(r => r.city.toLowerCase() === c), other = rates.find(r => /^other/i.test(r.city));
    return hit ? hit.charge : other ? other.charge : D.delivery;
  };
  function renderSum() {
    const el = $("#sum"); if (!el) return;
    const c = store.get(), lo = c.reduce((t, i) => t + (i.price || 0), 0), hi = c.reduce((t, i) => t + (i.priceTo || i.price || 0), 0), tbc = c.some(i => !i.price), city = ($("#o-city") || {}).value || "";
    const del = c.length ? deliveryFor(city, lo) : 0;
    el.innerHTML = `<h3>Order summary</h3><div class="row"><span>Items (${c.length})</span><span>${lo ? rg(lo, hi) + (tbc ? " + to confirm" : "") : "Price on WhatsApp"}</span></div>
      <div class="row"><span>Delivery${city ? " to " + esc(city) : ""}${daysFor(city) ? ` <small class="muted">(${esc(daysFor(city))} days)</small>` : ""}</span><span>${del ? rs(del) : "Free"}</span></div>
      <hr style="border:0;border-top:1px solid rgba(106,27,46,.15)">
      <p class="muted" style="font-size:.88rem;margin:0">This is a price range. We tell you the final price on WhatsApp, after we check your design. You pay nothing now.</p>
      ${REF_NOTE}`;
  }
  async function placeOrder(form) {
    const fd = Object.fromEntries(new FormData(form)), btn = $("#placeBtn"), err = $("#orderErr"), c = store.get();
    const need = [["name", "your name"], ["phone", "your phone number"], ["recName", "the receiver's name"], ["recPhone", "the receiver's phone"], ["city", "the city"], ["address", "the address"]];
    const miss = need.find(([k]) => !String(fd[k] || "").trim()); if (miss) { err.textContent = `Please fill in ${miss[1]}.`; form.querySelector(`[name="${miss[0]}"]`).focus(); return; }
    if (String(fd.phone).replace(/\D/g, "").length < 10) { err.textContent = "Please check your phone number."; form.phone.focus(); return; }
    if (c.some(i => i.hasPhoto && !photos[i.uid])) { err.textContent = "A photo was lost when the page reloaded. Please remove that item and add it again."; return; }
    btn.disabled = true; btn.textContent = "Sending your order…"; err.textContent = "";
    const body = { action: "order", website: fd.website || "", form: { ...fd },
      items: c.map(i => i.type === "box" ? { type: "box", box: i.box, items: i.items, addons: i.addons, text: i.text, ready: i.ready }
        : { type: i.type || "product", id: i.id, text: i.text, photo: photos[i.uid] }) };
    try {
      const j = await (await fetch(D.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })).json();
      if (!j.ok) throw new Error(j.error || "Order failed");
      sessionSet("gh_bank", j.bankDetails || ""); sessionSet("gh_wa", j.message ? `https://wa.me/${j.whatsapp || D.whatsapp}?text=${encodeURIComponent(j.message)}` : "");
      store.set([]); Object.keys(photos).forEach(k => delete photos[k]); disc = null;
      go(`/thanks?id=${encodeURIComponent(j.id)}`);
      const wa = sessionGet("gh_wa"); if (wa) setTimeout(() => { location.href = wa; }, 1200);
    } catch (e) {
      err.textContent = (e && e.message && !/fetch|network|JSON/i.test(e.message)) ? e.message : "We couldn't reach our order system. Please try again, or message us on WhatsApp.";
      btn.disabled = false; btn.textContent = "Send order on WhatsApp";
    }
  }

  /* ---------- gift finder ---------- */
  function finder(form) {
    const pick = g => [...form.querySelectorAll(`[data-g="${g}"] .chip.on`)].map(c => c.textContent);
    const occ = pick("occ")[0] || "", rel = pick("rel")[0] || "", budget = +$("#budget").value;
    const prefs = { Wife: ["Gift Boxes", "Jewellery", "Lamps"], Husband: ["Mens Gifts", "Lamps", "Mugs"], Mother: ["Gift Boxes", "Frames", "Cushions"], Father: ["Mens Gifts", "Frames", "Mugs"],
      Sister: ["Jewellery", "Gift Boxes", "Mugs"], Brother: ["Mens Gifts", "Mugs", "Neon Signs"], Friend: ["Mugs", "Gift Boxes", "Neon Signs"], Child: ["Neon Signs", "Cushions", "Personal Accessories"], "Boss / Client": ["Corporate & Awards", "Mens Gifts", "Frames"] };
    let cats = prefs[rel] || ["Gift Boxes", "Jewellery", "Frames"];
    if (occ.startsWith("Nikkah")) cats = ["Wedding & Nikkah", ...cats];
    const list = D.products.filter(p => cats.includes(p.cat) && (!p.price || p.price <= budget)).sort((a, b) => cats.indexOf(a.cat) - cats.indexOf(b.cat)).slice(0, 6);
    $("#ideas").innerHTML = `<h3>Ideas for ${esc(rel || "them")}${occ ? " · " + esc(occ) : ""}</h3>` + (list.length ? `<div class="grid prods">${list.map(p => card(p)).join("")}</div>` : `<p class="muted">Try a higher budget, or <a href="/build">build a custom box</a>.</p>`);
  }

  /* ---------- chat ---------- */
  const chatReply = t => {
    t = t.toLowerCase();
    if (/deliver|delivery|shipping|kitne din|city/.test(t)) return `We deliver all over Pakistan. Delivery: ${freeLine()}`;
    if (/price|kitna|cost|rate/.test(t)) return "Prices are shown on each product. You can also tap 'Order on WhatsApp' and we will confirm the price.";
    if (/track|status|order id|gh-/.test(t)) return "Open Track Order and enter your Order ID to see the status.";
    if (/bulk|corporate|company|office/.test(t)) return `For bulk or corporate gifts, message us on WhatsApp: wa.me/${D.whatsapp}`;
    if (/abroad|uk|usa|dubai|overseas|bahar/.test(t)) return "Yes! Order from anywhere — we deliver to your family in Pakistan.";
    if (/idea|suggest|what.*give|kya doon|gift for/.test(t)) return "Pick a ready gift box, build your own box, or customize a gift with a name or photo. Need help? Message us on WhatsApp.";
    return `I can help with gifts, prices, delivery and orders. For anything else, WhatsApp us at 0313-0111349.`;
  };
  function chatSay(text, who) { const b = $("#chatBody"); b.insertAdjacentHTML("beforeend", `<div class="msg ${who}"></div>`); b.lastElementChild.textContent = text; b.scrollTop = b.scrollHeight; }

  /* ---------- events ---------- */
  function bind() {
    const ar = $("#addR"); if (ar) ar.onclick = () => {
      const r = readyList().find(x => x.id === ar.dataset.r), box = byId(r.box), parts = rParts(r), t = ($("#rbText") || {}).value || "";
      addCart({ type: "box", ready: r.id, box: box ? box.id : "", items: r.items.filter(id => D.fillers.some(f => f.id === id)), addons: r.items.filter(id => D.addons.some(f => f.id === id)), text: t, name: new RegExp(kindOf(r).split(" ").pop(), "i").test(r.name) ? r.name : `${r.name} ${kindOf(r).toLowerCase()}`, price: rTotal(r), priceTo: rTo(r), detail: [...[...new Set(parts)].map(x => { const n = parts.filter(y => y === x).length; return (n > 1 ? n + " × " : "") + x.name; }), t && `Message: ${t}`].filter(Boolean).join(", ") });
    };
    document.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => { B.cat = b.dataset.cat; document.querySelectorAll("[data-cat]").forEach(x => x.classList.toggle("on", x === b)); renderItems(); $("#bbItems").scrollIntoView({ behavior: "smooth", block: "nearest" }); });
    const bt = $("#boxText"); if (bt) bt.oninput = renderStage;
    const ab = $("#addBox"); if (ab) ab.onclick = () => {
      const box = byId(B.box); if (!B.items.length) return toast("Add at least one item");
      addCart({ type: "box", box: box.id, items: [...B.items], addons: [...B.addons], text: bt.value, name: `${box.name} gift box`, price: B.priced ? B.total : 0, priceTo: B.priced ? B.totalTo : 0,
        detail: [...[...new Set(bbAll())].map(id => { const n = bbAll().filter(x => x === id).length; return (n > 1 ? n + " × " : "") + byId(id).name; }), bt.value && `Text: ${bt.value}`].filter(Boolean).join(", ") });
    };
    document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { const c = store.get(); const [gone] = c.splice(+b.dataset.del, 1); if (gone) delete photos[gone.uid]; store.set(c); route(false); });
    const o = $("#order"); if (o) {
      o.onsubmit = e => { e.preventDefault(); placeOrder(o); };
      const ci = $("#o-city"); if (ci) ci.oninput = renderSum;
      const same = $("#same"); if (same) same.onchange = () => { if (same.checked) { o.recName.value = o.name.value; o.recPhone.value = o.phone.value; } };
    }
    renderSum();
    const f = $("#finder"); if (f) {
      f.querySelectorAll(".chips").forEach(g => g.querySelectorAll(".chip").forEach(c => c.onclick = () => { g.querySelectorAll(".chip").forEach(x => x.classList.remove("on")); c.classList.add("on"); }));
      f.onsubmit = e => { e.preventDefault(); finder(f); };
    }
    const tr = $("#track"); if (tr) {
      tr.onsubmit = async e => {
        e.preventDefault(); const out = $("#tres"), id = $("#tid").value.trim(); if (!id) return; out.innerHTML = `<p class="muted">Checking…</p>`;
        try {
          const j = await (await fetch(`${D.api}?action=track&id=${encodeURIComponent(id)}`)).json();
          if (!j.ok) { out.innerHTML = `<p class="warn">${esc(j.error)}</p>`; return; }
          const steps = j.steps || ["New", "Confirmed", "Preparing", "Prepared", "Shipped", "Delivered"], at = steps.indexOf(j.status);
          const label = { New: "Order received", Confirmed: "Confirmed", Preparing: "Being made", Prepared: "Ready", Shipped: "On the way", Delivered: "Delivered" };
          out.innerHTML = ["Cancelled", "Returned"].includes(j.status) ? `<p><b>${esc(j.id)}</b> was ${j.status.toLowerCase()}. Message us on WhatsApp if this is a mistake.</p>`
            : `<p><b>${esc(j.id)}</b> · ordered ${esc(j.placed)}</p><ol class="track">${steps.map((s, i) => `<li class="${i <= at ? "done" : ""}">${label[s] || s}</li>`).join("")}</ol>${j.updated ? `<p class="muted" style="font-size:.85rem;margin-top:10px">Last update: ${esc(j.updated)}</p>` : ""}`;
        } catch (x) { out.innerHTML = `<p class="warn">We couldn't check right now. Please try again or message us on WhatsApp.</p>`; }
      };
      if ($("#tid").value) tr.requestSubmit ? tr.requestSubmit() : tr.onsubmit(new Event("submit"));
    }
  }

  $("#menuBtn").onclick = () => $("#links").classList.toggle("open");
  $("#chatFab").onclick = () => { const c = $("#chat"); c.hidden = !c.hidden; if (!c.hidden && !$("#chatBody").children.length) chatSay("Assalam o Alaikum! Welcome to Gift Haveli. How can I help you today?", "bot"); };
  $("#chatClose").onclick = () => $("#chat").hidden = true;
  $("#chatForm").onsubmit = e => { e.preventDefault(); const v = $("#chatInput").value.trim(); if (!v) return; chatSay(v, "me"); $("#chatInput").value = ""; setTimeout(() => chatSay(chatReply(v), "bot"), 450); };

  function useCatalog(c) {
    D.whatsapp = (c.settings && c.settings.whatsapp) || D.whatsapp; if (c.settings) { D.delivery = c.settings.delivery; D.freeAbove = c.settings.freeAbove; D.rates = c.settings.rates || []; D.cod = c.settings.cod !== false; D.bank = !!c.settings.bank; }
    D.products = c.products; D.boxes = c.boxes; D.fillers = c.fillers; D.addons = c.addons; D.ready = c.ready || [];
    [...D.products, ...D.boxes, ...D.fillers, ...D.addons].forEach(x => { if (!x.gallery || !x.gallery.length) x.gallery = (D.gallery && D.gallery[x.id]) || []; });
    D.ready.forEach(r => { if (!r.gallery || !r.gallery.length) r.gallery = (D.gallery && D.gallery[r.id]) || []; });
    const names = [...new Set(c.products.filter(inCustom).map(p => p.cat))].sort((a, b) => (D.catOrder.indexOf(a) + 1 || 99) - (D.catOrder.indexOf(b) + 1 || 99));
    D.categories = names.map(n => ({ id: slug(n), name: n, icon: catIcon(n) }));
  }
  async function load() {
    // 1) fast: catalogue snapshot saved with the site; 2) fresh: live from the sheet
    try { const s = await (await fetch("/catalog.json", { cache: "no-cache" })).json(); useCatalog(s); ready = true; route(false); } catch (e) {}
    try {
      const j = await (await fetch(D.api)).json(); if (!j.ok) throw new Error();
      useCatalog(j.data); ready = true;
      const ok = store.get().filter(i => i.type === "box" || byId(i.id)); if (ok.length !== store.get().length) store.set(ok);
      if (!$("#cv") && !$("#bbItems") && !$("#order")) route(false); // don't wipe what the customer is typing
    } catch (e) { if (!ready) { loadErr = "We couldn't load our gifts right now. Please refresh, or message us on WhatsApp."; route(false); } }
  }
  updCount(); if (!window.__PRERENDER_ONLY__) { route(false); load(); }
  window.__gh = { route, useCatalog, ready: () => { ready = true; },
    // every page the build should save (used by build/prerender.js)
    urls: () => [...new Set(["/", "/gift-boxes", "/customize", "/track", "/cart", "/thanks", "/faq", "/about", "/contact", "/shipping-policy", "/refund-policy", "/privacy-policy", "/terms",
      ...D.categories.map(c => "/category/" + c.id), ...D.products.map(pUrl), ...readyList().map(rUrl)])],
    idUrls: () => Object.assign({}, ...all().map(x => ({ [x.id]: pUrl(x) })), ...D.boxes.map(b => ({ [b.id]: "/gift-boxes" })), ...readyList().map(r => ({ [r.id]: rUrl(r) }))) };
})();

// footer credit (also fixes older pre-rendered pages)
(function(){function c(){var f=document.querySelector('.foot-bottom');if(f&&!f.querySelector('.credit')){var t=f.innerHTML;if(t.indexOf('<span')<0)f.innerHTML='<span>'+t+'</span>';var s=document.createElement('span');s.className='credit';s.innerHTML='A <a href="https://navifexpro.com" target="_blank" rel="noopener">Navifex Pro</a> brand';f.appendChild(s);}}if(document.readyState!='loading')c();else document.addEventListener('DOMContentLoaded',c);})();
