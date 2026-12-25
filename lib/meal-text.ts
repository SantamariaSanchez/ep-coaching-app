// Noter un repas en une phrase, écrite ou dictée : « 2 œufs, 100 g de riz et
// un skyr ». Le texte est découpé, chaque morceau trouve son aliment dans la
// base et sa quantité (grammes, pièces, cuillères), sinon la quantité que la
// personne note d'habitude. Rien n'est enregistré sans qu'elle voie la liste.
// Fichier pur, testé dans lib/__tests__/meal-text.test.ts.

import { foodFamily, normalize, searchFoods, type SearchContext } from "@/lib/nutrition-engine";
import { pieceGrams, pieceWord, spoonGrams } from "@/lib/diet-day";
import { DISHES } from "@/lib/meal-dishes";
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
  /** Le plat écrit (« mafé »), quand il a été ouvert en plusieurs aliments. */
  dish?: string;
}

const NUMBERS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20,
  demi: 0.5, demie: 0.5, cent: 100, "deux cents": 200, "deux cent": 200, cinquante: 50,
};
const NUM = "(\\d+(?:[.,]\\d+)?|" + Object.keys(NUMBERS).sort((a, b) => b.length - a.length).join("|") + ")";
const LEAD = /^(?:alors|donc|puis|ensuite|et|avec|j ai|jai|mange|bu|pris|ce matin|ce midi|ce soir|hier|du|de la|de l|des|de|d|le|la|les|l|ma|mon|mes|environ|a peu pres|genre|plus)\s+/;
const UNIT = /^(kg|kilos?|g|gr|grammes?|cl|ml|l|litres?|cuilleres? a soupe|cas|c a s|cuilleres? a cafe|cac|c a c|cuilleres?|tranches?|pots?|verres?|bols?|poignees?|portions?|parts?|boules?|assiettes?|carres?|doses?|scoops?|canettes?|pintes?|tasses?|mugs?|shakers?|bouteilles?|morceaux?|bouts?|gousses?|boites?|paquets?|sachets?|barquettes?)\s+(?:bombees?\s+)?(?:de la |de l |d |de |du |des )?/;
/** Ce que pèse un contenant selon ce qu'il y a dedans : repères de saisie, corrigeables à l'écran. null : on garde la portion courante. */
function containerGrams(unit: string, food: Food): number | null {
  const n = clean(food.name);
  const kcal = food.calories_per_100;
  const fam = foodFamily(food);
  const cheese = fam === "laitier" && kcal > 200;
  const cured = /charcuterie/.test(normalize(food.category ?? "")) || /jambon (cru|sec|de)|coppa|saucisson|salami/.test(n);
  if (/^verre/.test(unit)) return /^(vin|champagne|porto)/.test(n) ? 125 : /^(whisky|vodka|gin|rhum|tequila|pastis|liqueur)/.test(n) ? 40 : 200;
  if (/^bol/.test(unit)) return fam === "feculent" && kcal > 300 ? 50 : 250;
  if (/^poignee/.test(unit)) return 30;
  if (/^assiette/.test(unit)) return cheese || cured ? 80 : fam === "legume" && kcal < 25 ? 100 : 250;
  if (/^(dose|scoop)/.test(unit)) return 30;
  if (/^carre/.test(unit)) return 10;
  if (/^part/.test(unit)) return cheese ? 30 : 110;
  if (/^(morceau|bout)/.test(unit)) return cheese ? 30 : null;
  if (/^boule/.test(unit)) return 50;
  if (/^tranche/.test(unit)) return cheese ? 25 : /saumon fume/.test(n) ? 40 : cured ? 15 : fam === "proteine" ? 60 : 30;
  if (/^pot/.test(unit)) return 125;
  if (/^canette/.test(unit)) return 330;
  if (/^pinte/.test(unit)) return 500;
  if (/^(tasse|mug)/.test(unit)) return 200;
  if (/^shaker/.test(unit)) return fam === "poudre" ? 30 : 300;
  if (/^bouteille/.test(unit)) return /^(vin|champagne)/.test(n) ? 750 : 500;
  if (/^gousse/.test(unit)) return 5;
  if (/^boite/.test(unit)) return fam === "proteine" ? 100 : 250;
  return null;
}
const STOP = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "a", "au", "aux", "en", "et", "avec", "petit", "petite", "gros", "grosse", "grand", "grande"]);

