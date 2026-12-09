/* Gift Haveli — rebuilds the saved (pre-rendered) pages from the live catalogue, so Google sees the same
   products, prices and text as customers. Runs in GitHub Actions (.github/workflows/build.yml) every 30 minutes
   and can be run by hand:  npm i jsdom && node build/prerender.js
   - Writes a page only when its content really changed (no empty commits).
   - Pages of products that are no longer on the website are kept, but marked "noindex" (never deleted). */
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = path.resolve(__dirname, ".."), SITE = "https://gifthaveli.com";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

async function getCatalog() {
  const dataJs = read("data.js"), api = (dataJs.match(/api:\s*"([^"]+)"/) || [])[1];
  if (process.env.CATALOG_FILE) return JSON.parse(fs.readFileSync(process.env.CATALOG_FILE, "utf8"));
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(api, { redirect: "follow" }); const j = await r.json(); if (j.ok && j.data && j.data.products) return j.data; }
    catch (e) { console.log("catalog fetch failed, retrying:", e.message); }
    await new Promise(r => setTimeout(r, 5000));
  }
  throw new Error("Could not load the catalogue");
}
const fileFor = url => url === "/" ? "index.html" : url.replace(/^\//, "") + ".html";

function render(template, scripts, cat, url) {
  const dom = new JSDOM(template, { url: SITE + url, runScripts: "outside-only", pretendToBeVisual: false });
  const w = dom.window;
  w.__PRERENDER_ONLY__ = true;
  w.scrollTo = () => {}; w.fetch = () => Promise.reject(new Error("offline"));
  w.eval(scripts.data); w.eval(scripts.app);
  w.__gh.useCatalog(JSON.parse(JSON.stringify(cat))); w.__gh.ready(); w.__gh.route(false);
  return { dom, w };
}
const clean = html => html.replace(/<script>window\.GH_DEV_API[^<]*<\/script>/, "");
const norm = html => html.replace(/\s+/g, " ").trim();

(async () => {
  const cat = await getCatalog();
  const scripts = { data: read("data.js"), app: read("app.js") };
  // template = home page with an empty <main>
  const template = read("index.html").replace(/<main id="app">[\s\S]*?<\/main>/, '<main id="app"></main>');
  const first = render(template, scripts, cat, "/");
  const urls = first.w.__gh.urls(), idUrls = first.w.__gh.idUrls(); first.w.close();
  let changed = 0, same = 0;
  const write = (file, html) => {
    const p = path.join(ROOT, file), old = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
    if (norm(old) === norm(html)) { same++; return; }
    fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, html); changed++; console.log("updated", file);
  };
  for (const url of urls) {
    const { dom, w } = render(template, scripts, cat, url);
    if (["/cart", "/thanks", "/track"].includes(url) && !w.document.querySelector('meta[name="robots"][content="noindex"]')) {
      const m = w.document.createElement("meta"); m.name = "robots"; m.content = "noindex"; w.document.head.prepend(m);
    }
    write(fileFor(url), "<!DOCTYPE html>\n" + clean(w.document.documentElement.outerHTML));
    w.close();
  }
  // old pages that are no longer in the shop: keep the file, mark it noindex
  const live = new Set(urls.map(fileFor));
  for (const dir of ["product", "ready", "category"]) {
    if (!fs.existsSync(path.join(ROOT, dir))) continue;
    for (const f of fs.readdirSync(path.join(ROOT, dir))) {
      const file = dir + "/" + f; if (!f.endsWith(".html") || live.has(file)) continue;
      const html = fs.readFileSync(path.join(ROOT, file), "utf8"), sku = (html.match(/"sku":"([A-Z]{2}-\d+)"/) || [])[1];
      const to = sku && idUrls[sku] && idUrls[sku] !== "/" + file.replace(/\.html$/, "") ? idUrls[sku] : (dir === "ready" ? "/gift-boxes" : "");
      if (to) write(file, `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>Moved | Gift Haveli</title><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}${to}"><meta http-equiv="refresh" content="0; url=${to}"></head><body><p>This page has moved: <a href="${to}">${SITE}${to}</a></p></body></html>\n`);
      else if (!/name="robots" content="noindex"/.test(html)) write(file, html.replace(/<meta name="robots" content="[^"]*">/, "").replace("<head>", '<head><meta name="robots" content="noindex">'));
    }
  }
  // pages that moved for good (Make Your Box was dropped on 9 Dec 2026)
  const MOVED = { "boxes.html": "/gift-boxes", "build.html": "/gift-boxes", "gifts-and-hampers.html": "/gift-boxes", "category/bouquets.html": "/gift-boxes", "category/gift-boxes-and-hampers.html": "/gift-boxes" };
  if (fs.existsSync(path.join(ROOT, "box"))) for (const f of fs.readdirSync(path.join(ROOT, "box"))) if (f.endsWith(".html")) MOVED["box/" + f] = "/gift-boxes";
  for (const [file, to] of Object.entries(MOVED)) if (fs.existsSync(path.join(ROOT, file)))
    write(file, `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>Moved | Gift Haveli</title><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}${to}"><meta http-equiv="refresh" content="0; url=${to}"></head><body><p>This page has moved: <a href="${to}">${SITE}${to}</a></p></body></html>\n`);
  // sitemap
  const pri = u => u === "/" ? ["daily", "1.0"] : /^\/(gift-boxes|customize)$/.test(u) ? ["daily", "0.9"] : /^\/(product|ready|category)\//.test(u) ? ["weekly", "0.8"] : ["monthly", "0.4"];
  const sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.filter(u => !["/cart", "/thanks", "/track"].includes(u)).map(u => { const [f, p] = pri(u); return `<url><loc>${SITE}${u === "/" ? "/" : u}</loc><changefreq>${f}</changefreq><priority>${p}</priority></url>`; }).join("\n") + "\n</urlset>\n";
  write("sitemap.xml", sm);
  const snap = JSON.parse(JSON.stringify(cat)); delete snap.updated; write("catalog.json", JSON.stringify(snap));
  console.log(`done: ${urls.length} pages, ${changed} files changed, ${same} unchanged`);
})().catch(e => { console.error(e); process.exit(1); });
