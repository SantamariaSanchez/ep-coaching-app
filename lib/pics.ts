// Illustrations de l'appli : huit planches découpées dans public/pics
// (scripts/pics-sprite.py). Un aliment, un repas ou un exercice se reconnaît à
// son image avant d'être lu. Fichier pur, testé dans lib/__tests__/pics.test.ts.

const SHEETS = {
  objets: ["haltere", "bol", "bilan", "messages", "progres", "photo", "trophee", "medaille", "coeur", "basket", "courses", "idee", "agenda", "soleil", "lune", "gourde"],
  aliments: ["oeuf", "poulet", "poisson", "boeuf", "riz", "pain", "pates", "patate", "fruit", "legume", "avocat", "noix", "laitage", "fromage", "huile", "chocolat"],
  moments: ["petitdej", "dejeuner", "collation", "diner", "chrono", "logbook", "video", "metre", "carte", "securite", "livre", "cadeau", "cloche", "formation", "personnes", "kettlebell"],
  muscles: ["fessiers", "quadriceps", "ischios", "dos", "epaules", "pectoraux", "biceps", "abdos", "mollets"],
  outils: ["loupe", "journal", "microscope", "fiole", "couronne", "clap", "telephone", "enveloppe", "dossier", "portefeuille", "cible", "fusee", "question", "megaphone", "machine", "reglages"],
  recompenses: ["flamme", "pousse", "bronze", "argent", "or", "diamant", "glace", "etoile", "fete"],
  plats: ["pizza", "burger", "sushi", "tiramisu", "pancakes", "frites", "ramen", "cornet", "donut"],
  muscles2: ["triceps", "avantbras", "adducteurs", "trapezes"],
} as const;

type Sheet = keyof typeof SHEETS;
export type PicName = (typeof SHEETS)[Sheet][number];

/** Position de l'image dans sa planche, en pourcentages CSS. */
export function picStyle(name: PicName): { backgroundImage: string; backgroundSize: string; backgroundPosition: string } {
  for (const [sheet, names] of Object.entries(SHEETS)) {
    const i = (names as readonly string[]).indexOf(name);
    if (i < 0) continue;
    const n = Math.round(Math.sqrt(names.length));
    const at = (k: number) => `${((k / (n - 1)) * 100).toFixed(3)}%`;
    return {
      backgroundImage: `url(/pics/${sheet}.webp)`,
      backgroundSize: `${n * 100}% ${n * 100}%`,
      backgroundPosition: `${at(i % n)} ${at(Math.floor(i / n))}`,
    };
  }
  throw new Error(`Illustration inconnue : ${name}`);
}

