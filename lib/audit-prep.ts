// « Ton audit » : préparation de l'audit stratégique par la prospecte
// (transcripts « $100M Sales Team » et Hamza Skali : une page entre la
// réservation et l'appel, avec une petite question à renvoyer). Fichier pur,
// testé dans lib/__tests__/audit-prep.test.ts.

export interface PrepQuestion {
  key: string;
  label: string;
  placeholder: string;
  max: number;
  /** Réponse d'un doigt : on touche, c'est gardé, on passe à la suite. */
  choices?: string[];
}

export const PREP_QUESTIONS: PrepQuestion[] = [
  // Une demande minuscule d'abord : une fois qu'on a répondu à une chose
  // facile, on répond à la suivante, et on vient à l'appel.
  { key: "jour", label: "Ton jour préféré pour t'entraîner ?", placeholder: "", max: 40, choices: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche", "Ça change tout le temps"] },
  { key: "objectif", label: "Tu voudrais quoi ?", placeholder: "Ex. : perdre du gras, prendre du muscle, tenir plus de 3 semaines", max: 300 },
  // Le déclencheur (Audit Live 100k→300k : « on peut demander dans le
  // formulaire c'est quoi votre déclencheur ») : sans raison d'agir
  // maintenant, l'appel close rarement. Sert aussi de hook de contenu.
  { key: "declencheur", label: "Pourquoi maintenant ?", placeholder: "Pourquoi tu réserves cette semaine, et pas dans 6 mois", max: 400 },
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

/** Ce qui change au fil des 6 mois. Dire « 6 mois » tout seul fait long, les
 * étapes donnent envie sans rien promettre. Repères : calibrage de 3 semaines
 * et dernier bloc de bilan (lib/engagement.ts), 3 à 4 mois avant que ça se voie
 * (lib/member-questions.ts, « quand-ca-se-voit »). */
export const COACHING_STAGES: { when: string; what: string }[] = [
  { when: "Les 3 premières semaines", what: "On cale ton plan dans ta vraie semaine, et je corrige tes mouvements." },
  { when: "Ensuite", what: "Tu mets plus lourd, et on change ce qui bloque au fur et à mesure." },
  { when: "Vers 3 à 4 mois", what: "En général, c'est là que ça commence à se voir. Ça dépend de toi et de ton point de départ." },
  { when: "Le dernier mois", what: "On fait le bilan, et tu sais continuer sans moi." },
];

/** Ce qui se passe pendant les 30 minutes, dit simplement (script Audit, lib/call-scripts.ts). */
export const AUDIT_STEPS_TEXT: string[] = [
  "Tu me racontes ta semaine, et on trouve ce qui bloque.",
  "J'écris ton plan avec toi : une priorité, et ce que tu fais la première semaine.",
  "On met ta première séance dans l'appli. Elle est à toi, coaching ou pas.",
];

/** Ses doutes, répondus avant l'appel (page « Ton audit »), du plus fréquent au
 * moins fréquent. Aucune garantie de résultat : la dernière réponse reprend les
 * CGV (articles 8 et 9), et « je démarre » se dit tant que c'est vrai. */
export const AUDIT_FAQ: { q: string; a: string }[] = [
  { q: "Je m'entraîne déjà, ça sert à quoi ?", a: "Si tu vas à la salle et que t'as pas ce que tu veux, c'est justement pour ça. On regarde ton programme, ce que tu manges et ta semaine, et on trouve ce qui bloque." },
  { q: "Et si je débute complètement ?", a: "On part de ce que tu sais faire aujourd'hui, et si je dis un mot que tu ne connais pas, tu m'arrêtes. Tu n'as rien à réviser avant l'appel." },
  { q: "Il faut que je prépare quelque chose ?", a: "Non. Ta chambre, ta cuisine en bazar, ta pause au travail, je m'en fiche complètement. Je ne suis pas là pour juger, je suis là pour comprendre ta semaine et trouver ce qui bloque." },
  // Quelqu'un qui doute de son corps hésite aussi à cause de la visio.
  { q: "Je dois allumer ma caméra ?", a: "Non, tu peux la laisser éteinte tout l'appel. Je te demanderai pas de te lever ni de montrer ton corps, on parle de ta semaine." },
  { q: "C'est vraiment fait pour moi ?", a: "Ton plan part de ta semaine et de ce que tu as déjà essayé, et on l'ajuste à chaque point de la semaine. Si je ne peux pas t'aider, je te le dis pendant l'appel." },
  { q: "Je devrais y arriver sans aide, non ?", a: "Demander de l'aide, on a l'impression d'avouer qu'on n'y arrive pas. Pour moi c'est tout l'inverse. Et ton plan est à toi : tu peux le suivre sans moi." },
  { q: "C'est toi qui me suis ?", a: "Oui. Je lis ton point chaque semaine et c'est moi qui te réponds, personne d'autre." },
  { q: "C'est quoi la différence avec tes vidéos ?", a: "Mes vidéos parlent à tout le monde. En coaching, on part de ta semaine, de ta salle et de ce que tu manges déjà. Et ton plan change quand ta vie change." },
  { q: "Tu as déjà suivi des gens ?", a: "Je démarre, tu serais dans les premières personnes que je suis. Donc j'ai pas de photos avant/après à te montrer. Juge sur l'appel : tu repars avec ton plan, et tu vois tout de suite si j'ai compris ta semaine." },
  { q: "Tu me garantis un résultat ?", a: "Non, ça dépend aussi de ta vie et de ton corps. Ce que je te dois, c'est de lire ton point, de te répondre, et de changer le plan quand il ne tient pas dans ta semaine." },
  { q: "Et si j'hésite encore à la fin de l'appel ?", a: "Tu me dis non, même au milieu de l'appel, et tu n'as pas à te justifier. Tu repars avec ton plan, sans rien payer, et tu peux revenir dans 6 mois." },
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
  return !/lancement|onboarding|kick ?off|bilan|clients?\b|cliente/i.test(name ?? "");
}
