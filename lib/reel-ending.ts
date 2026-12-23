// La fin d'un reel fait partie du texte lu (23/12/2026). Le Studio et le
// prompteur affichent `content` ; `cta` sert à la légende et au suivi des
// leads. Une fin rangée seulement dans `cta` n'était donc jamais dite : 87 des
// 96 reels prêts s'arrêtaient sans poser leur question. Fichier pur, testé.

function words(s: string): string[] {
  return s.toLowerCase().replace(/[’]/g, "'").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** Part des mots de la fin qui doivent déjà être dits dans les derniers mots du texte. */
const ALREADY_SAID = 0.75;

/** Vrai quand la fin est déjà dite, mot pour mot ou presque, en bas du texte. */
export function endingIsSpoken(content: string | null | undefined, cta: string | null | undefined): boolean {
  const ask = words(cta ?? "");
  if (ask.length === 0) return true;
  const tail = new Set(words(content ?? "").slice(-(ask.length + 15)));
  return ask.filter((w) => tail.has(w)).length / ask.length >= ALREADY_SAID;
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
  return endingIsSpoken(body, next) ? body : `${body}\n\n${closed(next)}`;
}

function closed(s: string): string {
  return /[.!?…»]$/.test(s) ? s : `${s}.`;
}
