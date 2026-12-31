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
  [/chips de (chou|kale|legume|courgette|betterave)/, "legume"],
  [/frites?\b|chips/, "frites"],
  [/ramen|\bpho\b|pad thai|nouille/, "ramen"],
  [/\bglace|sorbet/, "cornet"],
  [/cookie|donut|macaron|madeleine|speculoos|biscuit|sable/, "donut"],
  [/chocolat|cacao|nutella/, "chocolat"],
  [/cacahuete|amande|noix|noisette|cajou|pistache|pecan/, "noix"],
  [/avocat|guacamole/, "avocat"],
  [/whey|caseine|creatine|proteine en poudre|bcaa/, "gourde"],
  [/\boeufs?\b|blancs? d'oeuf|omelette/, "oeuf"],
  [/pate de campagne|terrine|rillettes|foie gras/, "boeuf"],
  [/confiture|marmelade/, "fruit"],
  [/houmous|tzatziki/, "bol"],
  [/\bbeurre\b|margarine/, "laitage"],
  [/poulet|dinde|volaille/, "poulet"],
  [/saumon|thon|cabillaud|colin|merlu|sardine|truite|crevette|surimi/, "poisson"],
  [/steak|boeuf|veau|porc|jambon|viande|bacon|agneau/, "boeuf"],
  [/pates?\b|spaghetti|penne|lasagne|coquillette/, "pates"],
  [/\briz\b|semoule|quinoa|boulgour|\bble\b/, "riz"],
  [/avoine|cereale|muesli|granola|porridge/, "collation"],
  [/pain|baguette|brioche|biscotte|wrap|tortilla|toast|galette|arepa|bagel|\bpita|naan|focaccia|sandwich|croque|quiche/, "pain"],
  [/pommes? de terre|patates?|puree|gnocchi/, "patate"],
  [/skyr|yaourt|yogourt|fromage blanc|petit[- ]suisse|\blait\b|creme/, "laitage"],
  [/fromage|mozzarella|parmesan|emmental|comte|feta|chevre|cheddar|camembert/, "fromage"],
  [/huile|mayonnaise/, "huile"],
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

// Une recette se reconnaît à ce qui est dans l'assiette, pas au premier mot :
// une tarte aux poireaux n'est pas un gâteau, un curry au lait de coco n'est pas un yaourt.
const RECIPE_WORDS: [RegExp, PicName][] = [
  [/pizza/, "pizza"], [/\bpoke\b|chirashi|sushi/, "sushi"], [/burger|tacos/, "burger"],
  [/pates? de fruits/, "fruit"],
  [/smoothie bowl/, "fruit"], [/smoothie|shaker|boisson|\blassi\b|\bjus\b|agua fresca|\beau\b/, "gourde"],
  [/tarte aux poireaux|flammekueche/, "legume"], [/quiche/, "oeuf"],
  [/tartiflette|aligot|gratin dauphinois|pierogi/, "patate"],
  [/ramen|\bpho\b|pad thai|udon|bun cha|nouille|laksa/, "ramen"],
  [/saumon|\bthon\b|cabillaud|poisson|morue|bacalhau|dorade|truite|maquereau|sardine|ceviche|crevette|\blieu\b|fruits de mer|\bfish\b/, "poisson"],
  [/poulet|dinde|volaille/, "poulet"],
  [/steak|boeuf|porc|agneau|viande|merguez|saucisse|bavette|daube|cassoulet|couscous royal|pot au feu|choucroute/, "boeuf"],
  [/bolognaise|lasagne|koshari/, "pates"],
  [/buddha bowl|burrito bowl|bowl japonais|salade|taboule|fattoush|falafel/, "bol"], [/curry|\bdahl?\b|\bdal\b|chili|bibimbap|riz/, "riz"],
  [/soupe|veloute|ragout|lentille|pois chiches?|houmous|tofu|tempeh|seitan|falafel|haricots? (rouge|noir|blanc)|chili|kimchi|blette|bortsch|ratatouille|saag|fattoush|edamame/, "legume"],
];
const WITH_MEAT: PicName[] = ["poulet", "boeuf", "burger", "dejeuner"];
const WITH_FISH: PicName[] = ["poisson", "sushi", "diner"];

/** L'image d'une recette. Une recette sans viande ne montre jamais de viande, une vegan jamais de poisson. */
export function recipePic(name: string, meal: string, diet: readonly string[] = []): PicName {
  const n = plain(name);
  const food = foodPic(name);
  const sweet = meal === "dessert" || meal === "petit-dej" || meal === "pre-training";
  const byMeal: PicName = meal === "petit-dej" ? "petitdej" : meal === "dejeuner" ? "dejeuner" : meal === "diner" ? "diner" : meal === "dessert" ? "chocolat" : meal === "pre-training" ? "fruit" : "collation";
  const pic = ((sweet && food === "chocolat") || (meal === "dessert" && food !== "bol") ? food : /fruits secs/.test(n) ? "noix" : RECIPE_WORDS.find(([re]) => re.test(n))?.[1]) ?? (food === "bol" ? byMeal : food);
  const plant = diet.includes("vegan") || diet.includes("vegetarien");
  if (plant && (WITH_MEAT.includes(pic) || WITH_FISH.includes(pic))) return "legume";
  return !plant && diet.includes("pescetarien") && WITH_MEAT.includes(pic) ? "poisson" : pic;
}

/** Le nom à l'écran : sans parenthèse ni jargon après les deux-points. */
export function recipeTitle(name: string): string {
  return name.split(" : ")[0].replace(/\s*\([^)]*\)/g, "").trim();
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

/** Sans viande, sans poisson, sans œuf : la photo du repas suit ce qu'elle mange. */
const BY_DIET: Record<string, Partial<Record<PicName, PicName>>> = {
  vegan: { petitdej: "collation", dejeuner: "legume", diner: "riz", bol: "legume" },
  vegetarien: { dejeuner: "bol", diner: "legume" },
  pescetarien: { dejeuner: "poisson" },
};

/** Le repas d'après son créneau, son nom ou son heure, et son régime. */
export function mealPic(slotOrLabel: string | null | undefined, time?: string | null, diet?: string | null): PicName {
  const pic = mealOf(slotOrLabel, time);
  return BY_DIET[diet ?? ""]?.[pic] ?? pic;
}

function mealOf(slotOrLabel: string | null | undefined, time?: string | null): PicName {
  const s = plain(slotOrLabel);
  if (/petit|matin|breakfast/.test(s)) return "petitdej";
  if (/collation|snack|gouter|encas/.test(s)) return "collation";
  if (/diner|soir|dinner/.test(s)) return "diner";
  if (/dejeuner|midi|lunch/.test(s)) return "dejeuner";
  const h = time ? Number(time.slice(0, 2)) : NaN;
  if (!Number.isFinite(h)) return "bol";
  return h < 11 ? "petitdej" : h < 15 ? "dejeuner" : h < 18 ? "collation" : "diner";
}
