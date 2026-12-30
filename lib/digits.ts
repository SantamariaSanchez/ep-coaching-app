// Les nombres s'écrivent en chiffres partout (Emmanuel, 24/12/2026 : « pas
// zéro mais 0, pas deux mais 2, pas cent mais 100 », et « un » reste « un »).
// Fichier pur : sert à l'enregistrement des scripts et aux vérifications.

const UNITS: Record<string, number> = { "zéro": 0, zero: 0, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16 };
const TENS: Record<string, number> = { vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 };
const WORD = "(?:un|une|z[ée]ro|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cents?|mille)";
const NUMBER = new RegExp(`(?<![\\p{L}\\p{N}'’-])${WORD}(?:(?:-et-|-| et (?=une?\\b|onze\\b)| )${WORD})*(?![\\p{L}\\p{N}-])`, "giu");

/** « neuf » veut aussi dire nouveau : seul, il ne compte que devant ce qui se compte. */
const COUNTED = /^\s+(?:ans?|mois|semaines?|jours?|heures?|minutes?|secondes?|fois|euros?|€|kilos?|kg|grammes?|sur|personnes?|filles?|femmes?|sur|pour cent|%|séries?|répétitions?|séances?|mille|cents?)(?!\p{L})/iu;
/** Un nom, pas un nombre. */
const NAME_BEFORE = /(?:coca|cola|pepsi|sprite|fanta|soda)\s+$/i;

/** Valeur d'une suite de mots, ou null si ce n'est pas un seul nombre (« deux trois jours »). */
function valueOf(words: string[]): number | null {
  let total = 0;
  let cur = 0;
  let last = Infinity;
  for (const w of words) {
    if (w === "mille") {
      if (total) return null;
      total = (cur || 1) * 1000;
      cur = 0;
      last = Infinity;
    } else if (w === "cent" || w === "cents") {
      if (cur > 9) return null;
      cur = (cur || 1) * 100;
      last = 100;
    } else if ((w === "vingt" || w === "vingts") && cur % 100 === 4 && last === 4) {
      cur += 76;
      last = 20;
    } else {
      const n = w === "un" || w === "une" ? 1 : UNITS[w] ?? TENS[w];
      if (n === undefined) return null;
      const teen = n >= 10 && n < 17;
      const base = cur % 100;
      if (last !== Infinity && last !== 100) {
        if (base < 20 && !(base === 10 && n >= 7 && n <= 9)) return null;
        if (n >= 20) return null;
        if (teen && base !== 60 && base !== 80) return null;
        if (base % 10 !== 0) {
          // « soixante-dix-sept », « quatre-vingt-dix-neuf » : dix puis l'unité.
          return null;
        }
      }
      cur += n;
      last = n;
    }
  }
  return total + cur;
}

// « 1 minute » se lit « une minute » : devant un nom, c'est un article, il reste
// en lettres (Emmanuel, 24/12/2026). Une fourchette (1 à 3), une taille (1 mètre
// 85) et une unité abrégée (1 kg) gardent leur chiffre.
const ONE_F = "minute|heure|série|séance|fois|seconde|seule|répétition|cuillère|félicitation|maison|version|canette|femme|fille|personne|semaine|variante|journée|année|chose|phrase|question|idée|photo|vidéo|assiette|main|machine|pomme|banane|jambe|page|étape|erreur|raison|copine|amie";
const ONE_M = "kilo|an|exercice|jour|mois|kiwi|objectif|seul|mètre|grand|légume|litre|équivalent|ajustement|féculent|cycle|cours|mouvement|repas|verre|soir|matin|muscle|chiffre|message|geste|carré|point|conseil|mec|gars|coach|programme|guide|test|euro|gramme|bras|œuf|yaourt|café";
const ONE = new RegExp(`(?<![\\p{L}\\p{N},.-]|(?:^|[^\\p{L}])(?:à|ou|semaine|jour|numéro|étape) )1 (?:(${ONE_F})|(${ONE_M}))(?![\\p{L}]|s(?!\\p{L})| \\d)`, "giu");
const oneInLetters = (text: string) => text.replace(ONE, (m, f: string | undefined, noun: string | undefined, at: number) => {
  const start = /(?:^|[.!?…]\s+|[«\n]\s*)$/.test(text.slice(0, at));
  const word = f ? "une" : "un";
  return `${start ? word[0].toUpperCase() + word.slice(1) : word} ${f ?? noun}`;
});

/** Remplace les nombres écrits en lettres par des chiffres. « un » et « une » seuls ne bougent pas. */
export function toDigits(text: string): string {
  const out = text.replace(NUMBER, (match, offset: number, whole: string) => {
    if (NAME_BEFORE.test(whole.slice(Math.max(0, offset - 10), offset))) return match;
    // On avance dans la suite en prenant à chaque fois le plus long nombre valide.
    const parts = match.split(/(-et-|\s+et\s+|-|\s+)/i);
    let result = "";
    let i = 0;
    while (i < parts.length) {
      let best = -1;
      let value = 0;
      for (let j = i; j < parts.length; j += 2) {
        const words = parts.slice(i, j + 1).filter((_, k) => k % 2 === 0).map((w) => w.toLowerCase());
        const v = valueOf(words);
        if (v !== null) { best = j; value = v; }
      }
      const word = parts[i].toLowerCase();
      if (best === i && (word === "un" || word === "une")) result += parts[i];
      else if (best === i && word === "neuf" && !(i + 1 < parts.length) && !COUNTED.test(whole.slice(offset + match.length))) result += parts[i];
      else if (best === -1) result += parts[i];
      else result += value >= 10_000 ? String(value).replace(/\B(?=(\d{3})+$)/g, " ") : String(value);
      const end = best === -1 ? i : best;
      if (end + 1 < parts.length) result += parts[end + 1];
      i = end + 2;
    }
    return result;
  });
  // « soixante-quatorze virgule deux » : 74,2.
  const decimal = out
    .replace(/(?<![\p{L}\p{N}])une?\s+virgule\s+(?=\d)/giu, "1,")
    .replace(/(\d)\s+virgule\s+(un|neuf|\d+)(?![\p{L}\p{N}])/giu, (_, a: string, b: string) => `${a},${{ un: "1", neuf: "9" }[b.toLowerCase()] ?? b}`);
  return oneInLetters(decimal.replace(/(\d)\s+pour\s+(?:cent|100)(?![\p{L}\p{N}])/giu, "$1 %"));
}

/** Vrai s'il reste un nombre écrit en lettres. */
export const hasSpelledNumber = (text: string): boolean => toDigits(text) !== text;

/** Tous les textes d'un objet passent en chiffres (arguments du connecteur, script lu en base). */
export function digitsIn<T>(value: T): T {
  if (typeof value === "string") return toDigits(value) as T;
  if (Array.isArray(value)) return value.map(digitsIn) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, digitsIn(v)])) as T;
  return value;
}
