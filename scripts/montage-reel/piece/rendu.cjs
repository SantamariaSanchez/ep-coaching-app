/* eslint-disable @typescript-eslint/no-require-imports */
// La pièce : la personne reste à l'image, les mots et les objets sont posés dans sa pièce.
// piece.js = la mécanique (caméra, lettres en relief, textes, traits). film.js = le reel 1, 13 s, à remplacer par le montage du jour.
// Lancer d'abord detourer.py. Copier ce dossier à côté du rush, dans un dossier de travail hors du dépôt :
//   reel/mots.json, reel/f/rush/0001.jpg… (ffmpeg, 1080x1920, 30 i/s), reel/film/ (cette copie)
//   node film/rendu.cjs images 1.2 3.4     des images fixes dans vues/
//   node film/rendu.cjs video [de] [a]     toutes les images dans sortie/, à assembler avec le son du rush recopié
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
// Polices : prises dans le dépôt et dans les outils installés, jamais copiées dans git.
{ const m = (process.env.DEPOT || "/home/user/ep-coaching-app") + "/scripts/montage-reel/fonts/", f = process.env.HOME + "/.cache/ep-montage/web/node_modules/@fontsource/", d = __dirname + "/polices/"; fs.mkdirSync(d, { recursive: true }); for (const [a, b] of [[m + "inter-tight.woff2", "inter-tight.woff2"], [m + "caveat.woff2", "caveat.woff2"], [m + "inter-tight-italic.woff2", "inter-tight-italic.woff2"], [m + "playfair-italic.woff2", "playfair-italic.woff2"], [f + "dm-serif-display/files/dm-serif-display-latin-400-italic.woff2", "dm.woff2"], [f + "archivo-black/files/archivo-black-latin-400-normal.woff2", "bloc.woff2"]]) fs.copyFileSync(a, d + b); require("child_process").execFileSync(process.env.HOME + "/.cache/ep-montage/venv/bin/python", [__dirname + "/police.py", d + "bloc.woff2", d + "bloc.json"]) }
require((process.env.DEPOT || "/home/user/ep-coaching-app") + "/node_modules/esbuild").buildSync({ entryPoints: [__dirname + "/film.js"], bundle: true, minify: true, format: "iife", outfile: __dirname + "/film.min.js", nodePaths: [process.env.HOME + "/.cache/ep-montage/web/node_modules"], logLevel: "error" });
const args = process.argv.slice(2), img = args[0] === "images", mots = JSON.parse(fs.readFileSync(__dirname + "/../mots.json"));
const N = fs.readdirSync(__dirname + "/../f/rush").length, T = img ? args.slice(1).map(Number) : Array.from({ length: N }, (_, i) => i / 30).slice(+(args[1] ?? 0), +(args[2] ?? N)), dir = path.join(__dirname, "..", img ? "vues" : "sortie"); if (img) fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
(async () => {
  let k = 0; const t0 = Date.now(), ouvrier = async (w) => {
    const b = await chromium.launch({ args: ["--allow-file-access-from-files", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    p.on("pageerror", (e) => console.log("ERREUR", e.message.slice(0, 300))); p.on("console", (m) => m.type() === "error" && console.log("console", m.text().slice(0, 300)));
    await p.goto("file://" + __dirname + "/film.html"); await p.evaluate((m) => window.preparer(...m), [mots, JSON.parse(fs.readFileSync(__dirname + "/../contour.json"))]);
    while (k < T.length) { const i = k++, t = T[i]; await p.evaluate((t) => window.seek(t), t); await p.screenshot({ path: path.join(dir, img ? String(i).padStart(3, "0") + ".jpg" : String(Math.round(t * 30)).padStart(4, "0") + ".jpg"), type: "jpeg", quality: 95 }); if (!img && i % 100 === 0) console.log(i, ((Date.now() - t0) / 1000).toFixed(0) + "s") }
    await b.close();
  };
  await Promise.all(Array.from({ length: img ? 3 : 4 }, (_, w) => ouvrier(w))); console.log(T.length, "images en", ((Date.now() - t0) / 1000).toFixed(1), "s");
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1) });
