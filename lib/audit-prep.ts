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
  { key: "objectif", label: "Tu voudrais quoi ?", placeholder: "Ex. : perdre du gras et me sentir bien dans mes jeans", max: 300 },
  // Le déclencheur (Audit Live 100k→300k : « on peut demander dans le
  // formulaire c'est quoi votre déclencheur ») : sans raison d'agir
  // maintenant, l'appel close rarement. Sert aussi de hook de contenu.
  { key: "declencheur", label: "Pourquoi maintenant ?", placeholder: "Ce qui t'a décidée à réserver cette semaine plutôt que dans 6 mois", max: 400 },
  { key: "semaine", label: "Elle ressemble à quoi, ta semaine ?", placeholder: "Cours ou travail, horaires, sommeil, sport déjà fait…", max: 600 },
  { key: "salle", label: "Tu t'entraînes où ?", placeholder: "Nom de la salle, ou à la maison avec quel matériel", max: 300 },
  { key: "deja_essaye", label: "Tu as déjà essayé quoi ?", placeholder: "Programmes, régimes, applis… et ce qui a coincé", max: 600 },
  { key: "hesitation", label: "Qu'est-ce qui te fait hésiter ?", placeholder: "Le prix, le temps, la peur de ne pas tenir… tout se dit", max: 400 },
  // Quel contenu amène des appels : sert à refaire ce qui marche (Hamza Skali,
  // « pourquoi moi et quelle vidéo t'a donné envie »).
  { key: "declic", label: "Quelle vidéo t'a donné envie de réserver ?", placeholder: "Le sujet, ou ce qui t'a parlé", max: 300 },
];

/** Ce que comprend le coaching de six mois. Seule source : la page d'accueil
 * et la page « Ton audit » l'affichent toutes les deux (Audit Live : donner les
 * composantes de l'offre pour que la prospecte se projette, sans le prix). */
export const COACHING_INCLUDES: string[] = [
  "Ton programme et ta diète, faits pour toi",
  "Un point chaque semaine, avec tes photos et tes vidéos corrigées",
  "Tes questions, et c'est moi qui réponds",
  "Les formations dès leur sortie",
  "Toute l'appli EP Coaching",
];

/** Ce qui se passe pendant les 30 minutes, dit simplement (script Audit, lib/call-scripts.ts). */
export const AUDIT_STEPS_TEXT: string[] = [
  "Tu me racontes ta semaine, et on trouve ce qui coince.",
  "J'écris ton plan avec toi : une priorité, et ce que tu fais la première semaine.",
  "On met ta première séance dans l'appli. Elle est à toi, coaching ou pas.",
];

/** Ses doutes, répondus avant l'appel (page « Ton audit »), du plus fréquent au
 * moins fréquent. Aucune garantie de résultat : la dernière réponse reprend les
 * CGV (articles 8 et 9), et « je démarre » se dit tant que c'est vrai. */
export const AUDIT_FAQ: { q: string; a: string }[] = [
  { q: "Je n'ai jamais fait de muscu, je vais comprendre ?", a: "Oui. On part de ce que tu sais faire aujourd'hui, et si je dis un mot que tu ne connais pas, tu m'arrêtes. Tu n'as rien à réviser avant l'appel." },
  { q: "Il faut que je sois prête, ou bien installée ?", a: "Non. Ta chambre, ta cuisine en bazar, ta pause au travail, je m'en fiche complètement. Je ne suis pas là pour juger, je suis là pour comprendre ta semaine et trouver ce qui coince." },
  { q: "C'est vraiment fait pour moi ?", a: "Ton plan part de ta semaine et de ce que tu as déjà essayé, et on l'ajuste à chaque point de la semaine. Si je ne peux pas t'aider, je te le dis pendant l'appel." },
  { q: "Je devrais y arriver seule, non ?", a: "Demander de l'aide, on a l'impression d'avouer qu'on n'y arrive pas. Pour moi c'est tout l'inverse. Et ton plan est à toi : tu peux le suivre sans moi." },
  { q: "C'est toi qui me suis ?", a: "Oui. Je lis ton point chaque semaine et c'est moi qui te réponds, personne d'autre." },
  { q: "C'est quoi la différence avec tes vidéos ?", a: "Mes vidéos parlent à tout le monde. En coaching, on part de ta semaine, de ta salle et de ce que tu manges déjà. Et ton plan change quand ta vie change." },
  { q: "Tu as déjà eu des clientes ?", a: "Je démarre, tu serais une de mes premières. Regarde mes vidéos, teste l'appli, et prends ton temps." },
  { q: "Tu me garantis un résultat ?", a: "Non, ça dépend aussi de ta vie et de ton corps. Ce que je te dois, c'est de lire ton point, de te répondre, et de changer le plan quand il ne tient pas dans ta semaine." },
  { q: "Et si je ne suis pas prête à la fin de l'appel ?", a: "Tu repars avec ton plan, sans rien payer. Tu peux réfléchir et en parler à qui tu veux." },
  { q: "Et si ça ne me va pas ?", a: "Tu m'écris et on arrête. Les 14 premiers jours, je te rembourse tout. Après, le mois commencé reste dû, pas les suivants." },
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