export function plain(v: string | null | undefined): string {
  return (v ?? "").toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

// Le nom d'abord (« pâtes » et « riz » sont tous deux des féculents), la
// catégorie ensuite. L'ordre compte : « beurre de cacahuète » avant « beurre ».
const FOOD_WORDS: [RegExp, PicName][] = [
  // Un plat ou un dessert se reconnaît entier : une pizza n'est pas une tranche de pain.
  [/pate a pizza/, "pain"],
  [/pizza/, "pizza"],
  [/burger|hot dog|kebab|tacos|burrito/, "burger"],
  [/sushi|maki|poke/, "sushi"],
  [/crepe|pancake|gaufre/, "pancakes"],
  [/tiramisu|tarte|eclair|fondant au|brownie|gateau|cake|muffin|clafoutis/, "tiramisu"],
  [/frites?\b|chips/, "frites"],
  [/ramen|\bpho\b|pad thai|nouille/, "ramen"],
  [/\bglace|sorbet/, "cornet"],
  [/cookie|donut|macaron|madeleine|speculoos|biscuit|sable/, "donut"],
  [/chocolat|cacao|nutella/, "chocolat"],
  [/cacahuete|amande|noix|noisette|cajou|pistache|pecan/, "noix"],
  [/avocat|guacamole/, "avocat"],
  [/whey|caseine|creatine|proteine en poudre|bcaa/, "gourde"],
  [/\boeufs?\b|blancs? d'oeuf|omelette/, "oeuf"],
  [/poulet|dinde|volaille/, "poulet"],
  [/saumon|thon|cabillaud|colin|merlu|sardine|truite|crevette|surimi/, "poisson"],
  [/steak|boeuf|veau|porc|jambon|viande|bacon|agneau/, "boeuf"],
  [/pates?\b|spaghetti|penne|lasagne|coquillette/, "pates"],
  [/\briz\b|semoule|quinoa|boulgour|\bble\b/, "riz"],
  [/avoine|cereale|muesli|granola|porridge/, "collation"],
  [/pain|brioche|biscotte|wrap|tortilla|toast|galette|arepa|bagel|\bpita|naan|focaccia|sandwich|croque|quiche/, "pain"],
  [/pommes? de terre|patates?|puree|gnocchi/, "patate"],
  [/skyr|yaourt|yogourt|fromage blanc|petit[- ]suisse|\blait\b|creme/, "laitage"],
  [/fromage|mozzarella|parmesan|emmental|comte|feta|chevre|cheddar|camembert/, "fromage"],
  [/huile|beurre|margarine|mayonnaise/, "huile"],
  [/banane|pasteque|melon|fraise|framboise|myrtille|mangue|ananas|\bpommes?\b|poire|\bpeche|orange|kiwi|fruit|smoothie|citron|compote/, "fruit"],
  [/salade|courgette|tomate|carotte|brocoli|epinard|haricots? verts?|legume|soupe|veloute|gaspacho|crudites?|chou|champignon|poivron|oignon|\bail\b|concombre/, "legume"],
  [/cafe|\bthe\b|cappuccino|croissant/, "petitdej"],
];
const FOOD_CATEGORIES: [RegExp, PicName][] = [
  [/oleagineux/, "noix"], [/legumineuse/, "bol"], [/legume/, "legume"], [/fruit/, "fruit"], [/feculent/, "riz"], [/cereale/, "collation"],
  [/volaille|blanche/, "poulet"], [/viande|charcuterie/, "boeuf"], [/poisson/, "poisson"], [/oeuf/, "oeuf"],
  [/laitier/, "laitage"], [/grasse|sauce/, "huile"], [/sucr/, "chocolat"], [/boisson|complement|poudre/, "gourde"],
];

export function foodPic(name: string | null | undefined, category?: string | null): PicName {
  const n = plain(name), c = plain(category);
  return FOOD_WORDS.find(([re]) => re.test(n))?.[1] ?? FOOD_CATEGORIES.find(([re]) => re.test(c))?.[1] ?? "bol";
}

export function musclePic(group: string | null | undefined): PicName {
  const g = plain(group);
  if (/fess/.test(g)) return "fessiers";
  if (/quadri|cuisse/.test(g)) return "quadriceps";
  if (/ischio/.test(g)) return "ischios";
  if (/adduct/.test(g)) return "adducteurs";
  if (/mollet/.test(g)) return "mollets";
  if (/trap/.test(g)) return "trapezes";
  if (/dos|dorsa|lombaire/.test(g)) return "dos";
  if (/epaule|delto/.test(g)) return "epaules";
  if (/pec/.test(g)) return "pectoraux";
  if (/tricep/.test(g)) return "triceps";
  if (/bicep/.test(g)) return "biceps";
  if (/avant/.test(g)) return "avantbras";
  if (/abdo|gainage/.test(g)) return "abdos";
  if (/cardio/.test(g)) return "basket";
  return "haltere";
}

/** L'objet posé sur la carte rose : jambes, kettlebell ; haut du corps, haltère. */
export function sessionPic(label: string | null | undefined, groups: (string | null | undefined)[]): PicName {
  // Le nom de la séance d'abord : « Haut du corps » peut commencer par une presse.
  const n = plain(label);
  if (/haut|push|pull|\bdos\b|bras|epaule|pec/.test(n) && !/bas|leg|jambe|fess/.test(n)) return "haltere";
  if (/bas du corps|\blegs?\b|jambe|fess|quad|ischio/.test(n)) return "kettlebell";
  const pics = groups.filter(Boolean).map((g) => musclePic(g));
  if (pics.length > 0 && pics.every((p) => p === "basket")) return "basket";
  const legs = pics.filter((p) => ["fessiers", "quadriceps", "ischios", "adducteurs", "mollets"].includes(p)).length;
  return legs * 2 > pics.length ? "kettlebell" : "haltere";
}

/** Le repas d'après son créneau, son nom ou son heure. */
export function mealPic(slotOrLabel: string | null | undefined, time?: string | null): PicName {
  const s = plain(slotOrLabel);
  if (/petit|matin|breakfast/.test(s)) return "petitdej";
  if (/collation|snack|gouter|encas/.test(s)) return "collation";
  if (/diner|soir|dinner/.test(s)) return "diner";
  if (/dejeuner|midi|lunch/.test(s)) return "dejeuner";
  const h = time ? Number(time.slice(0, 2)) : NaN;
  if (!Number.isFinite(h)) return "bol";
  return h < 11 ? "petitdej" : h < 15 ? "dejeuner" : h < 18 ? "collation" : "diner";
}