// Mot seul → l'aliment que presque tout le monde veut dire (« riz » : le riz
// cuit, pas le riz au lait). Ce qu'elle mange déjà passe avant.
const USUAL: Record<string, string> = {
  riz: "Riz blanc (cuit)", pate: "Pâtes blanches (cuites)", poulet: "Poulet (blanc)", "blanc poulet": "Poulet (blanc)", "filet poulet": "Poulet (blanc)",
  oeuf: "Œuf entier", lait: "Lait demi-écrémé", pain: "Pain blanc", yaourt: "Yaourt nature 0%", thon: "Thon (en conserve, eau)", saumon: "Saumon (frais)",
  whey: "Whey protéine (nature)", avoine: "Flocons d'avoine", "flocon avoine": "Flocons d'avoine", huile: "Huile d'olive", steak: "Steak haché 5%",
  "steak hache": "Steak haché 5%", jambon: "Jambon blanc", "fromage blanc": "Fromage blanc 3%", "pomme terre": "Pomme de terre cuite", skyr: "Skyr nature",
};

// Mot courant → l'aliment de la base, quand la recherche ne peut pas le deviner.
const ALIAS: Record<string, string> = {
  coca: "Soda cola", "coca cola": "Soda cola", pepsi: "Soda cola", soda: "Soda cola", "coca zero": "Soda cola zéro", "coca light": "Soda cola zéro", "coca cola zero": "Soda cola zéro", "pepsi max": "Soda cola zéro",
  fanta: "Soda orange (Fanta)", orangina: "Soda orange (Fanta)", redbull: "Boisson énergisante", "red bull": "Boisson énergisante", monster: "Boisson énergisante", "ice tea": "Thé glacé sucré", eau: "Eau gazeuse", "eau plate": "Eau gazeuse",
  nutella: "Pâte à tartiner chocolat-noisette", "pate tartiner": "Pâte à tartiner chocolat-noisette", puree: "Purée de pomme de terre (maison)", patate: "Pomme de terre cuite", cereale: "Céréales muesli complètes",
  fromage: "Emmental", gruyere: "Gruyère râpé", viande: "Steak haché 5%", boeuf: "Steak haché 5%", poisson: "Cabillaud cuit", charcuterie: "Jambon cru", frite: "Frites fast food", nouille: "Nouilles udon cuites", maki: "Sushi saumon",
  couscous: "Couscous royal (plat complet)", cafe: "Café noir", "cafe lait": "Café avec lait", "cafe creme": "Café avec lait", the: "Thé (sans sucre)", infusion: "Tisane / infusion", jus: "Jus d'orange", "jus fruit": "Jus d'orange", vin: "Vin rouge",
  chocolat: "Chocolat au lait", compote: "Compote de pomme sans sucre", glace: "Glace vanille", gateau: "Fondant au chocolat", "gateau chocolat": "Fondant au chocolat", biscuit: "Biscuits sablés", "petit beurre": "Biscuits sablés", oreo: "Biscuits sablés",
  kinder: "Barres de céréales type Kinder", "kinder bueno": "Barres de céréales type Kinder", snicker: "Barres de céréales type Kinder", twix: "Barres de céréales type Kinder", "pop corn": "Popcorn (nature)", toast: "Pain de mie", pinte: "Bière (5%)", "barre chocolatee": "Barres de céréales type Kinder", "barre chocolat": "Barres de céréales type Kinder", "puree patate douce": "Patate douce cuite", "puree cacahuete": "Beurre de cacahuète",
  tartine: "Baguette tradition", shaker: "Whey protéine (nature)", "shaker whey": "Whey protéine (nature)", "shaker proteine": "Whey protéine (nature)", shake: "Whey protéine (nature)", proteine: "Whey protéine (nature)",
  "steak soja": "Burger végétal (steak végétal)", "steak vege": "Burger végétal (steak végétal)", "steak vegan": "Burger végétal (steak végétal)", "steak vegetal": "Burger végétal (steak végétal)", "steak vegetarien": "Burger végétal (steak végétal)",
  nugget: "Nuggets de poulet", cacahuete: "Cacahuètes grillées salées", "beurre cacahuete": "Beurre de cacahuète", sucre: "Sucre blanc", euf: "Œuf entier", "yaourt grec": "Yaourt grec nature",
};
// Ces mots ne veulent rien dire tout seuls : « soupe de lentilles » n'est pas un ramen.
const HEADS = new Set(["soupe", "veloute", "curry", "salade", "sauce", "jus", "puree", "lait", "beurre", "huile", "creme", "galette", "tarte", "farine", "gateau", "barre", "boisson", "menu", "graine", "sirop", "steak"]);
const PREP = new Set(["chaud", "chaude", "froid", "froide", "maison", "frai", "fraiche", "nature", "bio", "grille", "grillee", "cuit", "cuite", "cru", "crue", "sec", "seche", "roti", "rotie", "vapeur", "poele", "poelee", "four", "mur", "mure"]);
// Morceaux de viande ou de poisson : « aiguillettes de poulet » est du poulet.
const CUTS = new Set(["aiguillette", "filet", "emince", "pave", "escalope", "blanc", "haut", "cuisse", "morceau", "brochette", "do"]);
const NEVER_DROP = /^(vegan|vege|vegetal|vegetale|vegetarien|vegetarienne|soja|san|zero|light)$/;

