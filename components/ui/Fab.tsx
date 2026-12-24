"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const none = () => () => {};

// Bouton flottant, posé sur body : dans la page, l'animation d'entrée
// (transform) l'empêcherait de rester collé à l'écran.
export default function Fab({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  const mounted = useSyncExternalStore(none, () => true, () => false);
  return mounted ? createPortal(<button type="button" onClick={onClick} className="ep-fab">{children}</button>, document.body) : null;
}
