// Est-ce que ça se dit ? npx tsx scripts/dit.mts "pas de jus" "pas d'énergie"
// Le même contrôle que l'outil verifier_tournures du connecteur (lib/spoken-index.ts).
import { saidReport } from "../lib/spoken-index-server";

console.log(await saidReport(process.argv.slice(2)));
