// Navigation instantanée sans jamais montrer une donnée périmée.
// Les pages déjà vues ou préchargées restent en mémoire (next.config.ts,
// staleTimes). Dès que quelque chose est écrit (coche, note, repas…), cette
// mémoire est vidée AVANT la navigation suivante : une coche ne peut plus
// « se décocher » en revenant sur sa page.

/** Écritures qui ne changent aucune page : elles ne vident rien. */
const SILENT = /^\/(api\/(push|native-push|public|newsletter|track|telemetry|gate-status|ai\/|exercise-library\/alternatives)|_vercel|_next\/)/;

/** Pages à relire à chaque arrivée : quelqu'un d'autre y écrit. */
const LIVE = /\/(messages|live|inbox|communaute|notifications)(\/|$)/;
export const isLivePage = (path: string) => LIVE.test(path);

/** Pages où l'on ne rafraîchit pas pendant qu'on s'en sert. */
export const isBusyPage = (path: string) => /\/session\/|\/notes(\/|$)|\/creer(\/|$)|\/edit(\/|$)|\/tracking-live/.test(path);

export function isWrite(url: string, method: string, origin: string, hasAction = false): boolean {
  if (/^(GET|HEAD|OPTIONS)$/i.test(method)) return false;
  let u: URL;
  try { u = new URL(url, origin); } catch { return false; }
  if (u.origin === origin) return hasAction || (u.pathname.startsWith("/api/") && !SILENT.test(u.pathname));
  // Écriture directe dans la base depuis le navigateur (jamais l'auth ni le temps réel).
  return /\/(rest|storage)\/v1\//.test(u.pathname);
}

type Listener = (e: { type: "start" | "end"; purged: boolean }) => void;

/** Observe toutes les écritures de la page. Renvoie de quoi arrêter. */
export function watchWrites(onWrite: Listener): () => void {
  const native = window.fetch;
  const wrapped: typeof fetch = (input, init) => {
    const req = input instanceof Request ? input : null;
    const url = req ? req.url : String(input);
    const method = init?.method ?? req?.method ?? "GET";
    const headers = new Headers(init?.headers ?? req?.headers);
    if (!isWrite(url, method, location.origin, headers.has("next-action"))) return native(input, init);
    onWrite({ type: "start", purged: false });
    return native(input, init).then(
      (res) => { onWrite({ type: "end", purged: !!res.headers.get("x-action-revalidated") }); return res; },
      (err) => { onWrite({ type: "end", purged: false }); throw err; },
    );
  };
  window.fetch = wrapped;
  return () => { if (window.fetch === wrapped) window.fetch = native; };
}
