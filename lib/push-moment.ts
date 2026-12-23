// Le bon moment pour la demande de notifications du téléphone (23/12).
//
// Le système n'affiche sa question qu'une fois : posée à l'ouverture, elle est
// refusée par réflexe et on ne peut plus la reposer. On attend donc la première
// victoire (séance terminée, repas noté, bilan envoyé). Aucun écran maison :
// c'est toujours le dialogue du téléphone.

const WIN_KEY = "ep-first-win";
const WIN_EVENT = "ep:first-win";

export function hasFirstWin(): boolean {
  try {
    return localStorage.getItem(WIN_KEY) === "1";
  } catch {
    return false;
  }
}

/** À appeler après une écriture réussie. Sans effet dès la deuxième fois. */
export function markFirstWin(): void {
  if (typeof window === "undefined" || hasFirstWin()) return;
  try {
    localStorage.setItem(WIN_KEY, "1");
  } catch {}
  window.dispatchEvent(new Event(WIN_EVENT));
}

/** Lance `run` tout de suite si la première victoire est passée, sinon quand elle arrive. */
export function onFirstWin(run: () => void): () => void {
  if (hasFirstWin()) {
    run();
    return () => {};
  }
  window.addEventListener(WIN_EVENT, run, { once: true });
  return () => window.removeEventListener(WIN_EVENT, run);
}
