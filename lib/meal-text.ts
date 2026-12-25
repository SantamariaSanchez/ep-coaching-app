// Noter un repas en une phrase, écrite ou dictée : « 2 œufs, 100 g de riz et
// un skyr ». Le texte est découpé, chaque morceau trouve son aliment dans la
// base et sa quantité (grammes, pièces, cuillères), sinon la quantité que la
// personne note d'habitude. Rien n'est enregistré sans qu'elle voie la liste.
// Fichier pur, testé dans lib/__tests__/meal-text.test.ts.

import { normalize, searchFoods, type SearchContext } from "@/lib/nutrition-engine";
import { pieceGrams, pieceWord, spoonGrams } from "@/lib/diet-day";
import type { Food } from "@/utils/nutrition";

export interface ParsedItem {
  /** Morceau de phrase d'origine. */
  text: string;
  food: Food | null;
  /** Autres aliments possibles, pour corriger en un tap. */
  options: Food[];
  grams: number;
  /** Vrai quand la quantité a été dite, faux quand c'est une supposition. */
  sure: boolean;
}

const NUMBERS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20,
  demi: 0.5, demie: 0.5, cent: 100, "deux cents": 200, "deux cent": 200, cinquante: 50,
};
const NUM = "(\\d+(?:[.,]\\d+)?|" + Object.keys(NUMBERS).sort((a, b) => b.length - a.length).join("|") + ")";
const LEAD = /^(?:alors|donc|puis|ensuite|et|avec|j ai|jai|mange|bu|pris|ce matin|ce midi|ce soir|hier|du|de la|de l|des|de|d|le|la|les|l|environ|a peu pres|genre|plus)\s+/;
const UNIT = /^(kg|kilos?|g|gr|grammes?|cl|ml|l|litres?|cuilleres? a soupe|cas|c a s|cuilleres? a cafe|cac|c a c|cuilleres?|tranches?|pots?|verres?|bols?|poignees?|portions?|parts?|boules?|assiettes?|carres?|doses?|scoops?)\s+(?:bombees?\s+)?(?:de la |de l |d |de |du |des )?/;
// Contenants courants, en grammes : repères de saisie, corrigeables à l'écran.
const CONTAINERS: [RegExp, number][] = [
  [/^verre/, 200],
  [/^bol/, 250],
  [/^poignee/, 30],
  [/^assiette/, 250],
  [/^(dose|scoop)/, 30],
  [/^carre/, 10],
  [/^part/, 110],
  [/^boule/, 50],
  [/^tranche/, 30],
  [/^pot/, 125],
];
const STOP = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "a", "au", "aux", "en", "et", "avec", "petit", "petite", "gros", "grosse", "grand", "grande"]);

// Mot seul → l'aliment que presque tout le monde veut dire (« riz » : le riz
// cuit, pas le riz au lait). Ce qu'elle mange déjà passe avant.
const USUAL: Record<string, string> = {
  riz: "Riz blanc (cuit)", pate: "Pâtes blanches (cuites)", poulet: "Poulet (blanc)", "blanc poulet": "Poulet (blanc)", "filet poulet": "Poulet (blanc)",
  oeuf: "Œuf entier", lait: "Lait demi-écrémé", pain: "Pain blanc", yaourt: "Yaourt nature 0%", thon: "Thon (en conserve, eau)", saumon: "Saumon (frais)",
  whey: "Whey protéine (nature)", avoine: "Flocons d'avoine", "flocon avoine": "Flocons d'avoine", huile: "Huile d'olive", steak: "Steak haché 5%",
  "steak hache": "Steak haché 5%", jambon: "Jambon blanc", "fromage blanc": "Fromage blanc 3%", "pomme terre": "Pomme de terre cuite", skyr: "Skyr nature",
};

const clean = (s: string) => normalize(s).replace(/[^a-z0-9.,%]+/g, " ").replace(/\s+/g, " ").trim();

function toNumber(raw: string): number {
  return NUMBERS[raw] ?? Number(raw.replace(",", "."));
}

/** Coupe la phrase en morceaux : virgules, retours, « et », « + », « puis ». Une virgule entre deux chiffres reste un décimal. */
export function splitMeal(text: string): string[] {
  return text
    .replace(/(\d),(\d)/g, "$1.$2")
    .split(/[,;\n+]|\.\s|\s+(?:et|puis|avec|ensuite)\s+/i)
    .map((s) => s.trim())
    .filter((s) => clean(s).length > 1);
}

/** Pluriels simples : « œufs » → « oeuf », la base est au singulier. */
function singular(words: string): string {
  return words.split(" ").filter((w) => !STOP.has(w)).map((w) => (w.length > 3 ? w.replace(/(eaux)$/, "eau").replace(/[sx]$/, "") : w)).join(" ");
}

