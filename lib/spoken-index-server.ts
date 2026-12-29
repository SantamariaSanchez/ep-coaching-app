import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ACCOUNT_PHRASE } from "@/lib/account-phrase";
import { copyRefusal, copyReport, unpackCopyIndex } from "@/lib/copy-check";
import { frNumber } from "@/lib/fr-number";
import { saidLevel, unpackSpokenIndex, unsaidWords, type Bloom, type SpokenIndex } from "@/lib/spoken-index";

// Lu une seule fois, à la première demande : 2 Mo qui ne partent jamais dans le navigateur.
let loaded: Promise<SpokenIndex> | null = null;
const spokenIndex = () => (loaded ??= readFile(join(process.cwd(), "assets/tournures.bin")).then(unpackSpokenIndex).catch((e) => { loaded = null; throw e; }));

/** Remarque sur les mots d'un script que personne ne dit dans les transcriptions. Jamais un refus, jamais une panne. */
export async function unsaidWordsNote(text: string | null | undefined, source?: string | null): Promise<string | null> {
  if (!text?.trim()) return null;
  try {
    const words = unsaidWords(await spokenIndex(), text, source);
    if (!words.length) return null;
    return `Jamais dit dans les transcriptions : ${words.slice(0, 12).map((w) => `« ${w} »`).join(", ")}. À remplacer par ce qu'ils disent, sauf un aliment, une machine ou un nom. Teste aussi tes tournures avec verifier_tournures (« pas de jus » : jamais, « pas d'énergie » : souvent).`;
  } catch { return null; }
}

/** Réponse de l'outil verifier_tournures. */
export async function saidReport(expressions: string[]): Promise<string> {
  const index = await spokenIndex();
  const label = { souvent: "ça se dit (3 fois ou plus)", rare: "presque jamais (1 ou 2 fois) : à changer", jamais: "JAMAIS DIT : à supprimer ou à remplacer" } as const;
  return [
    `Sur ${frNumber(index.transcriptions)} transcriptions (${frNumber(index.words)} mots), conjugaisons et accords confondus :`,
    ...expressions.map((e) => `- « ${e} » : ${label[saidLevel(index, e)]}`),
    "Au-delà de 3 mots, chaque bout de 3 mots est vérifié, pas la phrase entière : teste l'image ou l'expression seule. Une phrase nouvelle faite de mots ordinaires n'est pas une faute.",
  ].join("\n");
}

let copies: Promise<Bloom> | null = null;
const copyIndex = () => (copies ??= readFile(join(process.cwd(), "assets/empreintes.bin")).then(unpackCopyIndex).catch((e) => { copies = null; throw e; }));

/** Refus d'un texte recopié d'une transcription. Les empreintes illisibles n'arrêtent jamais l'écriture. */
export async function copiedTextRefusal(text: string | null | undefined): Promise<string | null> {
  if (!text?.trim()) return null;
  try {
    return copyRefusal(copyReport(await copyIndex(), text, [ACCOUNT_PHRASE]));
  } catch { return null; }
}
