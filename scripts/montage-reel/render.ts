// Monte un reel reçu d'Emmanuel. Mode d'emploi : scripts/montage-reel/README.md
//   npx tsx scripts/montage-reel/render.ts montage.json --images       une image par moment, à regarder d'abord
//   npx tsx scripts/montage-reel/render.ts montage.json --extrait 4 12 quelques secondes, pour juger le rythme
//   npx tsx scripts/montage-reel/render.ts montage.json                le reel entier, puis son contrôle
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import { chromium } from "playwright";
import { cadrages, empiler, formatDe, groupBlocs, placerForts, placerPile, type Accent, verifierScenes, yTitre, zonesLibres, type Fort, type MontageScene, type Sommaire, verifierSommaire, type MontageWord, type Visage } from "../../lib/reel-montage";
import { reelTitleRefusal } from "../../lib/reel-title";
import { toDigits } from "../../lib/digits";

interface Spec {
  rush: string;
  sortie: string;
  titre?: string;
  /** Mots affichés en gros dans les sous-titres ; les nombres le sont toujours. */
  cles?: string[];
  /** Seconde où le titre s'efface (5 par défaut). */
  titreJusqua?: number;
  /** Fichier produit par transcrire.py, ou la liste elle-même. */
  mots: string | MontageWord[];
  forts?: Fort[];
  /** Cadres choisis à la main (`lent` : la caméra avance pendant la phrase). Sans ce champ : un cadre sec une phrase sur deux. */
  zooms?: { debut: number; fin: number; force?: number; lent?: boolean }[];
  scenes?: MontageScene[];
  /** Liste affichée au-dessus de la tête, qui se remplit au fil du reel. */
  sommaire?: Sommaire;
  /** Couleur vive de la vidéo, une seule (#RRVVBB). */
  accent?: string;
  /** Mots choisis pour leur sens, tels qu'ils sont dits : serif italique, cartouche, gras ou nombre. */
  accents?: Accent[];
  /** `pile` (par défaut) : la phrase se construit mot à mot. `sobre` : rien d'écrit, sauf les accents, énormes. */
  texte?: "pile" | "sobre";
  /** Côté du texte à partir de `a`, quand la place trouvée seule ne va pas. */
  places?: { a: number; cote?: "gauche" | "droite" | "torse"; y?: number }[];
  /** Entre deux plans : `file` (filé flou) ou `flash` (éclat). Rare. */
  transitions?: { a: number; type: "file" | "flash" }[];
  /** Bords assombris, de 0 à 1. */
  vignette?: number;
}
const PY = join(homedir(), ".cache/ep-montage/venv/bin/python");
const PAGES = 4;

/** Une retouche n'écrase jamais la version d'avant : elle passe dans `versions/` avec ses réglages. */
function garderVersion(out: string) {
  if (!existsSync(out)) return;
  const dir = join(dirname(out), "versions");
  mkdirSync(dir, { recursive: true });
  const nom = basename(out).replace(/\.[^.]+$/, "");
  let n = 1;
  while (existsSync(join(dir, `${nom}-v${n}.mp4`))) n++;
  renameSync(out, join(dir, `${nom}-v${n}.mp4`));
  if (existsSync(`${out}.json`)) renameSync(`${out}.json`, join(dir, `${nom}-v${n}.json`));
  console.log(`Version d'avant gardée : ${join(dir, `${nom}-v${n}.mp4`)}`);
}
const probe = (f: string, args: string[]) => execFileSync("ffprobe", ["-v", "error", "-of", "csv=p=0", ...args, f], { encoding: "utf8" }).trim();
const son = (f: string) => createHash("md5").update(execFileSync("ffmpeg", ["-v", "error", "-i", f, "-map", "0:a:0", "-c", "copy", "-f", "data", "-"], { maxBuffer: 1 << 30 })).digest("hex");
const mediane = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
const centile = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))];

