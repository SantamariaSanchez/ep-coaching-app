import { ViewTransition } from "react";

// Transition douce entre deux écrans, comme dans une appli native : l'ancien
// écran s'efface vite, le nouveau monte de quelques pixels. Le template est
// remonté à chaque changement de rubrique (contrairement au layout), donc
// enter/exit jouent ici. La barre de navigation, dans le layout, ne bouge pas.
// Désactivé par « réduire les animations » (voir globals.css).
export default function ClientTemplate({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="ep-page-enter" exit="ep-page-exit" default="none">
      {children}
    </ViewTransition>
  );
}