const clean = (s: string) => normalize(s).replace(/[^a-z0-9.,%]+/g, " ").replace(/\s+/g, " ").trim();

function toNumber(raw: string): number {
  return NUMBERS[raw] ?? Number(raw.replace(",", "."));
}

/** Une liste ou une quantité (« 2 œufs et du riz »), ou un plat à ouvrir (« mafé ») : on lit la phrase au lieu de chercher un nom. */
export function isMealSentence(q: string): boolean {
  if (/\d|[,;\n+]|\s(et|avec|puis)\s|^\s*(une?|deux|trois|quatre|cinq|six|demie?)\s/i.test(q)) return true;
  const words = singular(clean(q));
  return dishes.some((d) => d.words === words && d.parts.length > 1);
}

/** Coupe la phrase en morceaux : virgules, retours, « et », « + », « puis ». Une virgule entre deux chiffres reste un décimal. */
export function splitMeal(text: string): string[] {
  return text
    .replace(/(\d),(\d)/g, "$1.$2")
    // « tartine de beurre » : du pain, et du beurre.
    .replace(/\btartines? (?:de |du |d['’]|au |à la |a la |à l['’]?)/gi, "tartine, ")
    .replace(/^.*$/gm, (line) => {
      // « 200g skyr 30g whey 1 banane » : sans virgule, chaque quantité ouvre un aliment (ou le ferme, « riz 150 g poulet 100 g »).
      if (/[,;+]/.test(line) || (line.match(/(?:^|\s)\d+(?:\.\d+)?\s*(?:g|gr|ml|cl|kg)?(?=\s|$)/gi) ?? []).length < 2) return line;
      return /^\s*\d/.test(line)
        ? line.replace(/([\p{L})%])\s+(?=\d+(?:\.\d+)?\s*(?:g|gr|ml|cl|kg)?\s+\p{L})/giu, "$1, ")
        : line.replace(/(\d\s*(?:g|gr|ml|cl|kg))\s+(?=\p{L})/giu, "$1, ");
    })
    .split(/[,;\n+]|\.\s|\s+(?:et|puis|avec|ensuite)\s+/i)
    .map((s) => s.trim())
    .filter((s) => clean(s).length > 1);
}

/** Pluriels simples : « œufs » → « oeuf », la base est au singulier. */
function singular(words: string): string {
  const one = words.split(" ").map((w) => (w.length > 3 ? w.replace(/(eaux)$/, "eau").replace(/[sx]$/, "") : w));
  // « petit » s'enlève, sauf quand c'est le nom : petit-suisse, petits pois.
  return one.filter((w, i) => !STOP.has(w) || (w === "petit" && /^(suisse|poi|beurre)$/.test(one[i + 1] ?? ""))).join(" ");
}

const byName = (foods: Food[], name: string) => foods.find((f) => clean(f.name) === clean(name));
const dishes = DISHES.map((d) => ({ ...d, words: singular(d.words) }));

/** Une faute de frappe, pas un autre mot : même première lettre, 1 lettre d'écart (2 sur un mot long). */
function typo(a: string, b: string): boolean {
  if (a[0] !== b[0] || a.length < 5) return false;
  const max = a.length >= 8 ? 2 : 1;
  if (Math.abs(a.length - b.length) > max) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= max;
}

