// Un aliment sans ses cases vides : 38 colonnes, dont la plupart valent 0 ou
// rien. Une valeur absente se lit déjà comme 0 partout. Une liste vide reste :
// « allergènes : aucun » veut dire vérifié, absent veut dire pas vérifié.
const ALWAYS = new Set(["id", "name", "category", "calories_per_100", "proteins_per_100", "carbs_per_100", "fats_per_100"]);

export function slimFood<T extends object>(food: T): T {
  return Object.fromEntries(
    Object.entries(food).filter(([k, v]) => ALWAYS.has(k) || (k !== "created_at" && v !== null && v !== 0 && v !== false && v !== ""))
  ) as T;
}
