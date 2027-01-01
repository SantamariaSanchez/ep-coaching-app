// Rend une vidéo YouTube : node scripts/montage-reel/plateau/rendu-youtube.cjs film.js dossier sortie.mp4 [--images 2.5 4 7] [--de 0 --a 60] [--son]
// dossier : base.mp4 (sa vidéo en 1920 x 1080, 30 images par seconde), mots.json et voix.wav. « serie/youtube.py preparer » les fabrique.
// film.js exporte { calme, plans, visage, monter(c) }. Après l'intro, sa vidéo est seulement recadrée par ffmpeg : 12 minutes ne coûtent que l'intro et les schémas.
const { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os"), { servir, ouvrir } = require("./page.cjs");
const A = process.argv.slice(2), film = path.resolve(A[0]), dos = path.resolve(A[1]), sortie = path.resolve(A[2]), FPS = 30, L = 1920, H = 1080;
const opt = (n) => { const i = A.indexOf("--" + n); if (i < 0) return null; const r = []; for (let j = i + 1; j < A.length && !A[j].startsWith("--"); j++) r.push(+A[j]); return r; };
const PY = path.join(os.homedir(), ".cache/ep-montage/venv/bin/python"), base = path.join(dos, "base.mp4");
const nb = +execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=nb_frames", "-of", "csv=p=0", base]).toString().replace(/\D/g, "");
const script = `import { youtube } from "youtube"; const f = (await import("/film/${path.basename(film)}")).default, mots = await (await fetch("/mots.json")).json();
const y = await youtube({ duree: ${nb / FPS}, mots, ...f }); window.dessine = y.dessine; window.plan = { actif: y.actif, recadre: y.recadre, masques: y.masques, sons: y.sons }; window.pret = 1;`;
const X264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-maxrate", "10M", "-bufsize", "20M", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-video_track_timescale", "15360"];
// Des instants aux numéros d'images, fondus quand ils se touchent.
const fondre = (l, de, a) => l.map(([i, j]) => [Math.max(de, Math.floor(i * FPS)), Math.min(a, Math.ceil(j * FPS))]).filter(([i, j]) => j > i).sort((x, y) => x[0] - y[0]).reduce((r, [i, j]) => { const v = r.at(-1); if (v && i <= v[1] + 15) v[1] = Math.max(v[1], j); else r.push([i, j]); return r; }, []);

