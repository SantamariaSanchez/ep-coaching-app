// Ouvre une page du plateau dans Chromium et rend 1 image à l'instant demandé. Sert à rendu.cjs (debout) et rendu-youtube.cjs (couché).
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const TYPES = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".json": "application/json", ".svg": "image/svg+xml" };
const IMPORTS = JSON.stringify({ imports: Object.fromEntries(["plateau", "pieces", "craie", "youtube", "bouge"].map((n) => [n, `/pl/${n}.js`])) });
// script : ce que la page exécute. fichiers : { "/rush.json": chemin }. Renvoie { url, fermer }.
async function servir({ film, dossier, script, fichiers = {}, l = 1080, h = 1920 }) {
  const racines = { "/pl/fonts/": path.join(__dirname, "../fonts"), "/pl/": __dirname, "/f/": path.join(dossier, "f"), "/m/": path.join(dossier, "m"), "/film/": path.dirname(film) };
  const page = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/pl/plateau.css"><style>html,body{width:${l}px;height:${h}px}</style><script type="importmap">${IMPORTS}</script><div id="scene"></div><script type="module">${script}</script>`;
  const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") return r.writeHead(200, { "content-type": "text/html" }), r.end(page); const k = Object.keys(racines).find((k) => u.startsWith(k)), f = fichiers[u] || (k && path.join(racines[k], path.normalize("/" + u.slice(k.length)))); if (!f) return r.writeHead(404), r.end(); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "max-age=600" }); r.end(e ? "" : b); }); });
  await new Promise((z) => s.listen(0, "127.0.0.1", z));
  return { url: `http://127.0.0.1:${s.address().port}/`, fermer: () => s.close() };
}
async function ouvrir(url, { l = 1080, h = 1920, t = 0, fps = 30 } = {}) {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--force-color-profile=srgb"] }), p = await b.newPage({ viewport: { width: l, height: h } }), err = [];
  p.on("pageerror", (e) => err.push(e.message)); p.on("response", (x) => { if (x.status() === 404 && !/favicon/.test(x.url())) err.push("introuvable : " + x.url()); });
  await p.goto(url + "?t=" + t); await p.waitForFunction(() => window.pret, null, { timeout: 60000 }).catch(() => { throw new Error(err.join("\n") || "la page ne s'ouvre pas"); });
  const c = await p.context().newCDPSession(p);
  return { b, p, err, vue: async (i, q = 95) => { await p.evaluate(([t, i]) => window.dessine(t, i), [i / fps, i]); return Buffer.from((await c.send("Page.captureScreenshot", { format: "jpeg", quality: q })).data, "base64"); } };
}
module.exports = { servir, ouvrir };