function findFoods(foods: Food[], name: string, ctx: SearchContext): Food[] {
  const q = singular(name);
  if (!q) return [];
  const tries = [q];
  const usual = clean(USUAL[q] ?? "");
  const words = q.split(" ");
  // « poulet grillé maison » : si rien, on retire les mots de la fin.
  for (let i = words.length - 1; i > 0; i--) tries.push(words.slice(0, i).join(" "));
  for (const t of tries) {
    const found = searchFoods(foods, t, ctx, "tout", 40);
    if (!found.length) continue;
    // Le mot entier d'abord : « riz » ne doit pas donner « Galette de riz » avant « Riz ».
    const starts = (f: Food) => {
      const n = singular(clean(f.name));
      return n === t ? 0 : n.startsWith(t + " ") ? 1 : (` ${n} `).includes(` ${t} `) ? 2 : 3;
    };
    const known = (f: Food) => (ctx.planIds.has(f.id) || ctx.counts.has(f.id) ? 0 : usual && clean(f.name) === usual ? 0.5 : 1);
    const ranked = found.map((f, i) => ({ f, i, k: starts(f) })).sort((a, b) => Math.min(a.k, 2) + known(a.f) - (Math.min(b.k, 2) + known(b.f)) || a.k - b.k || a.i - b.i);
    return ranked.filter((x) => x.k < 3 || ranked.every((y) => y.k === 3)).map((x) => x.f).slice(0, 6);
  }
  return [];
}

export function parseMeal(text: string, foods: Food[], ctx: SearchContext, defaultGrams: (f: Food) => number): ParsedItem[] {
  return splitMeal(text).map((piece) => {
    let s = clean(piece);
    for (let prev = ""; prev !== s; ) {
      prev = s;
      s = s.replace(LEAD, "");
    }
    let qty: number | null = null;
    let unit: string | null = null;
    const head = s.match(new RegExp(`^${NUM}\\s*(.*)$`));
    if (head) {
      const rest = head[2];
      const glued = /^\d/.test(head[1]) || s[head[1].length] === " ";
      if (glued && rest) {
        qty = toNumber(head[1]);
        s = rest;
        if (/^demie?\s/.test(s)) {
          qty = 0.5;
          s = s.replace(/^demie?\s+/, "");
        }
      }
    }
    if (qty != null) {
      const u = s.match(UNIT);
      if (u) {
        unit = u[1];
        s = s.slice(u[0].length);
      }
      s = s.replace(/^(?:de la|de l|d|de|du|des)\s+/, "");
    } else {
      // « riz 150 g » : la quantité à la fin.
      const tail = s.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*(g|gr|grammes?|kg|ml|cl)?$/);
      if (tail) {
        s = tail[1];
        qty = toNumber(tail[2]);
        unit = tail[3] ?? "g";
      }
    }
    const options = findFoods(foods, s, ctx);
    const food = options[0] ?? null;
    if (!food) return { text: piece, food: null, options: [], grams: 0, sure: false };

    let grams: number | null = null;
    if (qty != null) {
      if (unit && /^(g|gr|gramme|ml)/.test(unit)) grams = qty;
      else if (unit && /^(kg|kilo|l$|litre)/.test(unit)) grams = qty * 1000;
      else if (unit === "cl") grams = qty * 10;
      else if (unit && /^(cuilleres? a cafe|cac|c a c)/.test(unit)) grams = (qty * (spoonGrams(food) ?? 15)) / 3;
      else if (unit && /^(cuillere|cas|c a s)/.test(unit)) grams = qty * (spoonGrams(food) ?? 15);
      else {
        const piece1 = pieceGrams(food);
        // Un bol de ramen est un ramen ; un bol de skyr reste un bol.
        const own = piece1 && unit && (/^(tranche|pot|carre|part|portion|boule)/.test(unit) || unit.replace(/s$/, "") === pieceWord(food));
        const container = unit && !own ? CONTAINERS.find(([re]) => re.test(unit!)) : undefined;
        if (/^part/.test(unit ?? "") && /^pizza/.test(clean(food.name))) grams = qty * 60;
        else if (container) grams = qty * container[1];
        else {
          // « 150 poulet » sans unité : au-delà de 20, ce sont des grammes.
          grams = qty > 20 ? qty : piece1 ? qty * piece1 : qty * defaultGrams(food);
        }
      }
    }
    const sure = grams != null;
    return { text: piece, food, options, grams: Math.max(1, Math.round(grams ?? defaultGrams(food))), sure };
  });
}
