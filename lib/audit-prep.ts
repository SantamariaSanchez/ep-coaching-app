// « Ton audit » : préparation de l'audit stratégique par la prospecte
// (transcripts « $100M Sales Team » et Hamza Skali : une page entre la
// réservation et l'appel, avec une petite question à renvoyer). Fichier pur,
// testé dans lib/__tests__/audit-prep.test.ts.

export interface PrepQuestion {
  key: string;
  label: string;
  placeholder: string;
  max: number;
}

export const PREP_QUESTIONS: PrepQuestion[] = [
  { key: "objectif", label: "Ton objectif, en une phrase", placeholder: "Ex. : perdre du gras et me sentir bien dans mes jeans", max: 300 },
  // Le déclencheur (Audit Live 100k→300k : « on peut demander dans le
  // formulaire c'est quoi votre déclencheur ») : sans raison d'agir
  // maintenant, l'appel close rarement. Sert aussi de hook de contenu.
  { key: "declencheur", label: "Pourquoi maintenant ?", placeholder: "Ce qui t'a décidée à réserver cette semaine plutôt que dans six mois", max: 400 },
  { key: "semaine", label: "Ta semaine type", placeholder: "Cours ou travail, horaires, sommeil, sport déjà fait…", max: 600 },
  { key: "salle", label: "Où tu t'entraînes (ou voudrais t'entraîner)", placeholder: "Nom de la salle, ou à la maison avec quel matériel", max: 300 },
  { key: "deja_essaye", label: "Ce que tu as déjà essayé", placeholder: "Programmes, régimes, applis… et ce qui a coincé", max: 600 },
  { key: "hesitation", label: "Ce qui te fait hésiter", placeholder: "Le prix, le temps, la peur de ne pas tenir… tout se dit", max: 400 },
  // Quel contenu amène des appels : sert à refaire ce qui marche (Hamza Skali,
  // « pourquoi moi et quelle vidéo t'a donné envie »).
  { key: "declic", label: "La vidéo ou le post qui t'a donné envie de réserver", placeholder: "Le sujet, ou ce qui t'a parlé", max: 300 },
];

/** Ce que comprend le coaching de six mois. Seule source : la page d'accueil
 * et la page « Ton audit » l'affichent toutes les deux (Audit Live : donner les
 * composantes de l'offre pour que la prospecte se projette, sans le prix). */
export const COACHING_INCLUDES: string[] = [
  "Programme, diète et roadmap faits pour toi",
  "Un check-in chaque semaine, photos et corrections vidéo",
  "Tes questions à ton coach dans l'appli",
  "Les formations dès leur sortie",
  "Toute l'appli EP Coaching",
];

/** Ce qui se passe pendant les 30 minutes, dit simplement. */
export const AUDIT_STEPS_TEXT: string[] = [
  "On regarde où tu en es vraiment : ta semaine, ce que tu as déjà fait, ce qui coince.",
  "On fixe ce que tu veux, et en combien de temps c'est réaliste.",
  "Je te dis honnêtement si le coaching peut t'aider. Si ce n'est pas le cas, je te le dis aussi, et tu repars avec des pistes.",
];

/** Questions posées en appel, répondues avant l'appel (page « Ton audit »). */
export const AUDIT_FAQ: { q: string; a: string }[] = [
  { q: "C'est vraiment fait pour moi ?", a: "Ton programme, ta diète et ta roadmap partent de ta semaine et de ce que tu as déjà essayé. On les ajuste à chaque check-in." },
  { q: "Je n'ai jamais fait de muscu, c'est un souci ?", a: "Non. On part de ce que tu sais faire aujourd'hui." },
  { q: "Et si je ne suis pas prête à la fin de l'appel ?", a: "Tu repars avec des pistes, sans rien payer. Tu peux réfléchir, et en parler à tes parents si tu as moins de 18 ans." },
  { q: "Qu'est-ce qui se passe si on travaille ensemble ?", a: "On cale un appel de lancement pour construire ton plan, puis on fait le point chaque semaine dans l'appli." },
];

/** Réponses bornées et nettoyées ; les clés inconnues sont ignorées. */
export function cleanPrepAnswers(raw: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of PREP_QUESTIONS) {
    const v = raw[q.key];
    if (typeof v !== "string") continue;
    const t = v.replace(/\s+/g, " ").trim().slice(0, q.max);
    if (t) out[q.key] = t;
  }
  return out;
}

/** Lignes à afficher au coach (même ordre que les questions). */
export function prepLines(answers: Record<string, unknown> | null | undefined): { label: string; value: string }[] {
  if (!answers) return [];
  return PREP_QUESTIONS.flatMap((q) => {
    const v = answers[q.key];
    return typeof v === "string" && v.trim() ? [{ label: q.label, value: v }] : [];
  });
}

export function isPrepToken(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/** Page de remerciement (/merci-audit) : Calendly y renvoie la prospecte
 * juste après la réservation avec son email et l'heure du rendez-vous. On
 * retrouve SON rendez-vous seulement si les deux correspondent (l'email seul
 * ne suffit pas à ouvrir la page de préparation de quelqu'un). Tolérance de
 * 2 minutes sur l'heure. */
export function matchBooking<T extends { email: string | null; starts_at: string; status: string }>(
  rows: T[],
  email: string | null | undefined,
  startIso: string | null | undefined,
): T | null {
  const e = (email ?? "").trim().toLowerCase();
  const t = startIso ? Date.parse(startIso) : NaN;
  if (!e || !Number.isFinite(t)) return null;
  return (
    rows.find(
      (r) => r.status === "active" && (r.email ?? "").toLowerCase() === e && Math.abs(Date.parse(r.starts_at) - t) <= 120_000,
    ) ?? null
  );
}

/** Les rendez-vous Calendly des clientes déjà inscrites (appel de lancement,
 * bilans) ne sont pas des prospects : ils ne doivent ni entrer dans
 * prospect_bookings ni compter comme nouveaux leads. */
export function isProspectEvent(name: string | null | undefined): boolean {
  return !/lancement|onboarding|kick ?off|bilan|cliente/i.test(name ?? "");
}