function findFoods(foods: Food[], name: string, ctx: SearchContext): Food[] {
  const q = singular(name);
  if (!q) return [];
  const words = q.split(" ");
  const bare = words.filter((w) => !PREP.has(w));
  const tries = [q];
  const plain = bare.join(" ");
  // « pâtes crues » : des pâtes, pas une pâte brisée crue.
  const rawWord = words.some((w) => /^(crue?|sec|seche)$/.test(w));
  if (bare.length && bare.length < words.length) { if (rawWord && (USUAL[plain] || ALIAS[plain])) tries.unshift(plain); else tries.push(plain); }
  if (words.length > 1 && CUTS.has(words[0])) tries.push(words.slice(1).join(" "));
  // « poulet grillé maison » : si rien, on retire les mots de la fin.
  if (!HEADS.has(words[0])) for (let i = words.length - 1; i > 0 && !NEVER_DROP.test(words[i]); i--) tries.push(words.slice(0, i).join(" "));
  for (const t of tries) {
    const usual = clean(USUAL[t] ?? "");
    const alias = ALIAS[t] && byName(foods, ALIAS[t]);
    const direct = alias ? [alias] : [];
    const names = new Map<string, string[]>();
    const found = searchFoods(foods, t, ctx, "tout", 60).filter((f) => {
      const w = singular(clean(f.name)).split(" ");
      names.set(f.id, w);
      if (words.length > 1 && HEADS.has(words[0]) && !w[0].startsWith(words[0])) return false;
      return t.split(" ").every((x) => w.some((y) => (x.length > 2 ? y.startsWith(x) : y === x) || typo(x, y)));
    }).slice(0, 40);
    if (!found.length) { if (alias) return direct; continue; }
    // Le mot entier d'abord : « riz » ne doit pas donner « Galette de riz » avant « Riz ».
    const starts = (f: Food) => {
      const n = names.get(f.id)!.join(" ");
      return n === t ? 0 : n.startsWith(t + " ") ? 1 : (` ${n} `).includes(` ${t} `) ? 2 : 3;
    };
    const mine = (f: Food) => ctx.planIds.has(f.id) || ctx.counts.has(f.id);
    const known = (f: Food) => (mine(f) ? 0 : usual && clean(f.name) === usual ? 0.5 : 1);
    const ranked = found.map((f, i) => ({ f, i, k: starts(f) })).sort((a, b) => Math.min(a.k, 2) + known(a.f) - (Math.min(b.k, 2) + known(b.f)) || a.k - b.k || a.i - b.i);
    const list = ranked.filter((x) => x.k < 3 || ranked.every((y) => y.k === 3)).map((x) => x.f);
    // Ce qu'elle mange déjà passe avant l'aliment courant.
    return [...new Set(list.length && mine(list[0]) ? [list[0], ...direct, ...list] : [...direct, ...list])].slice(0, 6);
  }
  return [];
}

