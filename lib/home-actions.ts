// Actions rondes de l'accueil client, tirées du profil (2026-12-15).
// Retour du fondateur : « l'appli c'est pour tout le monde qui veut
// progresser en musculation, et c'est PERSONNALISÉ : la meilleure expérience
// si on est débutante, bodybuilder pro, papa, maman de 2 enfants, ado,
// vegan, powerlifter ». Les 4 gestes du haut de l'accueil suivent donc les
// priorités du profil (lib/persona.ts) au lieu d'être les mêmes pour tous :
// un powerlifter voit Records devant, une compétitrice Prépa, une maman en
// post-partum sa séance adaptée.
//
// Navigation uniquement : aucun chiffre de nutrition ni d'entraînement ici.
// Fichier pur, importable partout (testé dans lib/__tests__/home-actions.test.ts).

export type HomeActionIcon =
  | "plus" | "utensils" | "clipboard" | "message" | "chart" | "photo" | "trophy"
  | "medal" | "heart" | "activity" | "heartpulse" | "footprints" | "basket"
  | "lightbulb" | "calendar" | "sunrise";

export interface HomeAction {
  id: string;
  href: string;
  label: string;
  icon: HomeActionIcon;
  primary?: boolean;
}

const C = "/dashboard/client";

type Need = "entrainement" | "nutrition" | "coach" | `segment:${string}`;

/** Intention du profil (lib/intents.ts) → geste court de l'accueil. */
const ACTIONS: Record<string, { href: string; label: string; icon: HomeActionIcon; needs?: Need[] }> = {
  // Séance : ouvre le carnet pour noter tout de suite (geste le plus fréquent).
  seance: { href: `${C}/logbook`, label: "Séance", icon: "plus", needs: ["entrainement"] },
  manger: { href: `${C}/nutrition`, label: "Repas", icon: "utensils", needs: ["nutrition"] },
  bilan: { href: `${C}/bilan`, label: "Bilan", icon: "clipboard" },
  message_coach: { href: `${C}/messages`, label: "Coach", icon: "message", needs: ["coach"] },
  records: { href: `${C}/performances`, label: "Records", icon: "trophy", needs: ["segment:performances"] },
  prepa: { href: `${C}/performances?d=prepa`, label: "Prépa", icon: "medal", needs: ["segment:performances"] },
  posing: { href: `${C}/photos`, label: "Posing", icon: "photo", needs: ["segment:photos"] },
  seance_adaptee: { href: `${C}/performances?d=maternite`, label: "Ma séance", icon: "heart", needs: ["segment:performances"] },
  douleur: { href: `${C}/performances?d=reeducation`, label: "Douleur", icon: "activity", needs: ["segment:performances"] },
  sante: { href: `${C}/performances?d=sante`, label: "Santé", icon: "heartpulse", needs: ["segment:performances"] },
  pas: { href: `${C}/steps`, label: "Pas", icon: "footprints", needs: ["segment:steps"] },
  courses: { href: `${C}/nutrition?vue=courses`, label: "Courses", icon: "basket", needs: ["nutrition"] },
  comprendre: { href: `${C}/comprendre`, label: "Comprendre", icon: "lightbulb" },
  agenda: { href: `${C}/agenda`, label: "Agenda", icon: "calendar", needs: ["segment:agenda"] },
  progres: { href: `${C}/progress`, label: "Progrès", icon: "chart" },
  habitudes: { href: `${C}/aujourdhui`, label: "Habitudes", icon: "sunrise" },
  photos: { href: `${C}/photos`, label: "Photos", icon: "photo", needs: ["segment:photos"] },
};

/** Ordre de secours, identique à l'accueil d'avant : sans profil, rien ne change. */
const FALLBACK = ["seance", "manger", "bilan", "message_coach", "progres", "habitudes", "photos", "records", "courses", "pas"];

export function homeQuickActions(input: {
  focus: string[] | null | undefined;
  show: { nutrition: boolean; entrainement: boolean };
  coached: boolean;
  hidden?: Set<string>;
  max?: number;
}): HomeAction[] {
  const hidden = input.hidden ?? new Set<string>();
  const max = input.max ?? 4;
  const ok = (needs: Need[] | undefined) =>
    (needs ?? []).every((n) => {
      if (n === "entrainement") return input.show.entrainement;
      if (n === "nutrition") return input.show.nutrition;
      if (n === "coach") return input.coached;
      return !hidden.has(n.slice("segment:".length));
    });

  const out: HomeAction[] = [];
  const seen = new Set<string>();
  const push = (id: string) => {
    const a = ACTIONS[id];
    if (!a || out.length >= max || seen.has(a.href) || !ok(a.needs)) return;
    seen.add(a.href);
    out.push({ id, href: a.href, label: a.label, icon: a.icon });
  };
  for (const id of input.focus ?? []) push(id);
  // Sans coach, « Progrès » remplace « Coach » (voir ok()).
  for (const id of FALLBACK) push(id);
  // Le bilan du jour reste toujours à un geste : il prend la dernière place.
  if (!out.some((a) => a.id === "bilan")) {
    if (out.length >= max) seen.delete(out.pop()!.href);
    push("bilan");
  }
  if (out[0]) out[0].primary = true;
  return out;
}
