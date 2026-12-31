// La fin d'un reel (25/12/2026). Le Studio et le prompteur affichent `content` ;
// `cta` sert à la légende et au suivi des leads.
// Mesuré sur 308 vrais reels des transcriptions : 7 à 8 sur 10 s'arrêtent sur
// leur dernière phrase, sans rien demander. Ceux qui offrent une ressource la
// demandent à voix haute (« Commente SEO et je t'envoie le prompt »), et la
// question pour faire commenter est dans la légende. Donc : une demande de
// commenter un numéro ou un mot-clé est dite, elle est ajoutée au texte lu si
// elle y manque. Une question reste dans la légende, le texte finit sur la
// dernière phrase de sa source. Pour la dire quand même (un rendez-vous qui
// ouvre le suivant), elle s'écrit dans le texte. Fichier pur, testé.

function words(s: string): string[] {
  return s.toLowerCase().replace(/[’]/g, "'").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** Part des mots de la fin qui doivent déjà être dits dans les derniers mots du texte. */
const ALREADY_SAID = 0.75;

/** Une demande de commenter un numéro ou un mot-clé (« commente 798 »). */
const COMMENT_ASK = /[Cc]ommente[rz]?\s+(?:le\s+)?[«"“]?\s*(\d+|\p{Lu}{3,})/u;

function askedCode(s: string | null | undefined): string | null {
  return COMMENT_ASK.exec(s ?? "")?.[1] ?? null;
}

/** Vrai pour une fin qui se dit à voix haute : elle demande de commenter un numéro ou un mot-clé. */
export function isSpokenAsk(cta: string | null | undefined): boolean {
  return askedCode(cta) !== null;
}

/**
 * Vrai quand la fin est déjà dite, mot pour mot ou presque. En bas du texte,
 * ou n'importe où pour une demande de commentaire : la poser juste avant la
 * révélation touche celles qui seront parties à la dernière phrase.
 */
export function endingIsSpoken(content: string | null | undefined, cta: string | null | undefined): boolean {
  const ask = words(cta ?? "");
  if (ask.length === 0) return true;
  const text = words(content ?? "");
  const size = ask.length + 15;
  const said = (window: string[]) => {
    const seen = new Set(window);
    return ask.filter((w) => seen.has(w)).length / ask.length >= ALREADY_SAID;
  };
  if (said(text.slice(-size))) return true;
  const code = askedCode(cta);
  if (!code || code !== askedCode(content)) return false;
  return text.some((_, i) => said(text.slice(i, i + size)));
}

/**
 * Le texte à lire : le corps puis la fin, dite une seule fois. `previousCta`
 * est l'ancienne fin quand on la remplace : elle est retirée du bas du texte.
 */
export function withSpokenEnding(content: string | null | undefined, cta: string | null | undefined, previousCta?: string | null): string {
  let body = (content ?? "").trim();
  const next = (cta ?? "").trim();
  if (!body || !next) return body;
  const old = (previousCta ?? "").trim();
  if (old && old !== next) {
    const parts = body.split(/\n{2,}/);
    if (parts.length > 1 && parts[parts.length - 1].trim() === closed(old)) body = parts.slice(0, -1).join("\n\n").trim();
  }
  // Une question ou un « envoie-la à ta pote » ne se colle pas au texte dit.
  if (!isSpokenAsk(next)) return body;
  return endingIsSpoken(body, next) ? body : `${body}\n\n${closed(next)}`;
}

function closed(s: string): string {
  return /[.!?…»]$/.test(s) ? s : `${s}.`;
}
