// Collections de recettes (chantier « Suite intégrée », lot Recettes, 16/12/2026).
// Table recipe_collections (une ligne par recette rangée), migration
// 20261216_recipe_collections.sql. En mémoire :
// { "Mes favoris": ["id1", "id2"], "Batch du dimanche": ["id3"] }

export type RecipeCollections = Record<string, string[]>;

export const FAVORITES = "Mes favoris";
export const COLLECTION_LIMITS = { collections: 20, perCollection: 200, nameMax: 40 } as const;

/** Nettoie ce qui vient des métadonnées (forme inconnue) : noms bornés, ids uniques. */
export function cleanCollections(raw: unknown): RecipeCollections {
  const out: RecipeCollections = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [name, ids] of Object.entries(raw as Record<string, unknown>)) {
    const n = name.trim().slice(0, COLLECTION_LIMITS.nameMax);
    if (!n || !Array.isArray(ids)) continue;
    if (Object.keys(out).length >= COLLECTION_LIMITS.collections) break;
    out[n] = [...new Set(ids.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 80))].slice(
      0,
      COLLECTION_LIMITS.perCollection
    );
  }
  return out;
}

/** Ajoute ou retire une recette d'une collection (créée au besoin). Une collection vidée, sauf les favoris, disparaît. */
export function toggleInCollection(c: RecipeCollections, name: string, recipeId: string): RecipeCollections {
  const n = name.trim().slice(0, COLLECTION_LIMITS.nameMax);
  if (!n) return c;
  const ids = c[n] ?? [];
  if (!c[n] && Object.keys(c).length >= COLLECTION_LIMITS.collections) return c;
  const next = { ...c };
  if (ids.includes(recipeId)) {
    const rest = ids.filter((x) => x !== recipeId);
    if (rest.length === 0 && n !== FAVORITES) delete next[n];
    else next[n] = rest;
  } else {
    next[n] = [recipeId, ...ids].slice(0, COLLECTION_LIMITS.perCollection);
  }
  return next;
}

export function collectionsOf(c: RecipeCollections, recipeId: string): string[] {
  return Object.entries(c).filter(([, ids]) => ids.includes(recipeId)).map(([n]) => n);
}

/** Noms à afficher : favoris en premier, puis les autres par ordre alphabétique. */
export function collectionNames(c: RecipeCollections): string[] {
  const others = Object.keys(c).filter((n) => n !== FAVORITES).sort((a, b) => a.localeCompare(b, "fr"));
  return [FAVORITES, ...others];
}

export interface CollectionRow { user_id: string; collection: string; recipe_id: string }

export function collectionsToRows(userId: string, c: RecipeCollections): CollectionRow[] {
  return Object.entries(c).flatMap(([collection, ids]) => ids.map((recipe_id) => ({ user_id: userId, collection, recipe_id })));
}

/** Lignes de la table → collections (les favoris existent toujours, même vides). */
export function rowsToCollections(rows: { collection: string; recipe_id: string }[]): RecipeCollections {
  const out: RecipeCollections = { [FAVORITES]: [] };
  for (const r of rows) (out[r.collection] ??= []).push(r.recipe_id);
  return cleanCollections(out);
}
