// Navigation au glissé (2026-12-10, retour d'Emmanuel : « si je swipe avec
// mon doigt, ça serait bien que ça change d'onglet »). Logique pure, testée :
// le composant SwipeNavigator ne fait que mesurer le geste.
//
// Ordre de parcours : d'abord les sous-onglets de la rubrique ouverte (la
// bande en haut), puis, arrivé au bout, l'onglet voisin de la barre du bas.
// On peut ainsi traverser toute l'appli d'un pouce, comme les stories.

export type SwipeItem = { href: string; label: string };

export type SwipeContext = {
  tabs: SwipeItem[];
  activeTab: number;
  subs: SwipeItem[];
  activeSub: number;
};

/** dir = 1 : page suivante (doigt vers la gauche) ; -1 : page précédente. */
export function swipeTarget(ctx: SwipeContext, dir: 1 | -1): SwipeItem | null {
  if (ctx.subs.length > 1 && ctx.activeSub >= 0) {
    const next = ctx.activeSub + dir;
    if (next >= 0 && next < ctx.subs.length) return ctx.subs[next];
  }
  if (ctx.activeTab < 0) return null;
  const tab = ctx.activeTab + dir;
  return tab >= 0 && tab < ctx.tabs.length ? ctx.tabs[tab] : null;
}

/** Seuils du geste, en px et px/ms. */
export const SWIPE = {
  lock: 12, // mouvement minimal avant de décider horizontal ou vertical
  ratio: 1.4, // |dx| doit dominer |dy| d'autant pour verrouiller l'horizontal
  commit: 72, // distance qui valide le changement d'onglet
  flickDistance: 36, // distance minimale d'un geste vif
  flickSpeed: 0.45, // vitesse qui valide un geste vif
  edge: 22, // bords de l'écran laissés au geste « retour » du système
} as const;

export type GestureAxis = "none" | "x" | "y";

export function lockAxis(dx: number, dy: number): GestureAxis {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < SWIPE.lock) return "none";
  return ax > ay * SWIPE.ratio ? "x" : "y";
}

/** Le geste horizontal terminé doit-il changer d'onglet ? */
export function shouldCommit(dx: number, ms: number): boolean {
  const ax = Math.abs(dx);
  if (ax >= SWIPE.commit) return true;
  return ax >= SWIPE.flickDistance && ax / Math.max(ms, 1) >= SWIPE.flickSpeed;
}

/** Retour visuel pendant le glissé : suit le doigt, freine au-delà. */
export function dragOffset(dx: number, hasTarget: boolean): number {
  const k = hasTarget ? 0.55 : 0.18; // sans destination : effet élastique
  const v = dx * k;
  const max = hasTarget ? 110 : 36;
  return Math.max(-max, Math.min(max, v));
}
