/**
 * Ce que presque tout le monde mange, par moment de la journée. Sert seulement à celle qui
 * n'a encore rien noté : dès qu'elle note, ses aliments à elle passent devant.
 * Les noms sont ceux de la base ; un nom absent est ignoré.
 */
const BREAKFAST = ["Œuf entier", "Pain complet", "Skyr nature", "Flocons d'avoine", "Banane", "Fromage blanc 3%", "Yaourt grec nature", "Lait demi-écrémé", "Beurre de cacahuète", "Pomme", "Pain de mie complet", "Jambon blanc", "Amandes", "Pain blanc", "Whey protéine (nature)"];
const MEAL = ["Poulet blanc cuit", "Riz blanc cuit", "Pâtes blanches (cuites)", "Œuf entier", "Pomme de terre cuite", "Haricots verts cuits", "Brocoli cuit", "Tomate", "Salade verte", "Thon au naturel (boîte)", "Saumon cuit", "Steak haché 5%", "Courgette cuite", "Lentilles cuites", "Tofu ferme", "Pois chiches cuits", "Pain complet", "Huile d'olive", "Jambon blanc", "Avocat", "Skyr nature"];
const SNACK = ["Skyr nature", "Banane", "Pomme", "Fromage blanc 3%", "Amandes", "Yaourt grec nature", "Pain complet", "Beurre de cacahuète", "Chocolat noir 70%", "Œuf entier", "Jambon blanc", "Whey protéine (nature)", "Flocons d'avoine", "Pain de mie complet", "Pois chiches cuits"];

const key = (name: string) => name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/œ/g, "oe").trim();
const ranked = (names: string[]) => new Map(names.map((n, i) => [key(n), names.length - i] as const));
const LISTS = { breakfast: ranked(BREAKFAST), meal: ranked(MEAL), snack: ranked(SNACK), any: ranked([...new Set([...MEAL, ...BREAKFAST, ...SNACK])]) };

/** Le repas quand on compose une diète : tous les moments à la fois. */
export const ANY_MEAL = "any";

/** De 0 (pas courant) à moins de 9 : toujours sous le plan et sous ce qu'elle a déjà noté. */
export function commonFoodScore(name: string, slot: string): number {
  const list = slot === ANY_MEAL ? LISTS.any : slot === "breakfast" ? LISTS.breakfast : slot === "lunch" || slot === "dinner" ? LISTS.meal : LISTS.snack;
  return ((list.get(key(name)) ?? 0) * 9) / (list.size + 1);
}
