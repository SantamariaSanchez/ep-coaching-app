/**
 * Ordre d'affichage des guides pour un visiteur ou une cliente : d'abord six
 * guides pour débuter, les guides écrits pour les coachs en dernier. Rangée par
 * date de création, la liste ouvrait sur le don du sang et les SARMs.
 */
export const STARTER_GUIDE_SLUGS = [
  "checklist-premiere-visite-salle-sans-stress",
  "comprendre-machines-salle-guide-debutant",
  "checklist-quel-exercice-faire-premiere-seance",
  "tu-manges-sain-mais-tu-ne-maigris-pas",
  "guide-peur-devenir-trop-musclee-femme",
  "guide-comparer-photos-avant-toi-meme",
] as const;

type Listed = { slug: string; title: string; category: string };

function isForCoaches(m: Listed): boolean {
  return m.category === "Entrepreneuriat" || /^(quiz : )?(ton client|ta cliente|tes clients|tes clientes)(?!\p{L})/iu.test(m.title);
}

export function splitForNewcomers<T extends Listed>(magnets: T[]): { starters: T[]; others: T[] } {
  const bySlug = new Map(magnets.map((m) => [m.slug, m]));
  const starters = STARTER_GUIDE_SLUGS.flatMap((slug) => bySlug.get(slug) ?? []);
  const taken = new Set(starters.map((m) => m.slug));
  const rest = magnets.filter((m) => !taken.has(m.slug));
  return { starters, others: [...rest.filter((m) => !isForCoaches(m)), ...rest.filter(isForCoaches)] };
}
