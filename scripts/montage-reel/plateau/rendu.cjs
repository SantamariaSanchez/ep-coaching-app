// Rend un reel : node scripts/montage-reel/plateau/rendu.cjs film.js dossier sortie.mp4 [--images 2.5 4 7] [--de 0 --a 12]
// film.js exporte { mots, vues, cles, accent, nuit, monter(ctx) }. dossier vient de preparer.py.
// --titre 2 : la même vidéo avec le 2e titre de film.js (titres: [["Note", "tes séances"], …], lu dans monter par ctx.titre).
// --images : une planche fixe, à regarder avant tout rendu.
const { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os"), { servir, ouvrir } = require("./page.cjs");
const A = process.argv.slice(2), film = path.resolve(A[0]), dos = path.resolve(A[1]), sortie = path.resolve(A[2]);
const opt = (n) => { const i = A.indexOf("--" + n); if (i < 0) return null; const r = []; for (let j = i + 1; j < A.length && !A[j].startsWith("--"); j++) r.push(+A[j]); return r; };
const script = `import { plateau } from "plateau"; const f = (await import("/film/${path.basename(film)}")).default, r = await (await fetch("/rush.json")).json();
window.dessine = await plateau({ duree: r.duree, visage: r.visage, nombre: r.images, titre: ${(opt("titre")?.[0] ?? 1) - 1}, ...f }); window.pret = 1;`;

(async () => {
  const { url, fermer } = await servir({ film, dossier: dos, script, fichiers: { "/rush.json": path.join(dos, "rush.json") } });
  const im = opt("images"), de0 = opt("de")?.[0] ?? 0, FPS = 30, rush = JSON.parse(fs.readFileSync(path.join(dos, "rush.json"))), ouvre = () => ouvrir(url, { t: (im || [de0])[0] ?? 0 });

  if (im) { const o = await ouvre(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pl-")); for (const [k, t] of im.entries()) fs.writeFileSync(path.join(tmp, String(k).padStart(3, "0") + ".jpg"), await o.vue(Math.round(t * FPS))); const col = Math.min(6, im.length); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(tmp, "%03d.jpg"), "-vf", `scale=420:-1,tile=${col}x${Math.ceil(im.length / col)}:padding=6:color=white`, "-frames:v", "1", "-q:v", "3", sortie]); fs.rmSync(tmp, { recursive: true }); if (o.err.length) console.log([...new Set(o.err)].join("\n")); await o.b.close(); fermer(); return; }
  const de = Math.round((opt("de")?.[0] ?? 0) * FPS), a = Math.min(Math.round(rush.duree * FPS), Math.round((opt("a")?.[0] ?? 1e6) * FPS)), N = Math.min(4, os.cpus().length), t0 = Date.now(), tmp = sortie + ".morceaux"; fs.mkdirSync(tmp, { recursive: true });
  const bord = (k) => de + Math.round(((a - de) * k) / N);
  await Promise.all([...Array(N).keys()].map(async (k) => { const o = await ouvre(), f = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", FPS, "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", path.join(tmp, k + ".mp4")], { stdio: ["pipe", "inherit", "inherit"] }), fin = new Promise((z, n) => f.on("close", (c) => (c ? n(new Error("ffmpeg " + c)) : z()))); for (let i = bord(k); i < bord(k + 1); i++) if (!f.stdin.write(await o.vue(i))) await new Promise((z) => f.stdin.once("drain", z)); f.stdin.end(); await fin; if (o.err.length) console.log([...new Set(o.err)].join("\n")); await o.b.close(); }));
  fs.writeFileSync(path.join(tmp, "l.txt"), [...Array(N).keys()].map((k) => `file '${k}.mp4'`).join("\n")); const son = path.join(dos, "son.wav"), S = fs.existsSync(son) ? ["-ss", String(de / FPS), "-t", String((a - de) / FPS), "-i", son, "-c:a", "aac", "-b:a", "256k"] : [];
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-i", path.join(tmp, "l.txt"), ...S, "-c:v", "copy", "-movflags", "+faststart", sortie]); fs.rmSync(tmp, { recursive: true }); console.log(`${path.basename(sortie)} : ${((a - de) / FPS).toFixed(1)} s, rendu en ${Math.round((Date.now() - t0) / 1000)} s`); fermer();
})().catch((e) => { console.error(e.message); process.exit(1); });
