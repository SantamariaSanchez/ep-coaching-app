// Preuve avant d'enregistrer un reel : les mêmes contrôles que le Studio, en local.
// Usage : npx tsx scripts/check-reel.mts nouveaux.json [stock.json]
// Chaque fichier : [{ id, title, content, cta }]. Le stock sert à repérer les phrases déjà utilisées ailleurs.
import fs from "node:fs";
import { aiTicsRefusal, findAiTics, findWeakHooks, weakHooksRefusal } from "../lib/ai-tics";
import { reelLengthRefusal } from "../lib/claude-writing-policy";
import { reelTitleRefusal, reelTitleSubjectRefusal } from "../lib/reel-title";
import { bulletsDriftRefusal, sanitizeBullets } from "../lib/script-bullets";
import { bodyRefusal, connectorRefusal, connectorStartShare, officialToneRefusal, rhythmRefusal, stampRefusal } from "../lib/script-repetition";

type Reel = { id: string; title: string; content: string; cta?: string | null; bullets?: unknown; pillar?: string | null };
const read = (path: string): Reel[] => JSON.parse(fs.readFileSync(path, "utf8"));

const [file, stockFile] = process.argv.slice(2);
if (!file) throw new Error("Donne un fichier : npx tsx scripts/check-reel.mts nouveaux.json [stock.json]");
const reels = read(file);
const stock = new Map((stockFile ? read(stockFile) : []).map((r) => [r.id, r]));
for (const r of reels) stock.set(r.id, { ...stock.get(r.id), ...r });

const spoken = (r: Reel) => `${r.content}\n${r.cta ?? ""}`;
let refused = 0;
for (const r of reels) {
  const others = [...stock.values()].filter((o) => o.id !== r.id).map(spoken);
  const tics = findAiTics([r.title, spoken(r)].join("\n"));
  const weak = findWeakHooks(null, r.content);
  const problems = [
    reelTitleRefusal(r.title),
    reelTitleSubjectRefusal(r.title),
    reelLengthRefusal("reel", r.content),
    bodyRefusal("reel", r.content),
    rhythmRefusal("reel", r.content),
    connectorRefusal("reel", r.content),
    officialToneRefusal("reel", spoken(r)),
    stampRefusal(spoken(r), others, "reel"),
    bulletsDriftRefusal(sanitizeBullets(stock.get(r.id)?.bullets), r.content),
    tics.length ? aiTicsRefusal(tics) : null,
    weak.length ? weakHooksRefusal(weak) : null,
  ].filter(Boolean);
  if (problems.length) refused++;
  console.log(`${problems.length ? "NON" : "OK "} ${r.id.slice(0, 8)} ${r.title} (${r.content.trim().split(/\s+/).length} mots, ${Math.round(connectorStartShare(r.content) * 100)} % Et/Donc)`);
  for (const p of problems) console.log("    ", String(p).replace(/\n/g, "\n     "));
}
console.log(`${reels.length - refused}/${reels.length} passent`);
process.exitCode = refused ? 1 : 0;
