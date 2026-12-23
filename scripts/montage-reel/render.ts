// Monte un reel animé. Mode d'emploi : scripts/montage-reel/README.md
//   npx tsx scripts/montage-reel/render.ts montage.json --images   → une image par scène, à valider d'abord
//   npx tsx scripts/montage-reel/render.ts montage.json            → la vidéo
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { REEL_H, REEL_W, groupCaptions, remapScenes, remapWords, type MontageScene, type MontageWord, type Segment } from "../../lib/reel-montage";
import { reelTitleRefusal } from "../../lib/reel-title";

interface Spec {
  rush: string;
  sortie: string;
  titre: string;
  styleTitre?: "mixte" | "papier" | "cartouche";
  mots: MontageWord[];
  motsCles?: string[];
  /** Coupes, seulement si Emmanuel les demande ; absent = le reel entier. */
  gardes?: Segment[];
  scenes: MontageScene[];
  accent?: string;
  /** Hauteur du visage dans le rush, en % (32 par défaut). */
  visageY?: number;
  yTitre?: number;
  ySousTitres?: number;
}
/**
 * Une retouche n'écrase jamais la version d'avant : elle passe dans `versions/`
 * avec le montage.json qui l'a produite, pour pouvoir revenir en arrière.
 */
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

const FPS = 30;
const PAGES = 3;

async function main() {
  const [file, flag] = process.argv.slice(2);
  if (!file) throw new Error("Usage : npx tsx scripts/montage-reel/render.ts montage.json [--images]");
  const base = dirname(resolve(file));
  const spec = JSON.parse(readFileSync(file, "utf8")) as Spec;
  const refusal = reelTitleRefusal(spec.titre);
  if (refusal) throw new Error(refusal);
  const rush = resolve(base, spec.rush);
  const out = resolve(base, spec.sortie);

  const probe = (args: string[]) => execFileSync("ffprobe", ["-v", "error", "-of", "csv=p=0", ...args, rush], { encoding: "utf8" }).trim();
  const total = Number(probe(["-show_entries", "format=duration"]));
  const hasAudio = probe(["-select_streams", "a", "-show_entries", "stream=index"]) !== "";
  // iPhone filme souvent en HDR : sans conversion, l'image sort délavée.
  const hdr = /arib-std-b67|smpte2084/.test(probe(["-select_streams", "v:0", "-show_entries", "stream=color_transfer"]));
  const sdr = hdr ? "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:param=0.8:desat=0:peak=5,zscale=t=bt709:m=bt709:r=tv,format=yuv420p," : "";
  const gardes = (spec.gardes?.length ? spec.gardes : [[0, total] as Segment]).map(([a, b]): Segment => [a, Math.min(b, total)]);
  gardes.forEach(([a, b], i) => {
    if (!(a >= 0 && b > a) || (i > 0 && a < gardes[i - 1][1])) throw new Error(`Passage gardé ${i + 1} invalide : ${a} à ${b}`);
  });
  const duree = gardes.reduce((s, [a, b]) => s + b - a, 0);
  const scenes = remapScenes(spec.scenes, gardes).map((s) => ({
    ...s,
    elements: s.elements?.map((e) => {
      if (!e.image) return e;
      const p = resolve(base, e.image);
      if (!existsSync(p)) throw new Error(`Image introuvable : ${p}`);
      return { ...e, image: pathToFileURL(p).href };
    }),
  }));
  const data = { ...spec, scenes, duree, captions: groupCaptions(remapWords(spec.mots, gardes)) };

  const tmp = mkdtempSync(join(tmpdir(), "reel-"));
  const browser = await chromium.launch();
  try {
    mkdirSync(join(tmp, "in"));
    mkdirSync(join(tmp, "out"));
    const n = gardes.length;
    const cut = [
      ...gardes.map(([a, b], i) => `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS,${sdr}scale=${REEL_W}:${REEL_H}:force_original_aspect_ratio=increase,crop=${REEL_W}:${REEL_H},setsar=1,fps=${FPS}[v${i}]`),
      `${gardes.map((_, i) => `[v${i}]`).join("")}concat=n=${n}[v]`,
    ].join(";");
    execFileSync("ffmpeg", ["-v", "error", "-i", rush, "-filter_complex", cut, "-map", "[v]", "-q:v", "2", join(tmp, "in", "%05d.jpg")], { stdio: "inherit" });
    const frames = Math.floor(duree * FPS);
    const pad = (i: number) => String(i + 1).padStart(5, "0");
    const src = (i: number) => {
      // La coupe peut rendre une image de moins que le calcul : on tient la dernière.
      for (let j = i; j >= 0; j--) if (existsSync(join(tmp, "in", `${pad(j)}.jpg`))) return pathToFileURL(join(tmp, "in", `${pad(j)}.jpg`)).href;
      throw new Error("Aucune image lue dans le rush");
    };
    const open = async () => {
      const page = await browser.newPage({ viewport: { width: REEL_W, height: REEL_H } });
      page.on("pageerror", (e) => { throw e; });
      await page.goto(pathToFileURL(join(__dirname, "scene.html")).href);
      await page.evaluate((d) => (window as unknown as { init: (d: unknown) => Promise<void> }).init(d), data);
      return page;
    };
    const draw = (page: Awaited<ReturnType<typeof open>>, i: number) =>
      page.evaluate(([t, s]) => (window as unknown as { render: (t: number, s: string) => Promise<void> }).render(t as number, s as string), [i / FPS, src(i)]);

    if (flag === "--images") {
      const page = await open();
      const at = [0, ...scenes.map((s) => Math.floor((s.debut + (s.fin - s.debut) * 0.82) * FPS))];
      for (const [k, i] of at.entries()) {
        await draw(page, Math.min(i, frames - 1));
        const name = `${out.replace(/\.\w+$/, "")}-${k}.png`;
        await page.screenshot({ path: name });
        console.log(name);
      }
      return;
    }

    let next = 0;
    await Promise.all(Array.from({ length: PAGES }, async () => {
      const page = await open();
      while (next < frames) {
        const i = next++;
        await draw(page, i);
        await page.screenshot({ path: join(tmp, "out", `${pad(i)}.jpg`), type: "jpeg", quality: 94 });
      }
    }));
    // Le son n'est jamais retouché (règle d'Emmanuel) : recopié tel quel. Il
    // n'est réencodé que si des coupes demandées obligent à le découper.
    const audio = !hasAudio
      ? ["-map", "0:v"]
      : !spec.gardes?.length
        ? ["-map", "0:v", "-map", "1:a:0", "-c:a", "copy"]
        : ["-filter_complex", [...gardes.map(([a, b], i) => `[1:a]atrim=${a}:${b},asetpts=PTS-STARTPTS[a${i}]`), `${gardes.map((_, i) => `[a${i}]`).join("")}concat=n=${n}:v=0:a=1[a]`].join(";"), "-map", "0:v", "-map", "[a]", "-c:a", "aac", "-b:a", "256k"];
    garderVersion(out);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(tmp, "out", "%05d.jpg"), "-i", rush, ...audio, "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: "inherit" });
    copyFileSync(file, `${out}.json`);
    console.log(`${out} (${duree.toFixed(1)} s, ${scenes.length} scènes)`);
  } finally {
    await browser.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}
void main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
