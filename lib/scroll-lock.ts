import { useEffect } from "react";

// Un seul verrou pour tout ce qui passe par-dessus la page (fiche, menu, espace
// plein écran). Avant, chacun remettait « l'état d'avant » en se fermant : deux
// fiches fermées dans le mauvais ordre laissaient la page bloquée.

const holders = new Set<symbol>();

export function lockScroll(): () => void {
  const me = Symbol("verrou");
  holders.add(me);
  document.body.style.overflow = "hidden";
  return () => {
    holders.delete(me);
    if (holders.size === 0) document.body.style.overflow = "";
  };
}

/** Bloque le défilement de la page tant que le composant est affiché. */
export function useScrollLock(on = true): void {
  useEffect(() => (on ? lockScroll() : undefined), [on]);
}
