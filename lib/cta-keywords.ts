// Mots-clés d'appel à l'action des scripts (« commente 088 », « commente APPLI »).
// Un chiffre doit correspondre à un vrai guide (lead_magnets.keyword) : un mot-clé
// qui n'existe pas fait commenter des gens à qui on ne peut rien envoyer
// (cas réel du 5 nov. 2026 : « PROG » cité dans deux reels, aucun guide).
// Les mots logiques ci-dessous sont gérés à la main par le coach.

export const LOGICAL_CTA_KEYWORDS = ["APPLI", "COACHING"] as const;

const CTA_RE = /\bcomment(?:e|ez|er)\s+(?:le\s+(?:mot|chiffre|code|numéro)\s+)?[«"“'‘]?\s*([A-Za-z0-9]+)/gi;

/** Mots-clés cités après « commente » : un nombre (2 chiffres ou plus) ou un mot écrit en capitales (3 lettres ou plus). */
export function extractCtaKeywords(text: string | null | undefined): string[] {
  if (!text) return [];
  const found = new Set<string>();
  for (const m of text.matchAll(CTA_RE)) {
    const raw = m[1];
    if (/^\d{2,}$/.test(raw) || /^[A-Z]{3,}$/.test(raw)) found.add(raw.toUpperCase());
  }
  return [...found];
}

/** Le script demande l'appli (« commente APPLI ») : le lien à envoyer est l'adresse de l'appli, sans rien derrière. */
export function asksForApp(text: string | null | undefined): boolean {
  return extractCtaKeywords(text).includes("APPLI");
}

/** Mots-clés cités qui ne correspondent ni à un guide connu ni à un mot logique. `isKnownGuide` reçoit le mot tel qu'écrit. */
export async function findUnknownCtaKeywords(
  text: string | null | undefined,
  isKnownGuide: (keyword: string) => Promise<boolean>
): Promise<string[]> {
  const unknown: string[] = [];
  for (const keyword of extractCtaKeywords(text)) {
    if ((LOGICAL_CTA_KEYWORDS as readonly string[]).includes(keyword)) continue;
    if (await isKnownGuide(keyword)) continue;
    unknown.push(keyword);
  }
  return unknown;
}

export function ctaKeywordWarning(unknown: string[]): string {
  if (!unknown.length) return "";
  return `\nAttention : ${unknown.join(", ")} ne correspond à aucun guide (lister_guides donne les vrais numéros) ni à APPLI ou COACHING. Corrige l'appel à l'action avant de tourner.`;
}

// Un numéro qui existe peut quand même renvoyer au mauvais guide (cas réel du
// 24 nov. 2026 : deux reels pour débutantes citaient le 123, un guide de marque
// pour coachs). L'outil répète donc le titre du guide cité, pour que la
// personne qui écrit vérifie qu'il colle au sujet, et signale un guide pensé
// pour les coachs : tout le contenu (reels, YouTube et LinkedIn depuis le
// 24/11) s'adresse aux clientes débutantes.
const COACH_GUIDE_RE = /\bcoachs?\b(?!ing)/i;
// « chez un coach », « signer avec un coach » : elle cherche un coach, elle n'en est pas un.
const CLIENT_SIDE_RE = /(?:chez|avec|besoin d'|payer|changer de|passer le cap avec|sans) ?(?:un )?coach|ton coach|coach (?:en ligne ou|humain ou|ou apprendre)|un coach ne peut pas/i;
const TRADE_RE = /sportif indépendant|activité de coach|perdre le contact client/i;

export function isCoachOrientedGuide(title: string): boolean {
  const plain = title.replace(/’/g, "'");
  return COACH_GUIDE_RE.test(plain) && (TRADE_RE.test(plain) || !CLIENT_SIDE_RE.test(plain));
}

/** Récapitulatif des guides cités : titre de chacun, et alerte si l'un s'adresse aux coachs alors que le contenu vise les clientes. */
export async function ctaGuideRecap(
  text: string | null | undefined,
  titleOf: (keyword: string) => Promise<string | null>,
  audience: "clientes" | "coachs" = "clientes"
): Promise<string> {
  const lines: string[] = [];
  const unknown: string[] = [];
  for (const keyword of extractCtaKeywords(text)) {
    if ((LOGICAL_CTA_KEYWORDS as readonly string[]).includes(keyword)) continue;
    const title = await titleOf(keyword);
    if (!title) {
      unknown.push(keyword);
      continue;
    }
    lines.push(`Guide cité : ${keyword} « ${title} ». Vérifie qu'il parle bien du sujet du script.`);
    if (audience === "clientes" && isCoachOrientedGuide(title)) {
      lines.push(`Attention : le guide ${keyword} s'adresse aux coachs, pas aux gens qui s'entraînent. Choisis un autre guide avec lister_guides.`);
    }
  }
  return ctaKeywordWarning(unknown) + (lines.length ? `\n${lines.join("\n")}` : "");
}