async function main() {
  const [file, mode, a1, a2] = process.argv.slice(2);
  if (!file) throw new Error("Usage : npx tsx scripts/montage-reel/render.ts montage.json [--images | --extrait 4 12]");
  if (!existsSync(PY)) throw new Error("Rien n'est installé sur cette machine : lancer scripts/montage-reel/installer.sh");
  const base = dirname(resolve(file));
  const spec = JSON.parse(readFileSync(file, "utf8")) as Spec;
  const refus = spec.titre ? reelTitleRefusal(spec.titre) : null;
  if (refus) throw new Error(refus);
  const rush = resolve(base, spec.rush), out = resolve(base, spec.sortie);
  if (rush === out) throw new Error("La sortie écraserait le reel reçu");
  const mots = (typeof spec.mots === "string" ? (JSON.parse(readFileSync(resolve(base, spec.mots), "utf8")) as MontageWord[]) : spec.mots).map((m) => ({ ...m, texte: toDigits(m.texte) }));

  const flux = (e: string) => probe(rush, ["-select_streams", "v:0", "-show_entries", `stream=${e}`]).split(",")[0];
  const total = Number(flux("duration")) || Number(probe(rush, ["-show_entries", "format=duration"]));
  const [num, den] = flux("avg_frame_rate").split("/").map(Number);
  // La cadence du téléphone est gardée (24, 25, 30) ; au-dessus, 30 comme Instagram.
  const cadence = num / (den || 1);
  const fps = cadence > 31 || !cadence ? 30 : Math.abs(cadence - Math.round(cadence)) < 0.05 ? Math.round(cadence) : Number(cadence.toFixed(3));
  const codec = probe(rush, ["-select_streams", "a:0", "-show_entries", "stream=codec_name"]).split(",")[0];
  // iPhone filme souvent en HDR : sans conversion, l'image sort délavée.
  const [lv, hv] = [Number(flux("width")), Number(flux("height"))];
  const tourne = /(-?90|270)/.test(probe(rush, ["-select_streams", "v:0", "-show_entries", "stream_side_data=rotation"]));
  const format = tourne ? formatDe(hv, lv) : formatDe(lv, hv);
  const { W, H, marges } = format;
  if (spec.accent && !/^#[0-9a-f]{6}$/i.test(spec.accent)) throw new Error("accent : une couleur #RRVVBB");
  const hdr = /arib-std-b67|smpte2084/.test(flux("color_transfer"));
  const matrice = /bt470bg|smpte170m/.test(flux("color_space")) ? "bt601" : "bt709";
  const filtre = `${hdr ? "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:param=0.8:desat=0:peak=5,zscale=t=bt709:m=bt709:r=tv,format=yuv420p," : ""}scale=${W}:${H}:force_original_aspect_ratio=increase:in_color_matrix=${matrice}:flags=lanczos,crop=${W}:${H},setsar=1`;

  const tmp = mkdtempSync(join(tmpdir(), "reel-"));
  const browser = await chromium.launch(!spec.scenes?.some((s) => s.type === "libre") ? {} : { args: ["--allow-file-access-from-files", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    // Le visage ne se cherche qu'une fois par vidéo.
    const cache = join(homedir(), ".cache/ep-montage/visages");
    mkdirSync(cache, { recursive: true });
    const fv = join(cache, `${createHash("md5").update(readFileSync(rush)).digest("hex")}-2.json`);
    if (!existsSync(fv)) execFileSync(PY, [join(__dirname, "visage.py"), rush, filtre, fv, String(W), String(H)], { stdio: "inherit" });
    const { vus, images, coupes } = JSON.parse(readFileSync(fv, "utf8")) as { vus: number[][]; images: number; coupes: number[] };
    const suivi = vus.length >= images * 0.3;
    if (!suivi) console.log("À regarder : visage rarement trouvé, cadrage habituel utilisé. Vérifier les images de près.");
    // Le visage bouge : on garde sa place habituelle, et le menton le plus bas.
    const visage: Visage | null = suivi ? (() => {
      const x = mediane(vus.map((v) => v[1])), y = mediane(vus.map((v) => v[2])), w = mediane(vus.map((v) => v[3]));
      return { x, y, w, h: centile(vus.map((v) => v[2] + v[4]), 0.95) - y };
    })() : null;

    const zones = zonesLibres(visage);
    const cales = placerForts(spec.forts ?? [], mots);
    const { scenes, alertes } = verifierScenes(spec.scenes ?? [], cales.forts, total, zones, format.nom);
    const fichiers = new Set<string>();
    const image = (nom: string) => {
      const p = resolve(base, nom);
      if (existsSync(p)) {
        const [w, h] = probe(p, ["-select_streams", "v:0", "-show_entries", "stream=width,height"]).split(",").map(Number);
        const f = pathToFileURL(p).href;
        fichiers.add(f);
        return { f, ratio: h / w };
      }
      const o = join(__dirname, "objets", `${nom}.webp`);
      if (!existsSync(o)) throw new Error(`Image « ${nom} » : ni un fichier, ni un autocollant de scripts/montage-reel/objets`);
      fichiers.add(pathToFileURL(o).href);
      return { o: pathToFileURL(o).href };
    };
    // Photos et vidéos plein écran : posées par composer.py.
    const medias: { chemin: string; video: boolean }[] = [];
    const media = (nom: string) => {
      const chemin = resolve(base, nom);
      if (!existsSync(chemin)) throw new Error(`Plan « ${nom} » introuvable`);
      return medias.push({ chemin, video: /\.(mp4|mov|m4v|webm|mkv)$/i.test(chemin) }) - 1;
    };
    // Une scène libre est un petit programme à elle (3D, objets, caméra) : « jet.js » à côté de montage.json, ou dans libres/.
    // Il rend une fonction qui dessine l'instant demandé. On l'emballe avec ses bibliothèques dans une page.
    const page3 = (nom: string) => {
      const f = [resolve(base, nom), join(__dirname, "libres", nom)].find(existsSync);
      if (!f) throw new Error(`Scène libre « ${nom} » introuvable`);
      const cle = createHash("md5").update(f).digest("hex").slice(0, 8), page = join(tmp, `${cle}.html`);
      buildSync({ entryPoints: [f], bundle: true, format: "iife", globalName: "scene", outfile: join(tmp, `${cle}.js`), logLevel: "error", minify: true, alias: { outils: join(__dirname, "libres/outils.js") }, nodePaths: [join(homedir(), ".cache/ep-montage/web/node_modules")] });
      const polices = readFileSync(join(__dirname, "scene.html"), "utf8").match(/@font-face\s*{[^}]*}/g)!.join("\n").replaceAll("url(fonts/", `url(${pathToFileURL(join(__dirname, "fonts")).href}/`).replaceAll('url("fonts/', `url("${pathToFileURL(join(__dirname, "fonts")).href}/`);
      writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${polices}\nhtml,body{margin:0;background:transparent;overflow:hidden}</style><div id="racine"></div><script src="${cle}.js"></script>`);
      return pathToFileURL(page).href;
    };
    const prets: { type: string; debut: number; fin: number; image?: unknown }[] = scenes.map((s) => (s.type === "plein" || (s.type === "fond" && s.image)) ? { ...s, media: media(s.image as string), elements: undefined } : ({ ...s, ...(s.image ? { image: image(s.image as string) } : {}), ...(s.type === "libre" ? { page: page3(s.page as string) } : {}), elements: s.elements?.map((e) => (e.image ? { ...e, image: image(e.image) } : e)) }));
    prets.forEach((s) => { if (s.type === "telephone" && !(s.image && "f" in (s.image as object))) throw new Error(`Scène téléphone (${s.debut} s) : il faut une vraie capture de l'appli`); });

    if (visage && scenes.some((s) => s.type === "cotes") && Math.min(visage.x - visage.w * 0.1 - 40, 1040 - (visage.x + visage.w * 1.1)) < 200) console.log("À regarder : cotes : trop peu de place à côté de la tête, prendre plutôt « empile » ou « geant »");
    const zooms = spec.zooms ?? cadrages(mots, coupes, scenes.filter((s) => s.cadre !== "plein"), total);
    if (spec.sommaire) verifierSommaire(spec.sommaire, total);
    // Chaque phrase se pose selon la place du visage à ce moment-là : la caméra peut avoir changé de plan.
    const muet = (a: number) => scenes.some((x) => ((x.muet ?? []) as [number, number][]).some(([d, f]) => a >= d && a < f));
    const piles = cales.reste.map((m) => m.filter((y) => !muet(y.debut))).filter((m) => m.length).flatMap((m) => empiler(m, (spec.accents ?? []).filter((x) => m.some((y) => Math.abs(y.debut - x.a) <= 2 && x.texte.toLowerCase().startsWith(y.texte.toLowerCase().replace(/[.,;:!?…]+$/, "")))), spec.cles)).map((p) => {
      const la = vus.filter((v) => v[0] >= p.debut - 0.3 && v[0] <= p.fin + 0.3);
      const med = (i: number) => mediane(la.map((v) => v[i]));
      const v = la.length ? { x: med(1), y: med(2), w: med(3), h: med(4) } : visage;
      const voulue = [...(spec.places ?? [])].reverse().find((x) => x.a <= p.debut + 0.05), place = placerPile(v, format, voulue?.cote);
      if (voulue?.y) Object.assign(place, { cote: "torse", x: W / 2, y: voulue.y });
      const f = scenes.find((s) => s.type === "fond" && Math.min(s.fin, p.fin) - Math.max(s.debut, p.debut) > (p.fin - p.debut) / 2);
      if (f) Object.assign(place, { cote: "torse", x: format.nom === "reel" ? W / 2 : W * (f.cote === "droite" ? 0.72 : 0.28), y: marges.bas - (format.nom === "reel" ? 330 : 340), w: format.nom === "reel" ? 780 : 760 });
      return { ...p, place, fin: Math.min(p.fin, cales.forts.find((x) => x.debut >= p.debut)?.debut ?? Infinity) };
    });
    const vus4 = piles.flatMap((p) => p.lignes.flatMap((l) => l.mots)).filter((m) => m.accent !== undefined).map((m) => m.style);
    if (vus4.some((x, i) => i > 3 && [1, 2, 3].every((j) => vus4[i - j] === x))) alertes.push("4 mots forts de suite dans le même style : alterner italique, cartouche et passages sans mot fort");
    const data = { format, piles, sobre: spec.texte === "sobre", transitions: spec.transitions, sommaire: spec.sommaire, titre: spec.titre, titreJusqua: spec.titreJusqua ?? 5, zooms, accent: spec.accent, scenes: prets, forts: cales.forts, blocs: groupBlocs(cales.captions, spec.cles), visage, zones, yTitre: yTitre(visage), marges, fichiers: [...fichiers] };
    const ouvrir = async () => {
      const page = await browser.newPage({ viewport: { width: W, height: H } });
      page.on("pageerror", (e) => { throw e; });
      await page.goto(pathToFileURL(join(__dirname, "scene.html")).href);
      await page.evaluate((d) => (window as never as { init: (d: unknown) => Promise<void> }).init(d), data);
      return page;
    };
    const pages = [await ouvrir()];
    const n = Math.round(total * fps);
    type Plan = { images: { couche: string; t: number }[]; trames: number[][] };
    const plan = await pages[0].evaluate(([n, fps]) => (window as never as { plan: (n: number, f: number) => Plan }).plan(n, fps), [n, fps]);

    // Quels instants ? Tout, un extrait, ou une image par moment.
    let de = 0, a = n, instants: number[] = [];
    if (mode === "--extrait") [de, a] = [Math.round(Number(a1) * fps), Math.min(n, Math.round(Number(a2) * fps))];
    if (mode === "--images") instants = a1 ? process.argv.slice(4).map(Number) : [...new Set([0.5, ...prets.flatMap((s) => [s.debut + (s.fin - s.debut) * 0.45, s.fin - 0.45]), ...cales.forts.map((f) => f.fin - 0.08), ...piles.filter((_, i) => i % Math.ceil(piles.length / 24) === 0).map((p) => Number((p.fin - 0.25).toFixed(2))), ...zooms.slice(0, 2).map((z) => (z.debut + z.fin) / 2)])].map((t) => Math.min(t, total - 0.1)).sort((x, y) => x - y);
    const trames = mode === "--images" ? instants.map((t) => plan.trames[Math.min(n - 1, Math.floor(t * fps))]) : plan.trames.slice(de, a);
    const utiles = [...new Set(trames.flatMap((t) => [t[0], t[1]]))].filter((i) => i >= 0);

    const soucis = new Map<string, string>();
    const rate = (t: number, quoi: string) => { if (!soucis.has(quoi)) soucis.set(quoi, `${t.toFixed(1)} s : ${quoi}`); };
    while (pages.length < Math.min(PAGES, Math.ceil(utiles.length / 10))) pages.push(await ouvrir());
    let k = 0;
    const t0 = Date.now();
    await Promise.all(pages.map(async (page) => {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
      while (k < utiles.length) {
        const i = utiles[k++], im = plan.images[i];
        type Bloc = { nom: string; x: number; y: number; w: number; h: number; deborde: number };
        const blocs = await page.evaluate((im) => (window as never as { dessiner: (i: unknown) => Bloc[] }).dessiner(im), im);
        // Capture directe : même image, compression rapide (Playwright compresse au maximum, ce qui prenait l'essentiel du rendu).
        const { data } = await cdp.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
        writeFileSync(join(tmp, `${i}.png`), Buffer.from(data, "base64"));
        const [, , mode2, k2, z, cx, cy, plan2] = plan.trames[Math.min(n - 1, Math.round(im.t * fps))];
        const v = vus.filter((v) => Math.abs(v[0] - im.t) <= 0.3);
        const gx = Math.min(Math.max(cx - W / z / 2, 0), W - W / z), gy = Math.min(Math.max(cy - H / z / 2, 0), H - H / z);
        const cache = (mode2 === 1 && k2 > 0.3) || (mode2 === 2 && k2 < 1) || (mode2 === 4 && k2 > 0.3) || plan2 >= 0;
        const st = blocs.find((b) => b.nom === "sous-titre");
        for (const b of blocs) {
          if (b.nom === "phrase passée") continue;
          if (st && b !== st && Math.min(b.x + b.w, st.x + st.w) - Math.max(b.x, st.x) > 8 && Math.min(b.y + b.h, st.y + st.h) - Math.max(b.y, st.y) > 14) rate(im.t, `${b.nom} : passe sur les sous-titres`);
          if (b.deborde > 40 && !/^(photos|mur|accroche|affiche|vitrine)$/.test(b.nom)) rate(im.t, `${b.nom} : le contenu déborde de ${Math.round(b.deborde)} px`);
          if (b.x < marges.gauche - 1 || b.x + b.w > marges.droite + 1 || b.y < marges.haut - 1 || b.y + b.h > marges.bas + 1) rate(im.t, `${b.nom} : hors de la zone visible`);
          else if (b.y + b.h > marges.icones && b.x + b.w > marges.droiteIcones + (b.nom === "sous-titre" ? 40 : 25)) rate(im.t, `${b.nom} : ${format.nom === "reel" ? "sous les boutons Instagram, à droite" : "sous la durée affichée par YouTube"}`);
          for (const [, x, y, w, h] of cache ? [] : v) {
            const fx = mode2 > 1 ? x * z + cx : (x - gx) * z, fy = mode2 > 1 ? y * z + cy : (y - gy) * z;
            const c = Math.max(0, Math.min(b.x + b.w, fx + w * z) - Math.max(b.x, fx)) * Math.max(0, Math.min(b.y + b.h, fy + h * z) - Math.max(b.y, fy));
            if (c > 0.03 * w * h * z * z) rate(im.t, `${b.nom} : touche le visage`);
          }
        }
      }
    }));
    if (process.env.TEMPS) console.log(`${utiles.length} calques en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    [...alertes, ...[...soucis.values()].sort((x, y) => parseFloat(x) - parseFloat(y))].forEach((s) => console.log(`À regarder : ${s}`));

    const audio = !codec || mode === "--extrait" ? null : codec === "aac" ? ["-c:a", "copy"] : ["-c:a", "aac", "-b:a", "320k"];
    const planche = join(tmp, "plan.json");
    const ecrire = (p: object) => writeFileSync(planche, JSON.stringify({ rush, filtre, fps, dossier: tmp, medias, audio, taille: [W, H], vignette: spec.vignette ?? 0.3, accent: [5, 3, 1].map((i) => parseInt((spec.accent ?? "#F0467F").slice(i, i + 2), 16)), ...p }));
    if (mode === "--images") {
      const dir = join(dirname(out), "images");
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      ecrire({ trames: plan.trames, sortie: "" });
      const noms = instants.map((t) => join(dir, `${t.toFixed(1).padStart(5, "0")}.jpg`));
      execFileSync(PY, [join(__dirname, "composer.py"), planche, ...instants.flatMap((t, i) => [t.toFixed(3), noms[i]])], { stdio: "inherit" });
      // Une planche en taille téléphone : c'est là qu'on juge si ça se lit.
      const col = Math.min(6, noms.length);
      execFileSync("ffmpeg", ["-v", "error", "-y", "-pattern_type", "glob", "-i", join(dir, "*.jpg"), "-vf", `scale=300:-1,tile=${col}x${Math.ceil(noms.length / col)}:padding=6`, "-frames:v", "1", `${dir}.jpg`]);
      console.log(`${noms.length} images dans ${dir}, planche ${dir}.jpg`);
      return;
    }
    if (mode === "--extrait") {
      const court = join(tmp, "court.mkv"), sortie = out.replace(/\.\w+$/, "-extrait.mp4");
      execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(de / fps), "-i", rush, "-t", String((a - de) / fps), "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "libx264", "-crf", "12", "-preset", "ultrafast", "-c:a", "aac", court]);
      ecrire({ rush: court, trames, sortie, audio: codec ? ["-c:a", "copy"] : null });
      execFileSync(PY, [join(__dirname, "composer.py"), planche], { stdio: "inherit" });
      console.log(sortie);
      return;
    }
    const neuf = join(tmp, "neuf.mp4");
    ecrire({ trames, sortie: neuf });
    execFileSync(PY, [join(__dirname, "composer.py"), planche], { stdio: "inherit" });
    // Contrôle : même voix, même durée. Sinon la vidéo n'est pas livrée.
    const duree = Number(probe(neuf, ["-select_streams", "v:0", "-show_entries", "stream=duration"]).split(",")[0]);
    if (Math.abs(duree - total) > 0.1) throw new Error(`Durée changée : ${total.toFixed(2)} s reçues, ${duree.toFixed(2)} s montées`);
    if (codec === "aac" && son(rush) !== son(neuf)) throw new Error("Le son a changé pendant le montage");
    mkdirSync(dirname(out), { recursive: true });
    garderVersion(out);
    copyFileSync(neuf, out);
    writeFileSync(`${out}.json`, JSON.stringify({ ...spec, mots }, null, 1));
    console.log(`${out}\n${duree.toFixed(1)} s à ${fps} images/s, ${prets.length} motion designs, ${cales.forts.length} temps forts, ${soucis.size} point(s) à regarder, son ${!codec ? "absent" : codec === "aac" ? "identique au fichier reçu" : `converti de ${codec} en aac, volume inchangé`}`);
  } finally {
    await browser.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}
void main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
