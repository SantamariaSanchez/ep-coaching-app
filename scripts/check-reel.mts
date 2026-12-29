// Preuve avant d'enregistrer un reel ou une vidéo YouTube (platform: "youtube") : les mêmes contrôles que le Studio, en local.
// Ce qui bloque : la transcription d'origine, les citations, la durée, les points clés, un titre déjà pris.
// Le reste (mots, tournures, titre) est une remarque : on la lit, on décide.
// Usage : npx tsx scripts/check-reel.mts nouveaux.json [stock.json]
// Chaque fichier : [{ id, platform?, title, content, cta, titre_origine: { texte, lien }, source: { lien, createur, passages, fichier } }].
// source.fichier : la transcription entière, copiée de Notion dans un fichier texte (les 2 à la suite quand il y a un lien_2). Chaque
// passage doit s'y trouver mot pour mot, c'est la seule preuve qu'il n'est pas inventé. Le stock sert à repérer les phrases déjà utilisées ailleurs.
import fs from "node:fs";
import { aiTicsRefusal, findAiTics, findWeakHooks, weakHooksRefusal } from "../lib/ai-tics";
import { reelLengthRefusal } from "../lib/claude-writing-policy";
import { duplicateTitleRefusal, reelTitleRefusal, reelTitleSubjectRefusal } from "../lib/reel-title";
import { bulletsDriftRefusal, openingNote, sanitizeBullets } from "../lib/script-bullets";
import { cleanSource, flatWords, ownSentences, sourceRefusal, swappedQuotes } from "../lib/script-source";
import { reelSeriesOf } from "../lib/reel-series";
import { cleanTitleOrigin, titleOriginRefusal } from "../lib/title-origin";
import { bodyRefusal, connectorRefusal, connectorStartShare, officialToneRefusal, reportedSourceRefusal, rhythmRefusal } from "../lib/script-repetition";
import { middleNote } from "../lib/script-middle";
import { asNote } from "../lib/script-notes";
import { creatorWordNotes } from "../lib/creator-words";
import { unsaidWordsNote } from "../lib/spoken-index-server";

type Reel = { id: string; platform?: string; title: string; content: string; cta?: string | null; bullets?: unknown; pillar?: string | null; titre_origine?: unknown; source?: { fichier?: string } & Record<string, unknown> };
const read = (path: string): Reel[] => JSON.parse(fs.readFileSync(path, "utf8"));

const [file, stockFile] = process.argv.slice(2);
if (!file) throw new Error("Donne un fichier : npx tsx scripts/check-reel.mts nouveaux.json [stock.json]");
const reels = read(file);
const stock = new Map((stockFile ? read(stockFile) : []).map((r) => [r.id, r]));
for (const r of reels) stock.set(r.id, { ...stock.get(r.id), ...r });

const spoken = (r: Reel) => `${r.content}\n${r.cta ?? ""}`;
function quoteRefusal(r: Reel): string | null {
  const passages = cleanSource(r.source)?.passages ?? [];
  if (!r.source?.fichier) return "source.fichier manque : copie la transcription entière dans un fichier texte, pour vérifier les citations.";
  const full = flatWords(fs.readFileSync(r.source.fichier, "utf8"));
  const missing = passages.filter((p) => !full.includes(flatWords(p)));
  return missing.length ? `Citation absente de la transcription : ${missing.map((p) => `« ${p} »`).join(", ")}` : null;
}

let refused = 0;
for (const r of reels) {
  const platform = r.platform ?? "reel";
  const said = cleanSource(r.source)?.passages.join("\n") ?? "";
  const tics = findAiTics([r.title, spoken(r)].join("\n"), said);
  const weak = findWeakHooks(null, r.content);
  const problems = [
    sourceRefusal(platform, cleanSource(r.source), r.content, reelSeriesOf(stock.get(r.id)?.pillar)?.id === "histoire_vraie"),
    quoteRefusal(r),
    duplicateTitleRefusal(r.title, [...stock.values()].filter((o) => o.id !== r.id).map((o) => o.title)),
    reelLengthRefusal(platform, r.content),
    platform === "reel" ? bulletsDriftRefusal(sanitizeBullets(stock.get(r.id)?.bullets), r.content) : null,
  ].filter(Boolean);
  const remarks = [
    platform === "reel" ? reelTitleRefusal(r.title) ?? reelTitleSubjectRefusal(r.title) : null,
    titleOriginRefusal(platform, r.title, cleanTitleOrigin(r.titre_origine)),
    bodyRefusal(platform, r.content),
    reportedSourceRefusal(platform, r.content),
    rhythmRefusal(platform, r.content),
    connectorRefusal(platform, r.content, said),
    officialToneRefusal(platform, spoken(r)),
    tics.length ? aiTicsRefusal(tics) : null,
    weak.length ? weakHooksRefusal(weak) : null,
    ...creatorWordNotes(spoken(r), said),
    await unsaidWordsNote(spoken(r), r.source?.fichier ? fs.readFileSync(r.source.fichier, "utf8") : said),
    middleNote(platform, r.content),
    openingNote(platform, sanitizeBullets(r.bullets ?? stock.get(r.id)?.bullets)),
  ].map(asNote).filter(Boolean);
  if (problems.length) refused++;
  console.log(`${problems.length ? "NON" : "OK "} ${r.id.slice(0, 8)} ${r.title} (${r.content.trim().split(/\s+/).length} mots, ${Math.round(connectorStartShare(r.content) * 100)} % Et/Donc)`);
  // Comparé à la transcription entière, pas aux seuls passages cités : ce qui reste est vraiment à nous.
  // Un podcast contient presque tous les mots du français : là, seulement les passages cités.
  if (r.source?.fichier) {
    const whole = fs.readFileSync(r.source.fichier, "utf8");
    const long = platform !== "youtube" && whole.split(/\s+/).length > 2500;
    const own = ownSentences(long ? (r.source.passages as string[]) : [whole], r.content);
    console.log(`     ${Math.round(own.share * 100)} % des mots ne sont pas dans ${long ? "les passages cités" : "la transcription"}${own.share > 0.35 ? ", relis ces phrases d'abord" : ""} :`);
    for (const line of own.sentences) console.log(`       · ${line}`);
    for (const [first, second] of swappedQuotes(whole, r.content)) remarks.push(`Dans la transcription, « ${second} » vient avant « ${first} ». Remets l'ordre, ou relis qui parle à qui.`);
  }
  for (const p of problems) console.log("     BLOQUE :", String(p).replace(/\n/g, "\n     "));
  for (const p of remarks) console.log("     remarque :", String(p).replace(/\n/g, "\n     "));
}
console.log(`${reels.length - refused}/${reels.length} passent`);
process.exitCode = refused ? 1 : 0;
