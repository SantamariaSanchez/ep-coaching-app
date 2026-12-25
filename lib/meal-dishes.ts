// Les plats qu'on écrit d'un mot et qui ne sont pas dans la base : « mafé »,
// « pâtes bolo », « salade césar », « menu burger ». Chacun devient ses
// aliments, avec des quantités courantes que la personne corrige à l'écran.
// Une clé s'écrit sans accent, au singulier et sans petits mots (de, à, au).

export type DishPart = [name: string, grams: number];

const RICE: DishPart = ["Riz blanc (cuit)", 180];
const PASTA: DishPart = ["Pâtes blanches (cuites)", 200];
const OIL: DishPart = ["Huile d'olive", 10];
const SALAD: DishPart = ["Salade verte", 80];
const DRESSING: DishPart = ["Vinaigrette (huile/vinaigre)", 15];
const BREAD: DishPart = ["Baguette tradition", 120];

const LIST: [keys: string, parts: DishPart[]][] = [
  // Pâtes
  ["pate bolo|pate bolognaise|spaghetti bolo|spaghetti bolognaise|spaghettis bolo", [PASTA, ["Sauce bolognaise", 120]]],
  ["pate carbo|pate carbonara|spaghetti carbo|spaghetti carbonara|carbonara", [PASTA, ["Lardons", 40], ["Crème fraîche légère", 40], ["Parmesan", 10]]],
  ["pate pesto|penne pesto|spaghetti pesto", [PASTA, ["Pesto", 30]]],
  ["pate saumon", [PASTA, ["Saumon cuit", 80], ["Crème fraîche légère", 40]]],
  ["pate poulet", [PASTA, ["Poulet blanc cuit", 100], OIL]],
  ["pate thon", [PASTA, ["Thon (en conserve, eau)", 80], ["Sauce tomate", 60]]],
  ["pate sauce tomate|pate tomate|pate arrabiata", [PASTA, ["Sauce tomate", 100]]],
  ["pate fromage|coquillette fromage|mac and cheese", [PASTA, ["Gruyère râpé", 30]]],
  ["pate beurre|coquillette beurre", [PASTA, ["Beurre doux", 10]]],
  ["coquillette jambon|pate jambon", [PASTA, ["Jambon blanc", 40], ["Beurre doux", 10]]],
  // Plats de France
  ["raclette", [["Raclette (fromage)", 150], ["Pomme de terre vapeur", 200], ["Jambon cru", 40], ["Cornichons", 20]]],
  ["tartiflette", [["Pomme de terre vapeur", 250], ["Reblochon", 80], ["Lardons", 50], ["Oignon cuit", 40]]],
  ["fondue|fondue savoyarde", [["Comté", 150], BREAD]],
  ["poulet frite", [["Poulet entier rôti (peau)", 150], ["Frites fast food", 150]]],
  ["steak frite", [["Steak haché 15%", 125], ["Frites fast food", 150]]],
  ["poulet riz|riz poulet", [["Poulet blanc cuit", 130], RICE]],
  ["saumon riz|riz saumon", [["Saumon cuit", 125], RICE]],
  ["poisson pane", [["Cabillaud cuit", 70], ["Pain blanc", 20], ["Huile de tournesol", 8]]],
  ["saucisse puree", [["Saucisse de Toulouse", 120], ["Purée de pomme de terre (maison)", 200]]],
  ["saucisse lentille", [["Saucisse de Toulouse", 120], ["Lentilles cuites", 200]]],
  // Plats du monde
  ["mafe poulet|poulet mafe", [["Poulet cuisse (sans peau)", 130], ["Beurre de cacahuète", 30], ["Sauce tomate", 60], RICE]],
  ["mafe|maffe", [["Boeuf braisé", 120], ["Beurre de cacahuète", 30], ["Sauce tomate", 60], RICE]],
  ["poulet yassa|yassa poulet|yassa", [["Poulet cuisse (sans peau)", 150], ["Oignon cuit", 100], OIL, RICE]],
  ["thieb|tieb|tiep|thiep|thieboudienne|tiebou dieun|tieboudienne", [["Riz blanc (cuit)", 250], ["Cabillaud cuit", 120], ["Carotte cuite", 60], ["Huile de tournesol", 15]]],
  ["riz gras|jollof|jollof rice", [["Riz blanc (cuit)", 250], ["Sauce tomate", 60], ["Huile de tournesol", 15]]],
  ["poulet braise", [["Poulet entier rôti (peau)", 200]]],
  ["alloco|aloko|banane plantain frite|plantain frite", [["Banane plantain cuite", 150], ["Huile de tournesol", 15]]],
  ["attieke poisson|attieke", [["Tapioca cuit (perles)", 200], ["Huile de tournesol", 10]]],
  ["foufou|fufu|placali", [["Tapioca cuit (perles)", 250]]],
  ["colombo poulet|colombo", [["Poulet cuisse (sans peau)", 150], ["Sauce curry", 80], RICE]],
  ["rougail saucisse|rougail", [["Saucisse de Toulouse", 120], ["Sauce tomate", 80], RICE]],
  ["tajine agneau", [["Agneau gigot rôti", 150], ["Carotte cuite", 100], ["Pomme de terre vapeur", 100], OIL]],
  ["tajine legume", [["Carotte cuite", 120], ["Courgette cuite", 120], ["Pois chiches (cuits)", 80], OIL]],
  ["tajine poulet|tajine|tagine poulet|tagine", [["Poulet cuisse (sans peau)", 150], ["Carotte cuite", 100], ["Pomme de terre vapeur", 100], OIL]],
  ["chorba|harira", [["Bœuf haché 15%", 40], ["Pois chiches (cuits)", 60], ["Sauce tomate", 100], ["Vermicelles de riz cuits", 40]]],
  ["chakchouka|shakshuka|tchoutchouka", [["Œuf entier", 120], ["Sauce tomate", 150], ["Poivron rouge cuit", 80], OIL]],
  ["dahl lentille|dahl|dhal|dal lentille|dal", [["Lentilles corail cuites", 250], ["Crème de coco", 30], ["Riz basmati (cuit)", 150]]],
  ["curry pois chiche|curry legume", [["Pois chiches (cuits)", 150], ["Sauce curry", 100], ["Riz basmati (cuit)", 150]]],
  ["curry poulet", [["Curry de poulet (plat)", 250], ["Riz basmati (cuit)", 150]]],
  ["butter chicken|tikka masala|poulet tikka", [["Poulet blanc cuit", 130], ["Sauce curry", 120], ["Riz basmati (cuit)", 150]]],
  ["chili sin carne|chili vegetarien|chili vegan", [["Haricots rouges (cuits)", 150], ["Sauce tomate", 100], ["Maïs doux en grain", 40], RICE]],
  ["fajita|fajita poulet", [["Wrap / Tortilla de blé", 120], ["Poulet blanc cuit", 120], ["Poivron rouge cuit", 80], ["Guacamole", 30]]],
  ["bo bun|bobun", [["Vermicelles de riz cuits", 200], ["Boeuf braisé", 80], ["Nems frits", 60], ["Carottes crues", 40]]],
  ["pho|soupe pho", [["Vermicelles de riz cuits", 200], ["Boeuf braisé", 80], ["Pousses de soja", 40]]],
  ["wok legume|legume saute", [["Brocoli cuit", 80], ["Carotte cuite", 80], ["Poivron rouge cuit", 60], ["Huile de sésame", 10]]],
  ["houmous pita", [["Houmous", 60], ["Pain pita", 70]]],
  // Restauration rapide
  ["menu mcdo|menu mac do|mcdo|mac do|menu burger|menu big mac|menu kfc|burger king", [["Burger classique", 220], ["Frites fast food", 110], ["Soda cola", 400]]],
  ["big mac|cheeseburger|cheese burger|whopper|royal cheese|smash burger", [["Burger classique", 220]]],
  ["tender|chicken wings|wings|kfc", [["Nuggets de poulet", 150]]],
  ["panini", [BREAD, ["Mozzarella", 50], ["Jambon blanc", 40]]],
  ["sandwich poulet", [BREAD, ["Poulet blanc cuit", 80], SALAD, ["Mayonnaise", 15]]],
  ["sandwich thon", [BREAD, ["Thon (en conserve, eau)", 80], SALAD, ["Mayonnaise", 15]]],
  ["sandwich fromage|sandwich vegetarien|sandwich crudite", [BREAD, ["Emmental", 40], ["Tomate", 60], SALAD]],
  // Salades et légumes
  ["salade cesar|salade caesar|cesar", [["Salade verte", 100], ["Poulet blanc cuit", 80], ["Sauce caesar", 30], ["Parmesan", 10], ["Pain blanc", 20]]],
  ["tomate mozza|tomate mozzarella|salade tomate mozza|salade tomate mozzarella|caprese", [["Tomate", 200], ["Mozzarella", 100], OIL]],
  ["salade tomate", [["Tomate", 200], DRESSING]],
  ["salade grecque", [["Tomate", 120], ["Concombre", 100], ["Feta", 50], OIL]],
  ["salade chevre chaud|salade chevre", [SALAD, ["Chèvre bûche affinée", 50], ["Pain blanc", 40], DRESSING]],
  ["salade riz", [["Riz blanc (cuit)", 150], ["Thon (en conserve, eau)", 60], ["Tomate", 60], ["Maïs doux en grain", 40], DRESSING]],
  ["salade pate", [["Pâtes blanches (cuites)", 150], ["Tomate", 60], ["Mozzarella", 40], OIL]],
  ["salade lentille", [["Lentilles (cuites)", 180], ["Tomate", 60], DRESSING]],
  ["salade quinoa", [["Quinoa (cuit)", 150], ["Concombre", 60], ["Tomate", 60], OIL]],
  ["salade fruit", [["Pomme", 60], ["Banane", 60], ["Orange", 60]]],
  ["salade composee|salade mixte|salade poulet", [SALAD, ["Tomate", 80], ["Poulet blanc cuit", 80], DRESSING]],
  ["crudite", [["Carottes crues", 70], ["Concombre", 70], ["Tomate", 60], ["Vinaigrette (huile/vinaigre)", 10]]],
  ["legume|poelee legume|legume vert|legume vapeur", [["Haricots verts", 80], ["Carotte cuite", 70], ["Courgette cuite", 50]]],
  ["soupe legume|soupe|veloute legume|veloute|potage", [["Carotte cuite", 100], ["Poireau cuit", 80], ["Pomme de terre vapeur", 80]]],
  ["soupe potiron|veloute potiron|soupe courge|soupe butternut|soupe potimarron", [["Potiron cuit", 200], ["Pomme de terre vapeur", 50], ["Crème fraîche légère", 15]]],
  ["soupe miso|miso", [["Tofu soyeux", 50], ["Algue wakamé", 10]]],
  ["soupe lentille", [["Lentilles corail cuites", 200], ["Carotte cuite", 60]]],
  // Petit-déjeuner, goûter, boissons
  ["porridge|overnight oat", [["Flocons d'avoine", 50], ["Lait demi-écrémé", 200]]],
  ["avocado toast|toast avocat|avocat toast", [["Pain complet", 50], ["Avocat", 75]]],
  ["pain perdu", [["Pain blanc", 80], ["Œuf entier", 40], ["Lait demi-écrémé", 60], ["Sucre blanc", 10]]],
  ["crepe nutella|crepe chocolat|crepe pate tartiner", [["Crêpe nature", 50], ["Pâte à tartiner chocolat-noisette", 20]]],
  ["crepe sucre", [["Crêpe nature", 50], ["Sucre blanc", 8]]],
  ["gaufre nutella|gaufre chocolat", [["Gaufre", 70], ["Pâte à tartiner chocolat-noisette", 20]]],
  ["cafe latte|latte|chai latte|matcha latte|latte macchiato", [["Lait demi-écrémé", 200], ["Café noir", 40]]],
  ["cafe sucre", [["Café noir", 100], ["Sucre blanc", 5]]],
  ["the sucre", [["Thé noir", 200], ["Sucre blanc", 5]]],
  ["the menthe", [["Thé vert", 150], ["Sucre blanc", 15]]],
];

/** Le nom le plus précis d'abord : « salade de fruits » avant « salade ». */
export const DISHES: { words: string; parts: DishPart[] }[] = LIST.flatMap(([keys, parts]) => keys.split("|").map((words) => ({ words, parts }))).sort((a, b) => b.words.length - a.words.length);
