// Preuve avant d'enregistrer un reel ou une vidéo YouTube (platform: "youtube") : les mêmes contrôles que le Studio, en local.
// Ce qui bloque : pas de fiche ni de leçon, un texte recopié d'une transcription, la durée, les points clés, un titre déjà pris.
// Le reste (mots, tournures, titre) est une remarque : on la lit, on décide.
// Usage : npx tsx scripts/check-reel.mts nouveaux.json [stock.json]
// Chaque fichier : [{ id, platform?, title, content, cta, titre_origine: { texte, lien }, source: { lien, lien_2, createur, lecon } }].
import fs from "node:fs";
import { aiTicsRefusal, findAiTics, findWeakHooks, weakHooksRefusal } from "../lib/ai-tics";
import { reelLengthRefusal } from "../lib/claude-writing-policy";
import { duplicateTitleRefusal, reelTitleRefusal, reelTitleSubjectRefusal } from "../lib/reel-title";
import { bulletsDriftRefusal, openingNote, sanitizeBullets } from "../lib/script-bullets";
import { cleanSource, sourceRefusal } from "../lib/script-source";
import { ACCOUNT_PHRASE } from "../lib/account-phrase";
import { copyRefusal, copyReport, unpackCopyIndex } from "../lib/copy-check";
import { cleanTitleOrigin, titleOriginRefusal } from "../lib/title-origin";
import { bodyRefusal, connectorRefusal, connectorStartShare, officialToneRefusal, reportedSourceRefusal, rhythmRefusal } from "../lib/script-repetition";
import { middleNote } from "../lib/script-middle";
import { inventedObjectionRefusal } from "../lib/invented-objection";
import { refusedWordRefusal } from "../lib/refused-words";
import { asNote } from "../lib/script-notes";
import { creatorWordNotes } from "../lib/creator-words";
import { unsaidWordsNote } from "../lib/spoken-index-server";

type Reel = { id: string; platform?: string; title: string; content: string; cta?: string | null; bullets?: unknown; pillar?: string | null; titre_origine?: unknown; source?: unknown };
const read = (path: string): Reel[] => JSON.parse(fs.readFileSync(path, "utf8"));

const [file, stockFile] = process.argv.slice(2);
if (!file) throw new Error("Donne un fichier : npx tsx scripts/check-reel.mts nouveaux.json [stock.json]");
const reels = read(file);
const stock = new Map((stockFile ? read(stockFile) : []).map((r) => [r.id, r]));
for (const r of reels) stock.set(r.id, { ...stock.get(r.id), ...r });

const spoken = (r: Reel) => `${r.content}\n${r.cta ?? ""}`;
const copies = unpackCopyIndex(fs.readFileSync("assets/empreintes.bin"));

let refused = 0;
for (const r of reels) {
  const platform = r.platform ?? "reel";
  const copy = copyReport(copies, r.content, [ACCOUNT_PHRASE]);
  const tics = findAiTics([r.title, spoken(r)].join("\n"));
  const weak = findWeakHooks(null, r.content);
  const problems = [
    sourceRefusal(platform, cleanSource(r.source), r.content),
    copyRefusal(copy),
    inventedObjectionRefusal(r.title, spoken(r)),
    refusedWordRefusal(r.title, spoken(r)),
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
    connectorRefusal(platform, r.content),
    officialToneRefusal(platform, spoken(r)),
    tics.length ? aiTicsRefusal(tics) : null,
    weak.length ? weakHooksRefusal(weak) : null,
    ...creatorWordNotes(spoken(r)),
    await unsaidWordsNote(spoken(r)),
    middleNote(platform, r.content),
    openingNote(platform, sanitizeBullets(r.bullets ?? stock.get(r.id)?.bullets)),
  ].map(asNote).filter(Boolean);
  if (problems.length) refused++;
  console.log(`${problems.length ? "NON" : "OK "} ${r.id.slice(0, 8)} ${r.title} (${r.content.trim().split(/\s+/).length} mots, ${Math.round(connectorStartShare(r.content) * 100)} % Et/Donc)`);
  console.log(`     ${Math.round(copy.share * 100)} % de phrases déjà dites par quelqu'un${copy.runs.length ? ` : ${copy.runs.map((x) => `« ${x} »`).join(" ")}` : ""}`);
  for (const p of problems) console.log("     BLOQUE :", String(p).replace(/\n/g, "\n     "));
  for (const p of remarks) console.log("     remarque :", String(p).replace(/\n/g, "\n     "));
}
console.log(`${reels.length - refused}/${reels.length} passent`);
process.exitCode = refused ? 1 : 0;
