// Rend un reel : node scripts/montage-reel/plateau/rendu.cjs film.js dossier sortie.mp4 [--images 2.5 4 7] [--de 0 --a 12]
// film.js exporte { mots, vues, cles, accent, nuit, monter(ctx) }. dossier vient de preparer.py.
// --titre 2 : la même vidéo avec le 2e titre de film.js (titres: [["Note", "tes séances"], …], lu dans monter par ctx.titre).
// --refaire 5.5 6 71.8 72.3 : dans une vidéo déjà rendue, seulement ces passages (de, à, de, à). 20 s au lieu de 3 min.
// --images : une planche fixe, à regarder avant tout rendu.
const { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os"), { servir, ouvrir } = require("./page.cjs");
const A = process.argv.slice(2), film = path.resolve(A[0]), dos = path.resolve(A[1]), sortie = path.resolve(A[2]);
const opt = (n) => { const i = A.indexOf("--" + n); if (i < 0) return null; const r = []; for (let j = i + 1; j < A.length && !A[j].startsWith("--"); j++) r.push(+A[j]); return r; };
const script = `import { plateau } from "plateau"; const f = (await import("/film/${path.basename(film)}")).default, r = await (await fetch("/rush.json")).json();
window.dessine = await plateau({ duree: r.duree, visage: r.visage, nombre: r.images, decoupe: r.decoupe, titre: ${(opt("titre")?.[0] ?? 1) - 1}, ...f }); window.pret = 1;`;

(async () => {
  const { url, fermer } = await servir({ film, dossier: dos, script, fichiers: { "/rush.json": path.join(dos, "rush.json") } });
  const im = opt("images"), de0 = opt("de")?.[0] ?? 0, FPS = 30, rush = JSON.parse(fs.readFileSync(path.join(dos, "rush.json"))), ouvre = () => ouvrir(url, { t: (im || [de0])[0] ?? 0 });

  if (im) { const o = await ouvre(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pl-")); for (const [k, t] of im.entries()) fs.writeFileSync(path.join(tmp, String(k).padStart(3, "0") + ".jpg"), await o.vue(Math.round(t * FPS))); const col = Math.min(6, im.length); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(tmp, "%03d.jpg"), "-vf", `scale=420:-1,tile=${col}x${Math.ceil(im.length / col)}:padding=6:color=white`, "-frames:v", "1", "-q:v", "3", sortie]); fs.rmSync(tmp, { recursive: true }); if (o.err.length) console.log([...new Set(o.err)].join("\n")); await o.b.close(); fermer(); return; }
  const total = Math.round(rush.duree * FPS), t0 = Date.now(), tmp = sortie + ".morceaux", ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
  fs.mkdirSync(tmp, { recursive: true });
  // Les images de..a, par 4 pages à la fois ; renvoie les fichiers, dans l'ordre.
  const rendre = (de, a, nom) => { const N = Math.min(4, os.cpus().length, a - de), bord = (k) => de + Math.round(((a - de) * k) / N);
    return Promise.all([...Array(N).keys()].map(async (k) => { const o = await ouvre(), s = path.join(tmp, `${nom}-${k}.mp4`), f = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", FPS, "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", s], { stdio: ["pipe", "inherit", "inherit"] }), fin = new Promise((z, n) => f.on("close", (c) => (c ? n(new Error("ffmpeg " + c)) : z()))); for (let i = bord(k); i < bord(k + 1); i++) if (!f.stdin.write(await o.vue(i))) await new Promise((z) => f.stdin.once("drain", z)); f.stdin.end(); await fin; if (o.err.length) console.log([...new Set(o.err)].join("\n")); await o.b.close(); return s; })); };
  const coller = (L, vers, ...son) => { const l = path.join(tmp, "l.txt"); fs.writeFileSync(l, L.map((x) => `file '${path.basename(x)}'`).join("\n")); ff("-f", "concat", "-i", l, ...son, "-c:v", "copy", "-movflags", "+faststart", vers); };
  const re = opt("refaire");
  if (re) {
    // On ne refait que les groupes d'images touchés, le reste de la vidéo est recopié tel quel.
    const lire = (f, ...a) => execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", ...a, "-of", "csv=p=0", f]).toString().trim().split("\n").map(parseFloat), cles = [...lire(sortie, "-skip_frame", "nokey", "-show_entries", "frame=pts_time").map((t) => Math.round(t * FPS)), total], R = [];
    for (let i = 0; i < re.length; i += 2) { const x = cles.filter((c) => c <= re[i] * FPS).at(-1), y = cles.find((c) => c >= re[i + 1] * FPS) ?? total; if (R.length && x <= R.at(-1)[1]) R.at(-1)[1] = Math.max(y, R.at(-1)[1]); else R.push([x, y]); }
    // Le découpage compte les images, jamais les secondes : une image de travers et la voix n'est plus calée.
    const bords = [...new Set(R.flat())].filter((x) => x && x < total), L = [];
    ff("-i", sortie, "-an", "-c", "copy", "-f", "segment", "-segment_frames", bords.join(",") || String(total), "-reset_timestamps", "1", path.join(tmp, "copie%d.mp4"));
    for (const [k, x] of [0, ...bords].entries()) { const r = R.find((q) => q[0] === x); L.push(...(r ? await rendre(...r, "r" + x) : [path.join(tmp, `copie${k}.mp4`)])); }
    const faux = (f) => { const t = lire(f, "-show_entries", "packet=pts_time").sort((p, q) => p - q); return t.length !== total || t.some((x, k) => Math.abs(x - k / FPS) > 0.002); };
    coller(L, path.join(tmp, "verifie.mp4")); if (faux(path.join(tmp, "verifie.mp4"))) throw new Error("Les images ne tombent plus juste : rien n'est remplacé, relance le rendu entier.");
    fs.renameSync(path.join(tmp, "verifie.mp4"), sortie); fs.rmSync(tmp, { recursive: true }); console.log(`${path.basename(sortie)} : ${R.map((r) => r.map((i) => (i / FPS).toFixed(1)).join(" à ")).join(", ")} s refaits en ${Math.round((Date.now() - t0) / 1000)} s`); return fermer();
  }
  const de = Math.round((opt("de")?.[0] ?? 0) * FPS), a = Math.min(total, Math.round((opt("a")?.[0] ?? 1e6) * FPS)), son = path.join(dos, "son.wav");
  coller(await rendre(de, a, "m"), sortie, ...(fs.existsSync(son) ? ["-ss", String(de / FPS), "-t", String((a - de) / FPS), "-i", son, "-c:a", "aac", "-b:a", "256k"] : [])); fs.rmSync(tmp, { recursive: true });
  console.log(`${path.basename(sortie)} : ${((a - de) / FPS).toFixed(1)} s, rendu en ${Math.round((Date.now() - t0) / 1000)} s`); fermer();
})().catch((e) => { console.error(e.message); process.exit(1); });
