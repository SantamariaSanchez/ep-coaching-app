// Refait assets/tournures.bin (lib/spoken-index.ts) à partir des transcriptions.
// Usage : npx tsx scripts/build-spoken-index.mts transcriptions.json
// transcriptions.json : ["texte entier de la fiche 1", "texte de la fiche 2", ...], en français, gardé hors du dépôt.
// Le dépôt est public : aucune transcription n'y entre, seulement les empreintes.
import fs from "node:fs";
import { buildSpokenIndex, packSpokenIndex, saidLevel, unpackSpokenIndex } from "../lib/spoken-index";

const [file] = process.argv.slice(2);
if (!file) throw new Error("Donne le fichier : npx tsx scripts/build-spoken-index.mts transcriptions.json");
const packed = packSpokenIndex(buildSpokenIndex(JSON.parse(fs.readFileSync(file, "utf8")) as string[]));
fs.writeFileSync("assets/tournures.bin", packed);
const index = unpackSpokenIndex(packed);
console.log(`${index.transcriptions} transcriptions, ${index.words} mots, ${Math.round(packed.length / 1024)} Ko`);
for (const e of ["pas de jus", "suis fatigué", "pas d'énergie"]) console.log(`« ${e} » : ${saidLevel(index, e)}`);