(async () => {
  const t0 = Date.now(), { url, fermer } = await servir({ film, dossier: dos, script, fichiers: { "/mots.json": path.join(dos, "mots.json") }, l: L, h: H }), ouvre = () => ouvrir(url, { l: L, h: H }), un = await ouvre(), plan = await un.p.evaluate(() => window.plan);
  const im = opt("images"), de = Math.round((opt("de")?.[0] ?? 0) * FPS), a = Math.min(nb, Math.round((opt("a")?.[0] ?? 1e6) * FPS)), sortir = (images, masques) => execFileSync(PY, [path.join(__dirname, "images_youtube.py"), base, dos, JSON.stringify({ images, masques })], { stdio: "inherit" });
  const fini = async (o) => { if (o.err.length) console.log([...new Set(o.err)].join("\n")); await o.b.close(); };
  if (im) {
    const v = im.map((t) => Math.round(t * FPS)), M = fondre(plan.masques, 0, nb); sortir(v.map((i) => [i, i + 1]), v.filter((i) => M.some(([x, y]) => i >= x && i < y)).map((i) => [i, i + 1]));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "yt-")); for (const [k, i] of v.entries()) fs.writeFileSync(path.join(tmp, String(k).padStart(3, "0") + ".jpg"), await un.vue(i));
    const col = im.length === 1 ? 1 : Math.min(3, im.length); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(tmp, "%03d.jpg"), "-vf", `scale=${im.length === 1 ? 1600 : 760}:-1,tile=${col}x${Math.ceil(im.length / col)}:padding=6:color=white`, "-frames:v", "1", "-q:v", "3", sortie]); fs.rmSync(tmp, { recursive: true }); await fini(un); return fermer();
  }
  await fini(un);
  // --son : l'image est bonne, seuls les bruitages ou son.json ont changé
  if (opt("son")) { const sons = path.join(dos, "sons.json"), neuf = sortie + ".son.mp4"; fs.writeFileSync(sons, JSON.stringify(plan.sons)); execFileSync(PY, [path.join(__dirname, "son_youtube.py"), dos, sortie, sons, neuf], { stdio: "inherit" }); fs.renameSync(neuf, sortie); return fermer(); }
  // Un passage calme, coupé à chaque changement de cadre
  const decoupe = (i, j) => { const R = plan.recadre.map(([x, y, ...c]) => [Math.round(x * FPS), Math.round(y * FPS), c]).filter(([x, y]) => x < j && y > i), r = []; for (const [x, y, c] of R) { const u = Math.max(i, x); if (r.length ? r.at(-1).j < u : i < u) r.push({ i: r.at(-1)?.j ?? i, j: u, calme: [1, 0, 0] }); r.push({ i: u, j: Math.min(j, y), calme: c }); } const v = r.at(-1)?.j ?? i; if (v < j) r.push({ i: v, j, calme: [1, 0, 0] }); return r; };
  const actif = fondre(plan.actif, de, a), tmp = sortie + ".morceaux", file = []; sortir(actif, fondre(plan.masques, de, a)); fs.mkdirSync(tmp, { recursive: true });
  let k = de; for (const [i, j] of [...actif, [a, a]]) { for (const c of decoupe(k, i)) file.push(c); for (let q = i; q < j; q += 150) file.push({ i: q, j: Math.min(j, q + 150) }); k = j; }
  file.forEach((b, n) => (b.f = path.join(tmp, n + ".mp4")));
  const code = (args) => { const f = spawn("ffmpeg", ["-v", "error", "-y", ...args], { stdio: ["pipe", "inherit", "inherit"] }); return { f, fin: new Promise((z, n) => f.on("close", (c) => (c ? n(new Error("ffmpeg " + c)) : z()))) }; };
  const attente = file.filter((b) => !b.calme), calmes = file.filter((b) => b.calme);
  const dessiner = async () => { const o = await ouvre(); for (let b; (b = attente.shift()); ) { const { f, fin } = code(["-f", "image2pipe", "-c:v", "mjpeg", "-r", FPS, "-i", "-", "-vf", "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p", ...X264, "-threads", "2", b.f]); for (let i = b.i; i < b.j; i++) if (!f.stdin.write(await o.vue(i))) await new Promise((z) => f.stdin.once("drain", z)); f.stdin.end(); await fin; } await fini(o); };
  await Promise.all([...Array(Math.min(4, os.cpus().length, attente.length))].map(dessiner));
  for (const b of calmes) await code(["-ss", (Math.max(0, b.i / FPS - 0.0005)).toFixed(5), "-i", base, "-frames:v", b.j - b.i, "-an", ...(b.calme[0] > 1 ? ["-vf", `crop=${2 * Math.round(L / b.calme[0] / 2)}:${2 * Math.round(H / b.calme[0] / 2)}:${Math.round(-b.calme[1] / b.calme[0])}:${Math.round(-b.calme[2] / b.calme[0])},scale=${L}:${H}:flags=lanczos,setsar=1`] : []), ...X264, b.f]).fin;
  fs.writeFileSync(path.join(tmp, "l.txt"), file.map((b) => `file '${b.f}'`).join("\n"));
  // Le son : sa voix, les bruitages posés par le moteur, et 1 musique par partie si dossier/son.json existe. Un extrait garde juste sa voix.
  const entier = de === 0 && a === nb, muette = entier ? sortie + ".muette.mp4" : sortie, S = entier ? ["-an"] : ["-ss", String(de / FPS), "-t", String((a - de) / FPS), "-i", path.join(dos, "voix.wav"), "-c:a", "aac", "-b:a", "256k"];
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "l.txt"), ...S, "-c:v", "copy", "-movflags", "+faststart", muette]); fs.rmSync(tmp, { recursive: true });
  const sons = path.join(dos, "sons.json"); fs.writeFileSync(sons, JSON.stringify(plan.sons));
  if (entier) { execFileSync(PY, [path.join(__dirname, "son_youtube.py"), dos, muette, sons, sortie], { stdio: "inherit" }); fs.unlinkSync(muette); }
  const d = actif.reduce((s, [i, j]) => s + j - i, 0); console.log(`${path.basename(sortie)} : ${((a - de) / FPS).toFixed(1)} s, dont ${(d / FPS).toFixed(1)} s dessinées, en ${Math.round((Date.now() - t0) / 1000)} s`); fermer();
})().catch((e) => { console.error(e.message); process.exit(1); });