export function parseMeal(text: string, foods: Food[], ctx: SearchContext, defaultGrams: (f: Food) => number, fits?: (f: Food) => boolean): ParsedItem[] {
  const pieces = splitMeal(text);
  const items = pieces.flatMap((piece): ParsedItem[] => {
    let s = clean(piece);
    for (let prev = ""; prev !== s; ) {
      prev = s;
      s = s.replace(LEAD, "").replace(/ (?:ce|du|de) (?:midi|soir|matin)$/, "");
    }
    let qty: number | null = null;
    let unit: string | null = null;
    const head = s.match(new RegExp(`^${NUM}\\s*(.*)$`));
    if (head) {
      const rest = head[2];
      const glued = /^\d/.test(head[1]) || s[head[1].length] === " ";
      if (glued && rest) {
        qty = toNumber(head[1]);
        s = rest.replace(/^x\s+/, "");
        if (/^demie?\s/.test(s)) {
          qty = 0.5;
          s = s.replace(/^demie?\s+/, "");
        }
      }
    }
    // « tranche de brie », « canette de coca » : une seule.
    if (qty == null && UNIT.test(s) && !/^(l|g|gr|kg|ml|cl|cas|cac) /.test(s)) qty = 1;
    if (qty != null) {
      const u = s.match(UNIT);
      if (u) {
        unit = u[1];
        s = s.slice(u[0].length);
      }
      s = s.replace(/^(?:de la|de l|d|de|du|des)\s+/, "");
    } else if (/\sx ?\d+$/.test(s)) {
      // « sushis x8 »
      const [, name, n] = s.match(/^(.*?)\s+x ?(\d+)$/)!;
      s = name;
      qty = Number(n);
    } else {
      // « riz 150 g » : la quantité à la fin.
      const tail = s.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*(g|gr|grammes?|kg|ml|cl)?$/) ?? s.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*(g|gr|grammes?|kg|ml|cl)\s+(.+)$/);
      if (tail) {
        s = tail[4] ? `${tail[1]} ${tail[4]}` : tail[1];
        qty = toNumber(tail[2]);
        unit = tail[3] ?? "g";
      }
    }
    if (pieces.length > 1 && /^(eau( plate| gazeuse)?|rien( d autre)?|c est tout|voila)$/.test(s)) return [];
    // « un filet d'huile », « une noix de beurre »
    const drizzle = s.match(/^(?:filet|noix|noisette) (?:de |d )(huile.*|beurre)$/);
    if (drizzle) { s = drizzle[1]; qty = 10; unit = "g"; }
    // « une omelette de 3 œufs »
    const eggs = s.match(/^(omelette).*?(\d+|deux|trois|quatre|cinq|six) oeufs?/);
    if (eggs) { s = "omelette nature"; qty = toNumber(eggs[2]) * 60; unit = "g"; }

    const wanted = singular(s);
    const dish = dishes.find((d) => wanted === d.words || wanted.startsWith(d.words + " "));
    if (dish) {
      const parts = dish.parts
        .map(([name, g]) => {
          const food = byName(foods, name);
          // Un latte vegan se fait avec un lait végétal ; une viande hors régime s'enlève.
          return { food: food && fits && !fits(food) && /^Lait/.test(name) ? byName(foods, "Lait d'avoine") : food, g };
        })
        .filter((x): x is { food: Food; g: number } => !!x.food && (!fits || fits(x.food)));
      if (parts.length) {
        const total = parts.reduce((t, x) => t + x.g, 0);
        const weighed = qty != null && ((unit && /^(g|gr|gramme|kg|kilo)/.test(unit)) || (!unit && qty > 20));
        const k = qty == null ? 1 : weighed ? (qty * (/^k/.test(unit ?? "") ? 1000 : 1)) / total : qty;
        return parts.map((x, i) => ({
          text: i ? `${piece} (${i + 1})` : piece,
          food: x.food,
          options: [x.food],
          grams: Math.max(1, Math.round(x.g * k)),
          sure: weighed,
          dish: parts.length > 1 ? piece.replace(/^(?:une?|du|de la|des|le|la|les)\s+/i, "") : undefined,
        }));
      }
    }

    const raw = /\b(crue?s?|seche?s?)\b/.test(s);
    const options = findFoods(foods, s, ctx);
    const food = options[0] ?? null;
    if (!food) return [{ text: piece, food: null, options: [], grams: 0, sure: false }];

    let grams: number | null = null;
    if (qty != null) {
      if (unit && /^(g|gr|grammes?|ml)$/.test(unit)) grams = qty;
      else if (unit && /^(kg|kilo|l$|litre)/.test(unit)) grams = qty * 1000;
      else if (unit === "cl") grams = qty * 10;
      else if (unit && /^(cuilleres? a cafe|cac|c a c)/.test(unit)) grams = (qty * (spoonGrams(food) ?? 15)) / 3;
      else if (unit && /^(cuillere|cas|c a s)/.test(unit)) grams = qty * (spoonGrams(food) ?? 15);
      else {
        const piece1 = pieceGrams(food);
        // Un bol de ramen est un ramen ; un bol de skyr reste un bol.
        const own = piece1 && unit && (/^(tranche|pot|carre|part|portion|boule)/.test(unit) || unit.replace(/s$/, "") === pieceWord(food));
        const container = unit && !own ? containerGrams(unit, food) : null;
        if (/^part/.test(unit ?? "") && /^pizza/.test(clean(food.name))) grams = qty * 60;
        else if (container) grams = qty * container;
        else {
          // « 150 poulet » sans unité : au-delà de 20, ce sont des grammes.
          grams = qty > 20 ? qty : piece1 ? qty * piece1 : qty * defaultGrams(food);
        }
      }
    }
    // Pesé cru, compté cuit : 60 g de pâtes sèches font environ 160 g dans l'assiette.
    if (grams != null && raw && foodFamily(food) === "feculent" && /cuit/.test(clean(food.name))) grams *= Math.min(3.5, Math.max(1, 355 / (food.calories_per_100 || 130)));
    const sure = grams != null;
    return [{ text: piece, food, options, grams: Math.max(1, Math.round(grams ?? defaultGrams(food))), sure }];
  });
  // « un mafé avec du riz » : le riz dit remplace celui du plat, il ne compte pas 2 fois.
  const head = (i: ParsedItem) => singular(clean(i.food!.name)).split(" ")[0];
  const said = new Set(items.filter((i) => i.food && !i.dish).map(head));
  return items.filter((i) => !i.dish || !i.food || !said.has(head(i)));
}
