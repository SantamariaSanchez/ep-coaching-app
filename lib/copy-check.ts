// Est-ce que ce script recopie quelqu'un ?
//
// Emmanuel, 29/12/2026 : « c'est pas les transcriptions qui donnent des scripts, et
// faut pas reprendre exactement les mêmes phrases ». Jusque-là le Studio faisait
// l'inverse : il refusait un texte qui gardait moins de 40 % des tournures de sa
// source. Résultat mesuré le même soir : la moitié des reels à tourner recopiaient
// des phrases entières. Repère : un texte écrit sans transcription en a 3 % (10 au pire).
//
// `assets/empreintes.bin` ne contient aucune phrase : seulement les empreintes
// (filtre de Bloom, comme lib/spoken-index.ts) des suites de 7 mots dites dans les
// transcriptions, conjugaisons et personnes confondues : passer de « je » à « tu »
// ne suffit pas à en faire une phrase à soi. Fichier pur, testé.

import { bloomHas, bloomOf, spokenStem, spokenWords, type Bloom } from "./spoken-index";

/** Longueur d'une empreinte : en dessous, deux personnes disent la même chose par hasard. */
const GRAM = 7;
/** Une empreinte seule peut être un hasard (1 sur 100) : il en faut 2 qui se suivent. */
const MIN_RUN = GRAM + 1;
/** Un passage recopié d'un trait. */
export const COPY_MAX_RUN = 13;
/** Part du texte faite de suites déjà dites par quelqu'un. */
export const COPY_MAX_SHARE = 0.12;

export type CopyReport = { share: number; runs: string[]; longest: number };

const stems = (text: string) => spokenWords(text).map(spokenStem);
const grams = (list: string[]) => Array.from({ length: Math.max(0, list.length - GRAM + 1) }, (_, i) => list.slice(i, i + GRAM).join(" "));

export const buildCopyIndex = (texts: string[]): Bloom => bloomOf([...new Set(texts.flatMap((t) => grams(stems(t))))]);

export function packCopyIndex(bloom: Bloom): Uint8Array {
  const out = new Uint8Array(8 + bloom.bits.length);
  out.set(new Uint8Array(new Uint32Array([bloom.size, bloom.hashes]).buffer), 0);
  out.set(bloom.bits, 8);
  return out;
}

export function unpackCopyIndex(file: Uint8Array): Bloom {
  const head = new DataView(file.buffer, file.byteOffset, 8);
  return { size: head.getUint32(0, true), hashes: head.getUint32(4, true), bits: file.subarray(8) };
}

/** Les phrases du compte se redisent partout exprès : elles ne comptent pas. */
export function copyReport(index: Bloom, text: string, ours: string[] = []): CopyReport {
  const plain = ours.reduce((t, line) => t.replaceAll(line, "\n"), text);
  const words = spokenWords(plain);
  const taken = new Array<boolean>(words.length).fill(false);
  grams(words.map(spokenStem)).forEach((g, i) => { if (bloomHas(index, g)) taken.fill(true, i, i + GRAM); });
  const runs: string[][] = [];
  let run: string[] = [];
  for (let i = 0; i <= words.length; i++) {
    if (taken[i]) { run.push(words[i]); continue; }
    if (run.length >= MIN_RUN) runs.push(run);
    run = [];
  }
  runs.sort((a, b) => b.length - a.length);
  const copied = runs.reduce((n, r) => n + r.length, 0);
  return { share: words.length ? copied / words.length : 0, runs: runs.map((r) => r.join(" ")), longest: runs[0]?.length ?? 0 };
}

/** Refus quand le texte est la vidéo de quelqu'un d'autre avec 3 mots changés. */
export function copyRefusal(report: CopyReport): string | null {
  if (report.longest <= COPY_MAX_RUN && report.share <= COPY_MAX_SHARE) return null;
  return `Refusé : ${Math.round(report.share * 100)} % du texte reprend des phrases déjà dites par un créateur (le plus long : ${report.longest} mots d'affilée). Garde la matière (l'argument, l'exemple, l'ordre) et redis-la comme Emmanuel la dirait, avec ce qu'il en pense. N'invente pas une image à la place. À réécrire : ${report.runs.slice(0, 6).map((r) => `« ${r} »`).join(" ")} Rien n'a été enregistré.`;
}
