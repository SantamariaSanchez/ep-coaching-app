// Ce qu'on montre d'une checklist avant de demander un email : trois points au
// plus, jamais plus du tiers de la liste, pour qu'il reste une vraie raison de
// la débloquer. Module pur, testé dans lib/__tests__/checklist-preview.test.ts.
export const PREVIEW_MAX = 3;

export function checklistPreview(groups: { items: string[] }[]): { items: string[]; remaining: number } {
  const all = groups.flatMap((g) => g.items);
  const count = all.length === 0 ? 0 : Math.max(1, Math.min(PREVIEW_MAX, Math.floor(all.length / 3)));
  return { items: all.slice(0, count), remaining: all.length - count };
}
