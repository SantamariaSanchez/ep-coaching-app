// Studio YouTube. Ce qui aide à faire une vidéo longue qui retient :
// structure (question ou douleur d'entrée, promesse, parties annoncées à
// l'oral, récap, une seule suite), titres, description au format d'Emmanuel,
// idées de miniatures A/B, clips pour les reels et checklist de publication.
// JAMAIS de chapitres ni de timecodes : les vrais scripts de référence n'en
// ont pas (décision d'Emmanuel, 2026-10-28).
//
// Sources : Centre de commandes contenu (structures Y01 à Y16, banque de hooks
// H01 à H92, modèle de description A4), Dictionnaire EP Coaching, et les
// transcripts de référence lus en entier ou en partie (voir la page Notion
// « Ce que j'ai appris des transcripts »). Aucune source n'est jamais affichée
// à un client.
//
// Module pur, sans import serveur : utilisable côté client, serveur et dans le
// connecteur Claude. Testé dans lib/__tests__/youtube-studio.test.ts.

import { checkVocabulary, usesVous } from "@/lib/content-vocabulary";
import { INSTAGRAM_URL, SITE_URL } from "@/lib/brand-links";
import { REEL_CAPTION_FOLLOW } from "@/lib/reel-caption";

// ── Constantes de la méthode ─────────────────────────────────────────────

/** Mots par seconde en voix off de vidéo longue (guide de production YouTube). */
export const WORDS_PER_SECOND = 220 / 60;
/** Moule des titres de référence d'Emmanuel (Notion, Prompts v2) : 60 à 85 caractères. */
export const TITLE_MAX_CHARS = 85;

export interface YtStructure {
  id: string;
  name: string;
  /** Déroulé type, dans l'ordre. */
  steps: string[];
  /** Pour quel genre de sujet. */
  bestFor: string;
}

export const YT_STRUCTURES: YtStructure[] = [
  { id: "Y01", name: "Question fréquente", steps: ["Question que tout le monde se pose", "Présentation courte", "Promesse", "Nuance", "3 à 5 parties", "Cas type chiffré", "Récap", "Une seule suite"], bestFor: "Une question qui revient souvent (combien, comment, est-ce que)." },
  { id: "Y02", name: "Les N seules façons", steps: ["Chiffre fermé (pas 10, non N)", "Classées de la plus sûre à la plus rapide", "Un nom imagé par façon", "La plus forte en dernier"], bestFor: "Un sujet où tu peux fermer la liste (les raisons, les façons, les causes)." },
  { id: "Y03", name: "Les niveaux", steps: ["Débutant", "Intermédiaire", "Avancé", "À chaque niveau : l'erreur typique et ce qui débloque"], bestFor: "Quand la bonne réponse change selon l'expérience." },
  { id: "Y04", name: "Audit filmé", steps: ["Un vrai volontaire", "Questions courtes", "Verdict en une phrase", "Plan en 3 étapes", "Un mois après si possible"], bestFor: "Une assiette, une semaine, un compte de coach. Uniquement avec un vrai volontaire." },
  { id: "Y05", name: "Construction en direct", steps: ["Partage d'écran", "On construit ta diète ou ta semaine", "Mets pause", "Leçons numérotées"], bestFor: "Un outil ou une méthode à appliquer pendant la vidéo." },
  { id: "Y06", name: "Mythes en série", steps: ["5 à 7 croyances", "La part de vérité", "La vérité", "Que faire"], bestFor: "Un thème plein d'idées reçues." },
  { id: "Y07", name: "Les erreurs à ne pas refaire", steps: ["On a fait des erreurs, on les reprend", "5 erreurs", "La leçon de chacune"], bestFor: "Débutants qui répètent les mêmes erreurs." },
  { id: "Y08", name: "Questions-réponses", steps: ["Retour sur la semaine", "3 à 5 vraies questions de la communauté", "Petite morale à chaque fois"], bestFor: "Quand tu as de vraies questions reçues." },
  { id: "Y09", name: "Histoire vraie et mécanisme", steps: ["Histoire publique datée et vérifiée", "Le mécanisme qu'elle montre", "Comment l'appliquer à ton physique"], bestFor: "Une leçon qui se raconte. Jamais d'histoire inventée." },
  { id: "Y10", name: "2 situations", steps: ["Les 2 extrêmes", "À ton avis, lequel progresse le plus ?", "Le milieu qui marche"], bestFor: "Comparer 2 façons de faire." },
  { id: "Y11", name: "Étape par étape de zéro", steps: ["Situation de départ", "Je construis devant toi", "Étapes numérotées", "Plan complet"], bestFor: "Un plan complet à faire de A à Z." },
  { id: "Y12", name: "La méthode nommée", steps: ["Le nom de la méthode (Roadmap)", "Une partie par phase", "Ce qu'on y fait", "Comment savoir qu'on en sort"], bestFor: "Expliquer le cycle prise de muscle, perte de gras, maintenance." },
  { id: "Y13", name: "La contrainte principale", steps: ["Il y a que 3 raisons pour lesquelles...", "Le test pour trouver la tienne", "La solution pour chaque cas"], bestFor: "Un blocage (stagnation, motivation, ventre qui ne part pas) avec peu de causes." },
  { id: "Y14", name: "Copier ce qui marche ailleurs", steps: ["Ce que font ceux qui progressent", "Ce que tu peux copier dès demain"], bestFor: "Un sujet de méthode et d'organisation." },
  { id: "Y15", name: "Une semaine de prépa", steps: ["Ta vraie semaine de coach", "Chaque scène donne une leçon"], bestFor: "Preuve par l'exécution. Vécu documenté uniquement." },
  { id: "Y16", name: "Classement des conseils des réseaux", steps: ["Les conseils qu'on voit partout", "Notés sur 5 (utile, simple, durable)", "Le meilleur à la fin"], bestFor: "Trier les conseils viraux." },
];

export function getYtStructure(id: string | null | undefined): YtStructure | null {
  return YT_STRUCTURES.find((s) => s.id === id) ?? null;
}

export interface HookType {
  id: string;
  label: string;
  /** Un hook réel de la banque (créateur source), mécanisme à reprendre, jamais la phrase. */
  example: string;
}

/** Types de hook de la banque D4 du Centre de commandes. */
export const HOOK_TYPES: HookType[] = [
  { id: "FP", label: "Faux problème", example: "La majorité des gens pensent qu'ils ont un problème de X. C'est pas du tout le cas." },
  { id: "PX", label: "Paradoxe", example: "Tu peux t'entraîner 5 fois par semaine et ne rien prendre." },
  { id: "VD", label: "Vérité qui dérange", example: "On va pas se mentir : ton cheat meal dure un week-end entier." },
  { id: "MY", label: "Mythe", example: "J'aimerais casser un petit peu un mythe." },
  { id: "CO", label: "Ciblage", example: "Si tu fais attention à ce que tu manges mais que ton ventre part pas, n'ajoute surtout pas une séance de plus." },
  { id: "QD", label: "Question directe", example: "Est-ce que tu dois perdre ton gras avant de prendre du muscle ?" },
  { id: "MG", label: "Mise en garde", example: "Ne fais surtout pas ça en début de sèche." },
  { id: "RC", label: "Règle courte", example: "La meilleure diète, c'est celle que tu arriveras à suivre." },
  { id: "CH", label: "Chiffre fermé", example: "Il y a que trois raisons pour lesquelles tu stagnes. Pas dix. Trois." },
  { id: "CV", label: "Comparaison visuelle", example: "Ça, c'est... Ça, c'est... Et ça, c'est..." },
  { id: "PR", label: "Prédiction, choix", example: "Si tu continues comme ça, dans 6 mois t'auras le même physique. Du coup, tu dois faire un choix." },
  { id: "BC", label: "Boucle, révélation", example: "Je te le montre dans 20 secondes, mais avant, faut que tu comprennes un truc." },
  { id: "HI", label: "Histoire, point commun", example: "Ceux qui tiennent leur diète un an ont un point commun, et c'est pas la motivation." },
  { id: "AN", label: "Analogie", example: "Ton corps, c'est un peu comme un nouveau stagiaire." },
  { id: "AV", label: "Aveu, erreur", example: "Tout le monde s'est fait avoir au moins une fois." },
  { id: "CG", label: "Coup de gueule", example: "J'en ai ras le bol. Donc on va mettre les choses au clair." },
  { id: "SD", label: "Second degré", example: "Hommage à mon partenaire le plus fidèle : les courbatures du lendemain de jambes." },
];

export function getHookType(id: string | null | undefined): HookType | null {
  return HOOK_TYPES.find((h) => h.id === id) ?? null;
}

// ── Titres ───────────────────────────────────────────────────────────────

export type TitleAngle = "curiosite" | "resultat" | "erreur" | "contre_pied" | "chiffre" | "filtre";

export const TITLE_ANGLES: { id: TitleAngle; label: string; why: string }[] = [
  { id: "curiosite", label: "Curiosité", why: "Un manque à combler : le spectateur veut savoir la suite." },
  { id: "resultat", label: "Résultat", why: "Ce que la personne repart avec, concret et tenable." },
  { id: "erreur", label: "Erreur", why: "Ce qu'il faut arrêter de faire, une douleur reconnue." },
  { id: "contre_pied", label: "Contre-pied", why: "On renverse une idée reçue ou un faux problème." },
  { id: "chiffre", label: "Chiffre fermé", why: "Un nombre précis et exclusif, pas 10, non 3." },
  { id: "filtre", label: "Filtre d'audience", why: "Un titre qui parle à une seule personne et la reconnaît." },
];

export interface TitleCriterion {
  id: string;
  label: string;
  ok: boolean;
  points: number;
  hint: string;
}

export interface TitleScore {
  /** Valeur interne pour trier les candidats, jamais affichée comme une note. */
  score: number;
  /** Critères tenus sur critères évalués (ce qu'on montre au coach). */
  passed: number;
  total: number;
  criteria: TitleCriterion[];
}

const TECH_WORDS = /\b(p[ée]riodisation|hypertrophie|catabolisme|anabolisme|m[ée]tabolique|biom[ée]canique|ost[ée]oporose|aminogramme|glycog[èe]ne|thermogen[èe]se|lipolyse|sarcopénie|myofibrill\w*|leucine|mTOR)\b/i;
const CLICKBAIT = /\b(secret|incroyable|choquant|miracle|garanti[es]?|arnaque|gratuit|urgent|illimit[ée]|en 24 ?h|en 7 jours?|sans effort|magique|ultime)\b/i;
const JARGON_BANNED = /\b(mindset|scaler|game[- ]?changer|high ticket|funnel|closer|setter)\b/i;
const CONTRAST = /(\bmais\b|\barr[êe]te\b|\boublie\b|\bpourtant\b|\balors que\b|\bsans\b|\bpas\b|\bjamais\b|\bpersonne\b|\bvrai(?:e|s)?\b|\bfaux\b|\bvérité\b|\bpourquoi\b|\bpire\b|…|\.\.\.|\bet si\b|\bque\b.*\bne\b)/i;

function chars(s: string): number {
  return Array.from(s.trim()).length;
}

/** Vérifie un titre contre les critères du guide titres. */
export function scoreTitle(raw: string): TitleScore {
  const title = (raw ?? "").trim();
  const len = chars(title);
  const criteria: TitleCriterion[] = [];
  const add = (id: string, label: string, ok: boolean, points: number, hint: string) => criteria.push({ id, label, ok, points: ok ? points : 0, hint });

  add("length", `${TITLE_MAX_CHARS} caractères maximum`, len > 0 && len <= TITLE_MAX_CHARS, 20, len > TITLE_MAX_CHARS ? `Trop long (${len} caractères) : il sera coupé sur mobile.` : len === 0 ? "Titre vide." : "");
// Les vrais titres des créatrices (Notion, 24/12/2026) prennent plusieurs
  // formes : un seul moule donnait 14 titres « Tu… ? Voici… » sur 20.
  add(
    "mould",
    "Une forme de vrai titre : problème, question, avis, « sans » ou duel",
    (/^(tu|tes|ton|ta)\b/i.test(title) && /\?\s+\S/.test(title)) || /\bd[ée]butes?\b/i.test(title) || /^(?:arr[êe]te|oublie|t'as pas besoin|les questions)\b/i.test(title) || /^(pourquoi|combien|comment|que faire|est-ce que|en combien|perdre|prendre|reprendre|commencer)\b/i.test(title) || /(?:\?|à cause de ça)$/i.test(title) || /\b(?:sans|ou|vs|contre)\b/i.test(title),
    15,
    "Pars d'un vrai titre : « t'as pas besoin de… pour progresser », « si tu débutes la muscu, oublie… », « tu vas à la salle mais ton physique ne change pas ? ».",
  );
  add("not_short", "Assez précis (25 caractères ou plus)", len >= 25, 5, "Trop court pour porter une promesse.");
  add("sentence", "Vraie phrase ou vraie question, sans deux-points", !/:/.test(title) && /[a-zéèêàùç]{3,}\s+[a-zéèêàùç]{2,}/i.test(title), 15, "Pas de fragment coupé par deux-points : écris une phrase que tu dirais à voix haute.");
  add("you", "Parle à « tu » ou pose une question", /\b(tu|ton|ta|tes|t'|toi|te)\b/i.test(title) || /\?\s*$/.test(title), 15, "Le titre doit parler à une personne précise.");
  add("curiosity", "Un contraste ou un manque à combler", CONTRAST.test(title) || /\?\s*$/.test(title), 15, "Ajoute une tension : un « mais », un « pourquoi », un « pas X, mais Y ».");
  add("specific", "Un élément concret (chiffre ou objet du quotidien)", /\d/.test(title) || /\b(assiette|ventre|week-end|logbook|fessiers?|faim|charges?|séance|séries?|protéines?|créatine|muscle|muscu|maison|haltères?|physique|gras|poids|salle|diète|sèche|pas|repas|soir|matin)\b/i.test(title), 10, "Un chiffre ou un objet du quotidien rend le titre précis.");
  add("simple_words", "Mots simples, aucun mot technique en tête", !TECH_WORDS.test(title) && !JARGON_BANNED.test(title), 10, "Remplace le mot technique par le mot du quotidien.");
  add("no_clickbait", "Aucune promesse mensongère ni mot d'appât", !CLICKBAIT.test(title), 10, "Retire les mots d'appât : le titre doit être tenu dans la vidéo.");
  const capsWords = (title.match(/\b[A-ZÉÈÀ]{2,}\b/g) ?? []).length;
  add("clean", "Pas de tiret cadratin, un seul mot en MAJUSCULES au plus", !/[—–]/.test(title) && capsWords <= 1, 0, "Pas de tiret cadratin, et un seul mot en majuscules (VRAIMENT, ET, BEAUCOUP).");

  let score = criteria.reduce((n, c) => n + c.points, 0);
  const clean = criteria.find((c) => c.id === "clean");
  if (clean && !clean.ok) score = Math.max(0, score - 15);
  const evaluated = criteria;
  return { score: Math.min(100, score), passed: evaluated.filter((c) => c.ok).length, total: evaluated.length, criteria };
}

export interface TitleCandidate {
  text: string;
  angle: TitleAngle;
  score: number;
}

export interface TitleInput {
  /** Le sujet en quelques mots (ex. « perdre du ventre »). */
  subject?: string;
  /** La douleur du spectateur, à la 2e personne (ex. « tu fais des abdos tous les soirs »). */
  pain?: string;
  /** Le résultat visé (ex. « perdre ton ventre »). */
  result?: string;
  /** L'erreur à arrêter, à l'infinitif (ex. « faire des abdos pour perdre du ventre »). */
  mistake?: string;
  /** L'idée reçue (ex. « manger le soir fait grossir »). */
  myth?: string;
  /** La vérité qui la renverse (ex. « ton total de la semaine décide »). */
  truth?: string;
  /** Le nombre de raisons, d'erreurs ou d'étapes. */
  count?: number;
  /** Le public visé pour un titre filtre (ex. « t'as 30 ans et tu commences la muscu »). */
  audience?: string;
  /** Le mécanisme peu connu qui explique le résultat (ex. « la surcharge progressive »), d'après Jake Trinder : le résultat donne la demande, le mécanisme donne une raison neuve de cliquer. */
  mechanism?: string;
}

function cap(s: string): string {
  const t = s.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

function clean(s: string | undefined): string {
  return (s ?? "").trim().replace(/[.!?…]+$/g, "").replace(/\s+/g, " ");
}

/**
 * Candidats de titres par angle, avec leur note. Les gabarits viennent de
 * mécanismes observés dans les références (titres de Yomi Denzel, Marvin
 * Ndiaye, ThePrepDad, Hormozi), jamais de phrases recopiées.
 */
export function generateTitles(input: TitleInput): TitleCandidate[] {
  const subject = clean(input.subject);
  const pain = clean(input.pain);
  const result = clean(input.result);
  const mistake = clean(input.mistake);
  const myth = clean(input.myth);
  const truth = clean(input.truth);
  const audience = clean(input.audience);
  const mechanism = clean(input.mechanism);
  const n = input.count && input.count >= 2 && input.count <= 9 ? Math.round(input.count) : null;
  const out: { text: string; angle: TitleAngle }[] = [];
  const push = (angle: TitleAngle, text: string) => {
    const t = text.replace(/\s+/g, " ").trim();
    if (t) out.push({ angle, text: t });
  };

  // Formes des titres gardés par Emmanuel le 24/12/2026 : un avis, une question
  // qu'elle se pose, « sans », « quand tu débutes ». Il a refusé les
  // « Voici ce qui te bloque », « Voilà pourquoi » et « VRAIMENT ».
  if (pain) {
    const p = cap(pain);
    push("curiosite", `${p} mais ton physique ne change pas ?`);
    push("curiosite", `${p} et rien ne bouge ? Regarde d'abord ça`);
  }
  if (subject) push("curiosite", `Ce que personne te dit sur ${subject} quand tu débutes`);
  if (result) push("curiosite", `Pourquoi tu n'arrives pas à ${result.replace(/^(?:à )/, "")}`);

  // Résultat
  if (result) {
    push("resultat", `${cap(result)} quand tu débutes, c'est possible`);
    push("resultat", `Comment ${result} sans y passer ta vie`);
  }

  // Erreur
  if (mistake) {
    push("erreur", `Tu vas à la salle ? Arrête de ${mistake}`);
    push("erreur", result ? `T'as pas besoin de ${mistake} pour ${result}` : `T'as pas besoin de ${mistake} pour progresser`);
  }
  if (n && subject) push("erreur", `Les ${n} erreurs que tout le monde fait avec ${subject}`);

  // Contre-pied : un avis, dit à la première personne
  if (myth) {
    push("contre_pied", `${cap(myth)} ? Moi je pense pas`);
    push("contre_pied", `Si tu vas à la salle, oublie « ${myth} »`);
  }
  if (mechanism && (result || subject)) push("contre_pied", `Si tu comprends pas ${mechanism}, tu comprends pas ${subject || result}`);
  if (myth && truth) push("contre_pied", `Tu penses que ${myth}. En vrai, ${truth}`);

  // Chiffre fermé
  if (n && subject) {
    push("chiffre", `${n} questions sur ${subject} que t'oses pas poser`);
    push("chiffre", `${n} choses à savoir sur ${subject} avant de commencer`);
  }

  // Filtre d'audience
  if (audience) push("filtre", `Si ${audience}, commence par là`);

  const seen = new Set<string>();
  const scored: TitleCandidate[] = [];
  for (const c of out) {
    const key = c.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    scored.push({ ...c, score: scoreTitle(c.text).score });
  }
  scored.sort((a, b) => b.score - a.score);
  // Le meilleur de chaque angle d'abord, pour garder un candidat par angle, puis le reste par note.
  const picked = new Set<TitleCandidate>();
  for (const a of TITLE_ANGLES) {
    const best = scored.find((c) => c.angle === a.id);
    if (best) picked.add(best);
  }
  for (const c of scored) if (picked.size < 10) picked.add(c);
  return [...picked].sort((a, b) => b.score - a.score).slice(0, 10);
}

// ── Miniatures ───────────────────────────────────────────────────────────

export interface ThumbnailConcept {
  id: "face_objet" | "avant_apres_idee" | "objet_seul";
  label: string;
  composition: string;
  emotion: string;
  contrast: string;
  /** Texte court optionnel, 2 à 4 mots, qui crée une tension avec le titre. */
  textOptions: string[];
}

export interface ThumbnailIdeas {
  concepts: ThumbnailConcept[];
  abTest: string[];
  rules: string[];
}

const OBJECTS: [RegExp, string][] = [
  [/balance|poids|kilo/i, "une balance de salle de bain, grosse, au premier plan"],
  [/ventre|taille|abdos/i, "un mètre ruban autour de la taille, en gros plan"],
  [/prot[ée]ine|whey|assiette|manger|repas|diète|calorie|week-end|écart/i, "une assiette vue de dessus, avec un seul aliment bien lisible"],
  [/cr[ée]atine|compl[ée]ment|shaker/i, "un pot de poudre et un shaker, sans marque visible"],
  [/carnet|logbook|s[ée]rie|s[ée]ance|charge|force|stagn/i, "un logbook ouvert avec les chiffres qui se répètent"],
  [/sommeil|fatigue|motivation|craque|soir/i, "un frigo ou un placard ouvert dans la pénombre"],
];

export function thumbnailObject(subject: string): string {
  for (const [re, obj] of OBJECTS) if (re.test(subject)) return obj;
  return "un seul objet du quotidien lié au sujet, très gros, sans marque visible";
}

/** Texte de miniature : 2 à 4 mots maximum, une tension plutôt qu'une répétition du titre. */
export function thumbnailTextOptions(title: string): string[] {
  const t = title.trim();
  const opts: string[] = [];
  const num = t.match(/\b(\d+)\s+([a-zéèêàùç]+)/i);
  if (num) opts.push(`${num[1]} ${num[2]} ?`.toUpperCase());
  const neg = t.match(/\bpas\s+([a-zéèêàùç']+)/i);
  if (neg) opts.push(`PAS ${neg[1]}`.toUpperCase().replace(/'$/, ""));
  if (/pourquoi|\?/.test(t)) opts.push("LA VRAIE RAISON");
  if (/erreur|arrête|ne fais/i.test(t)) opts.push("STOP");
  if (/mythe|faux|vérité|vrai/i.test(t)) opts.push("FAUX ?");
  const uniq = Array.from(new Set(opts.map((o) => o.trim()))).filter((o) => o.split(/\s+/).length <= 4);
  return uniq.slice(0, 3);
}

/** Les 7 vérifications d'une miniature posée à côté de la concurrence. */
export const FEED_CHECKS = [
  "elle ressort du fil ?",
  "elle se lit tout de suite à la taille d'un téléphone ?",
  "on voit en un coup d'œil pour qui c'est ?",
  "on voit ce qu'elle y gagne ?",
  "elle y croit ?",
  "elle donne envie de lire le titre ?",
  "titre et miniature racontent la même histoire ?",
];

export function thumbnailIdeas(input: { title: string; subject?: string }): ThumbnailIdeas {
  const subject = `${input.subject ?? ""} ${input.title}`;
  const obj = thumbnailObject(subject);
  const textOptions = thumbnailTextOptions(input.title);
  const concepts: ThumbnailConcept[] = [
    {
      id: "face_objet",
      label: "Visage et objet",
      composition: `Toi à gauche, buste cadré serré, regard caméra ; à droite ${obj}. Un seul sujet par côté, rien d'autre dans le cadre.`,
      emotion: "Doute ou agacement franc, sourcil levé : tu sais quelque chose que le spectateur ignore.",
      contrast: "Fond sombre uni, une seule couleur d'accent sur l'objet, visage bien éclairé.",
      textOptions,
    },
    {
      id: "avant_apres_idee",
      label: "2 côtés, l'idée reçue contre la réalité",
      composition: "Cadre coupé en 2 : à gauche ce que le spectateur croit, à droite ce qui est vrai, avec le même objet photographié des 2 côtés.",
      emotion: "Calme et sûr à droite, scepticisme à gauche.",
      contrast: "Côté idée reçue désaturé, côté vérité plus clair avec l'accent de couleur.",
      textOptions,
    },
    {
      id: "objet_seul",
      label: "Objet seul, très gros plan",
      composition: `Sans visage : ${obj}, remplissant les deux tiers du cadre, avec une zone vide pour respirer.`,
      emotion: "La tension vient de l'objet seul : on se demande pourquoi il est là.",
      contrast: "Fond uni très différent de la couleur de l'objet.",
      textOptions: [],
    },
  ];
  return {
    concepts,
    abTest: [
      "Garde le même titre et ne change qu'une variable à la fois entre la miniature A et la miniature B (soit l'expression du visage, soit l'objet, soit le texte).",
      "Si ta chaîne propose le test de miniatures dans YouTube Studio, lance A contre B pendant la première semaine. Sinon, garde A et remplace par B au bout de 7 jours si la vidéo est sous ta moyenne.",
      "Décide sur les clics par affichage, pas sur les vues du premier jour.",
      "Avant de publier, note où tu attends la vidéo par rapport à tes 10 dernières. Si elle démarre nettement sous cette attente, passe à la miniature suivante ; si elle fait mieux que prévu, ne touche à rien.",
    ],
    rules: [
      "Lisible en 1 seconde à la taille d'un timbre : un sujet principal, un contraste fort.",
      "Une image prise en plein milieu, pas une pose : toi en train de parler ou de faire le geste, pour qu'elle ait l'impression de cliquer pour relancer la scène. Jamais le sourire face caméra pouce levé.",
      "Principalement visuelle. Si tu ajoutes un texte : 2 à 4 mots maximum, qui ajoute une tension au titre au lieu de le répéter.",
      "Garde les vraies proportions du visage et du corps. Aucun logo, aucun chiffre ni élément de preuve qui ne figure pas dans la vidéo.",
      "Les 5 premières secondes de la vidéo tiennent la promesse du titre et de la miniature, dites et montrées à l'image.",
      // Méthode « chaîne à partir de zéro » (dépôt du 11/12) : trois concepts
      // vraiment différents, testés dans un faux fil d'accueil.
      "3 concepts vraiment différents (pas 3 versions du même), chacun assez fort pour que tu hésites entre eux.",
      "Si tu ne trouves pas de miniature claire pour l'idée, change d'idée avant de tourner : une idée qu'on ne sait pas montrer en une image ne sera pas cliquée.",
      ...FEED_CHECKS.map((c) => `Dans un faux fil d'accueil, à côté des vidéos concurrentes : ${c}`),
    ],
  };
}

// ── Plan de la vidéo (chronologie, relances) ─────────────────────────────

export interface BlueprintSegment {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  words: number;
  note: string;
}

export interface RetentionBeat {
  atSec: number;
  kind: "relance" | "rappel_ressource";
  idea: string;
}

export interface VideoBlueprint {
  durationSec: number;
  totalWords: number;
  segments: BlueprintSegment[];
  beats: RetentionBeat[];
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

/**
 * Ce qui relance l'attention dans les vraies vidéos : quelque chose de neuf,
 * jamais une formule (« retiens bien », « je m'explique », « ça change tout »).
 */
const RELANCE_IDEAS = [
  "La question qu'elle se pose à cet endroit, dite avec ses mots.",
  "Un exemple avec un vrai chiffre.",
  "Ton avis, dit franchement.",
  "Un moment de l'histoire où ça se passe mal.",
  "Un cas où ton conseil ne marche pas.",
  "Un geste qu'elle peut faire tout de suite.",
];

/**
 * Chronologie d'une vidéo longue : hook 0-30 s, promesse, plan, N parties,
 * une seule suite à la fin, sans récap ; avec du neuf toutes les 2 à 3 minutes, la
 * première chose utile avant une minute, et
 * l'appli montrée au premier tiers.
 */
export function buildVideoBlueprint(input: { durationMin?: number; parts?: number }): VideoBlueprint {
  const durationMin = Math.min(16, Math.max(5, input.durationMin ?? 7));
  const parts = Math.min(6, Math.max(3, Math.round(input.parts ?? 4)));
  const durationSec = Math.round(durationMin * 60);
  const totalWords = Math.round(durationSec * WORDS_PER_SECOND);
  const hookEnd = 30;
  const promiseEnd = 60;
  const endLen = 45;
  const bodyStart = promiseEnd;
  const bodyEnd = durationSec - endLen;
  const partLen = (bodyEnd - bodyStart) / parts;
  const w = (a: number, b: number) => Math.round((b - a) * WORDS_PER_SECOND);

  const segments: BlueprintSegment[] = [
    { id: "hook", label: "Hook", startSec: 0, endSec: hookEnd, words: w(0, hookEnd), note: "Une douleur précise ou une question, avec les mots du spectateur. Jamais « aujourd'hui on va parler de », jamais « salut c'est » en première phrase. La promesse du titre est tenue dans les 5 premières secondes, dite et montrée à l'image (l'aperçu muet en survol doit déjà dire de quoi parle la vidéo). Le meilleur plan de la vidéo (résultat, démonstration) apparaît ici, pas seulement plus loin." },
    { id: "promesse", label: "Présentation et première chose utile", startSec: hookEnd, endSec: promiseEnd, words: w(hookEnd, promiseEnd), note: "Une phrase de présentation, ce que la personne repart avec. Pas de plan récité ni de « reste jusqu'au bout » : dis ce qu'elle saura faire, et donne une première chose utile avant la fin de la première minute. Juste assez de contexte pour qu'elle s'y intéresse, le reste plus tard. Ce qui rend cette vidéo différente des autres sur le sujet : le métier montré, le travail derrière, la preuve montrée tôt. Dis pour qui est la vidéo, et rassure celle qui doute (« même si t'as jamais mis un pied à la salle »). L'intro complète tient en 45 secondes au plus. Une nuance si besoin." },
  ];
  for (let i = 0; i < parts; i++) {
    const a = Math.round(bodyStart + i * partLen);
    const b = Math.round(bodyStart + (i + 1) * partLen);
    segments.push({
      id: `partie_${i + 1}`,
      label: i === parts - 1 ? `Partie ${i + 1} (la plus forte)` : `Partie ${i + 1}`,
      startSec: a,
      endSec: b,
      words: w(a, b),
      note: "Le problème, ce qui se passe vraiment, que faire. Un exemple chiffré vérifiable, une transition qui donne envie de la suite.",
    });
  }
  segments.push({ id: "fin", label: "Une seule suite", startSec: bodyEnd, endSec: durationSec, words: w(bodyEnd, durationSec), note: "Pas de récap de la vidéo : au plus 2 choses à faire, dans l'ordre, et la phrase du début redite. Une seule direction. Si la vidéo qui suit est déjà en ligne : « Aujourd'hui t'as réglé X. Il reste Y, et je te le montre dans cette vidéo juste ici. » Sinon, l'appli (lien dans la description). L'abonnement en une phrase au plus. La question va dans le commentaire épinglé, l'audit reste dans la description." });

  const beats: RetentionBeat[] = [];
  let ri = 0;
  for (let t = bodyStart + 100; t < bodyEnd; t += 130) {
    beats.push({ atSec: t, kind: "relance", idea: RELANCE_IDEAS[ri % RELANCE_IDEAS.length] });
    ri++;
  }
  beats.push({ atSec: Math.round(durationSec / 3), kind: "rappel_ressource", idea: "Montre l'appli au moment où elle se demande comment faire ça chez elle, une seule fois, avec des mots propres à ce sujet." });
  beats.sort((a, b) => a.atSec - b.atSec);

  return { durationSec, totalWords, segments, beats };
}

// ── Repères de découpe (utilisés par l'audit et les clips) ───────────────

const ORDINAL = "(?:premi(?:er|ère)|deuxi[èe]me|troisi[èe]me|quatri[èe]me|cinqui[èe]me|sixi[èe]me|septi[èe]me|dernier|dernière)";
const PART_NOUN = "(?:point|chose|erreur|raison|partie|truc|levier)";
const MARKER_RE = new RegExp(`^(?:(?:le|la|ça)\\s+)?(?:maintenant(?:,| que [^,]+,)?\\s*(?:on\\s+)?(?:passons|passe|on passe)\\s+(?:au|à la|à l')\\s*)?${ORDINAL}\\s+${PART_NOUN}\\b`, "i");
const RECAP_RE = /r[ée]capitul/i;

function paragraphs(content: string): string[] {
  return content.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

function wordCount(s: string): number {
  return (s.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length;
}

// ── Description YouTube (modèle du Centre de commandes A4) ──────

/** Les seuls liens d'une description : son site et son Instagram (Emmanuel, 01/01/2027). */
export const YT_LINKS = { site: SITE_URL, instagram: INSTAGRAM_URL };

/** Une description enregistrée avant cette règle montre les bons liens : le lien
 * de l'appli devient le site (1 seule fois), TikTok et Threads s'en vont. */
export function withSiteLinks(description: string | null): string | null {
  if (!description) return description;
  let seen = false;
  return description
    .replace(/https:\/\/(?:ep-coaching|ep-coaching-app)\.vercel\.app(?:\/s\/\w+\/auth\/client)?\/?(?=[\s).,]|$)/g, SITE_URL)
    .split("\n")
    .filter((line) => {
      if (/^(?:TikTok|Threads)\s*:\s*https:\/\/\S+$/i.test(line.trim())) return false;
      if (!line.includes(SITE_URL)) return true;
      const again = seen;
      seen = true;
      return !again;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

export const YT_WHO =
  "Je suis Emmanuel Santamaria Sanchéz, coach en ligne. J'aide les débutants à construire un corps harmonieux et à reprendre confiance, avec un vrai suivi dans la durée.";

export interface DescriptionInput {
  /** Phrase qui donne envie, avant le lien. */
  firstLine?: string;
  falseProblem: string;
  trueProblem: string;
  /** « Dans cette vidéo, je te montre... » (la fin de la phrase). */
  promise: string;
  /** Phrase règle courte qui claque. */
  rule: string;
  /** Question simple pour les commentaires. */
  question: string;
  themes: string;
  hashtags: string[];
}

/** Liens et présentation du coach qui publie (l'appli sert à plusieurs
 * coachs) ; sans réglage, ceux du compte fondateur. */
export interface DescriptionBrand {
  links?: Partial<typeof YT_LINKS>;
  who?: string;
}

export function buildYoutubeDescription(d: DescriptionInput, brand: DescriptionBrand = {}): string {
  const links = { ...YT_LINKS, ...Object.fromEntries(Object.entries(brand.links ?? {}).filter(([, v]) => typeof v === "string" && v.trim())) };
  const who = brand.who?.trim() || YT_WHO;
  // La première ligne mène au site, jamais à un guide.
  const first = d.firstLine?.trim() || "Pour suivre tes séances et tes repas, mon application (60 jours d'essai) :";
  const lines: string[] = [
    `${first}\n${links.site}`,
    `${d.falseProblem.charAt(0).toUpperCase()}${d.falseProblem.slice(1).replace(/[.?!]*$/, "")}. ${d.trueProblem} Dans la vidéo, je te montre ${d.promise.replace(/^je te montre /i, "")}`,
    d.rule,
    d.question,
    `Abonne-toi si tu veux plus de vidéos sur ${d.themes}.`,
  ];
  lines.push(
    `Mon Instagram :\n${links.instagram}`,
    who,
    d.hashtags.slice(0, 5).map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" "),
  );
  return lines.join("\n\n");
}

export interface DescriptionIssue {
  id: string;
  ok: boolean;
  text: string;
}

/** Contrôle d'une description YouTube contre le modèle de description. */
export function checkDescription(desc: string | null | undefined): DescriptionIssue[] {
  const d = (desc ?? "").trim();
  const firstLines = d.split("\n").slice(0, 3).join("\n");
  const links = d.match(/https?:\/\/\S+/g) ?? [];
  const checks: DescriptionIssue[] = [
    { id: "empty", ok: d.length > 0, text: "La description est écrite." },
    { id: "site_first", ok: /https:\/\/coachingep\.com/.test(firstLines), text: "La première ligne mène à ton site." },
    { id: "no_guide", ok: !/\/ressources\/|\/g\/\d|guides? gratuit/i.test(d), text: "Aucun guide dans la description : il s'ouvre seulement avec le lien envoyé en DM." },
    { id: "clean_links", ok: links.every((l) => !/[?&](utm_|ref=)/.test(l)), text: "Les liens sont nus, sans paramètre." },
    { id: "subscribe", ok: /abonne/i.test(d), text: "Une phrase d'abonnement." },
    { id: "question", ok: /\?/.test(d), text: "Une question pour les commentaires." },
    { id: "only_links", ok: links.every((l) => /^https:\/\/(?:coachingep\.com|(?:www\.)?instagram\.com)(?:\/|[).,]*$)/.test(l)), text: "Les seuls liens sont ton site et ton Instagram." },
    { id: "who", ok: /\bje suis\b/i.test(d), text: "Le « qui je suis » avec ton nom public." },
    { id: "hashtags", ok: (d.match(/#[\p{L}\p{N}_]+/gu) ?? []).length >= 3 && (d.match(/#[\p{L}\p{N}_]+/gu) ?? []).length <= 5, text: "3 à 5 hashtags." },
    { id: "forbidden", ok: !/[—–]/.test(d) && !/lien en bio/i.test(d) && !/commente\s+\d{3}/i.test(d) && !/\b\d{1,2}:\d{2}\b/.test(d), text: "Pas de tiret cadratin, de « lien en bio », de « commente un numéro » ni de chapitres horodatés." },
  ];
  return checks;
}

// ── Analyse d'un script (rétention, structure, règles de marque) ─────────

export interface ScriptCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface ScriptAnalysis {
  /** Points tenus sur points relevés (pas une note : une aide de relecture). */
  passed: number;
  total: number;
  words: number;
  minutes: number;
  checks: ScriptCheck[];
  longestGapSec: number;
  /** Début (en secondes) du plus long passage sans relance. */
  longestGapAtSec: number;
}

const BANNED_OPENINGS = /^(?:salut|bonjour|hello|hey|aujourd'hui|dans cette vidéo|je suis|c'est (?:emmanuel|santamaria)|bienvenue)/i;
const INTRO_DELAY = /reste (?:bien )?jusqu'(?:au|à la)|avant de commencer|petite précision|abonne[- ]toi/i;
const LOOP_OPEN = /reste (?:bien )?jusqu'(?:au bout|au dernier|à la dernière|au point)|reste bien|je te la montre|je te la donne au point|je te r[ée]v[èe]le|je te le montre|dans quelques (?:secondes|minutes)|dans (?:vingt|20) secondes|plus tard dans cette vid[ée]o|je t'en dis pas plus|le dernier point|celui que je t'annonce|à la fin de cette vid[ée]o|c'est pas celui que tu crois/i;
const LOOP_CLOSE = /dont je te parlais|(?:celui|celle|point|truc|chose) que je t'ai (?:annonc|promis|parl)[ée]e?|que je t'avais annonc[ée]|comme promis|je t'avais dit|celui que je t'ai parl[ée]|le dernier point, celui/i;
/**
 * Phrases qui supposent qu'elle a vu les vidéos d'avant. Chaque vidéo est
 * peut-être la seule qu'elle verra : elle doit se comprendre seule.
 */
const PRIOR_VIEWING = /dans (?:ma|la|mes|les|une de mes) (?:derni[èe]re|pr[ée]c[ée]dente|ancienne)s? vid[ée]os?|dans (?:l'|un )?(?:[ée]pisode|vid[ée]o) pr[ée]c[ée]dente?|si tu me suis depuis|(?:comme )?tu le sais si tu me suis|tu me connais|les habitu[ée]e?s|comme d'habitude sur (?:la|ma) cha[îi]ne/i;
const AUDIENCE = /(?:filles?|femmes?|celles?|gens|personnes?) qui (?:d[ée]but|commenc|veulent|repren)|si (?:tu es|t'es|tu d[ée]butes|tu commences|tu reprends|tu viens de)|(?:cette vid[ée]o|c'est) (?:est )?(?:faite? )?pour (?:toi|celles)|m[êe]me si (?:tu|t')|que tu (?:d[ée]butes|sois)/i;
/** Demandes possibles à la fin : au-delà de deux, elle n'en fait aucune. */
const END_ASKS: { label: string; re: RegExp }[] = [
  { label: "abonnement", re: /abonne[- ]toi|t'abonner/i },
  { label: "commentaire", re: /en commentaires?|dans les commentaires|laisse[- ]moi un commentaire/i },
  { label: "appli", re: /appli[^\n]*description/i },
  { label: "appel", re: /r[ée]server (?:un|ton|une) |audit (?:gratuit|strat[ée]gique)/i },
  { label: "partage", re: /envoie[- ]lui|partage cette vid[ée]o/i },
  { label: "vidéo suivante", re: /vid[ée]o (?:qui s'affiche|juste ici|juste l[àa])/i },
];
/** Du neuf : une question, un chiffre, un avis, un exemple, un geste ou l'histoire qui avance. Les formules de relance ne comptent plus. */
const RELANCE = /\?|\d|\bmoi je\b|\bun jour\b|\bau bout de\b|à ce moment-là|\bet là\b|par exemple|imagine que|\bessaie\b|\bfais le test\b/i;
const RELANCE_FORMULE = /regarde bien|retiens bien|retiens (?:ça|ces|celle|celui)|[ée]coute bien|mets pause|note-le|note ça|ça change tout|dernière pièce|nerf de la guerre|tu dois te dire|je m'explique|on change de|maintenant,? (?:passons|on passe)|jusqu'ici on a parl[ée]|avant ça|hyper important|ce passage est important|tu sais ce que je fais/i;

interface Para {
  text: string;
  startWord: number;
  words: number;
}

function toParas(content: string): Para[] {
  let acc = 0;
  return paragraphs(content).map((text) => {
    const words = wordCount(text);
    const p = { text, startWord: acc, words };
    acc += words;
    return p;
  });
}

/** Audit complet d'un script YouTube : rétention, structure, règles de marque. */
/** Mots vides ignorés pour comparer le titre et l'ouverture. */
const TITLE_STOPWORDS = new Set(["comment", "pourquoi", "quand", "alors", "parce", "toujours", "jamais", "vraiment", "encore", "faire", "faut", "peux", "veux", "cette", "votre", "notre", "leurs", "avant", "après", "apres", "entre", "depuis", "pendant", "aussi", "comme", "quoi", "rien", "tout", "toute", "toutes", "tous", "plus", "moins", "sans", "avec", "dans", "sous", "c'est"]);

/** Mots porteurs d'un titre (5 lettres et plus, hors mots vides), sans accents ni majuscules. */
export function titleKeywords(title: string): string[] {
  const norm = title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const words = norm.split(/[^a-z0-9']+/).map((w) => w.replace(/^[a-z]'/, "")).filter((w) => w.length >= 5 && !TITLE_STOPWORDS.has(w));
  return Array.from(new Set(words));
}

/** Un élément concret : un nombre, un exemple, une situation à imaginer. */
const CONCRETE_RE = /\d|par exemple|imagine|prenons|concr[èe]tement|exemple :|\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt|trente|cent|mille)\s+(?:kilos?|grammes?|calories?|s[ée]ries?|s[ée]ances?|minutes?|pas|jours?|semaines?|mois|r[ée]p[ée]titions?|repas)/i;

const plainWords = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ").split(/[^a-z0-9]+/).filter(Boolean);

/**
 * La phrase de la vidéo : 7 mots d'affilée de l'ouverture, redits 2 fois après
 * elle, dont une dans le dernier cinquième. C'est ce qu'elle retient. Rien si
 * elle n'est pas redite.
 */
export function centralPhrase(content: string, size = 7): string | null {
  const w = plainWords(content);
  const opening = Math.round(w.length * 0.15);
  const end = Math.round(w.length * 0.8);
  const same = (i: number, j: number) => { for (let k = 0; k < size; k++) if (w[i + k] !== w[j + k]) return false; return true; };
  for (let i = 0; i + size <= opening; i++) {
    let again = 0;
    let last = -1;
    for (let j = opening; j + size <= w.length; j++) if (same(i, j)) { again++; last = j; }
    if (again >= 2 && last >= end) return w.slice(i, i + size).join(" ");
  }
  return null;
}

export function analyzeYoutubeScript(input: { content: string | null | undefined; durationSec?: number | null; title?: string | null }): ScriptAnalysis {
  const content = (input.content ?? "").trim();
  const paras = toParas(content);
  const words = paras.reduce((n, p) => n + p.words, 0);
  const duration = input.durationSec && input.durationSec > 60 ? input.durationSec : Math.round(words / WORDS_PER_SECOND);
  const minutes = Math.round((duration / 60) * 10) / 10;
  const checks: ScriptCheck[] = [];
  const add = (id: string, label: string, ok: boolean, detail: string, _weight?: number) => { void _weight; checks.push({ id, label, ok, detail }); };

  if (!words) return { passed: 0, total: 0, words: 0, minutes: 0, checks: [], longestGapSec: 0, longestGapAtSec: 0 };

  const wordsAt = (pct: number) => Math.round(words * pct);
  const textBetween = (fromW: number, toW: number) => paras.filter((p) => p.startWord + p.words > fromW && p.startWord < toW).map((p) => p.text).join("\n\n");
  const openingPara = paras[0]?.text ?? "";

  // 1. Hook
  add("hook_open", "Ouverture sur ton avis, une question ou un fait, pas sur une formule d'accueil", !BANNED_OPENINGS.test(openingPara), BANNED_OPENINGS.test(openingPara) ? "Ouvre sur ce que tu penses ou sur ce qu'elle vit, jamais « salut », « aujourd'hui » ou ta présentation." : "", 12);

  // 1 bis. Le titre est confirmé tout de suite (doctrine créateur : la promesse
  // du titre et de la miniature doit être confirmée dès les premières secondes).
  const title = (input.title ?? "").trim();
  if (title) {
    const keys = titleKeywords(title);
    const opening30 = textBetween(0, Math.round(30 * WORDS_PER_SECOND)).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const hit = keys.length === 0 || keys.some((k) => opening30.includes(k.slice(0, Math.max(5, k.length - 2))));
    add("title_opening", "L'ouverture confirme le sujet du titre dans les 30 premières secondes", hit, hit ? "" : `Le titre parle de « ${keys.slice(0, 3).join(", ")} » mais l'ouverture n'en dit rien : reprends le sujet du titre dès la première phrase.`, 10);
  }

  // 1 ter. Valeur rapide : un premier élément concret avant 1 minute (Evan, time-to-value).
  const firstConcrete = paras.find((p) => CONCRETE_RE.test(p.text));
  const firstConcreteSec = firstConcrete ? Math.round(firstConcrete.startWord / WORDS_PER_SECOND) : Infinity;
  add("time_to_value", "Un premier élément concret (chiffre, exemple) avant 1 minute", firstConcreteSec <= 60, firstConcreteSec <= 60 ? "" : "Donne un premier exemple ou un chiffre vérifiable plus tôt : le spectateur doit sentir la valeur vite.", 8);

  // 2. Promesse + plan dans les 90 premières secondes
  const early = textBetween(0, Math.round(90 * WORDS_PER_SECOND));
  add("promise", "Elle sait avec quoi elle repart dans les 90 premières secondes", /dans cette vid[ée]o|je te (?:dis|donne|montre|r[ée]ponds)|je r[ée]ponds|l'objectif de cette vid[ée]o|voilà ce que tu vas|à la fin,? tu (?:sauras|auras)|je vais te (?:montrer|donner|dire|expliquer|raconter)|tu vas (?:comprendre|voir|repartir)/i.test(early), "Dis concrètement ce que la personne repart avec.", 10);
  // 2 ter. L'intro donne, elle n'annonce pas (méthode du 23/12) : ni plan récité,
  // ni « reste jusqu'au bout », ni demande d'abonnement avant la première minute.
  const intro = textBetween(0, Math.round(60 * WORDS_PER_SECOND));
  add("intro_direct", "L'intro va droit au but", !INTRO_DELAY.test(intro), INTRO_DELAY.test(intro) ? "Enlève l'annonce qui fait attendre (« reste jusqu'au bout », « avant de commencer », « abonne-toi ») et donne la première chose utile à la place." : "", 8);

  // 2 bis. Pour qui : la dernière raison de partir est « c'est pas pour moi ».
  add("audience", "L'intro dit pour qui est la vidéo", AUDIENCE.test(textBetween(0, Math.round(120 * WORDS_PER_SECOND))), "Dis à qui tu parles et rassure celle qui doute (« même si t'as jamais mis un pied à la salle »).", 6);

  // 3. Une boucle ouverte est refermée (en ouvrir une reste facultatif)
  const openLoop = LOOP_OPEN.test(textBetween(0, wordsAt(0.3)));
  const closeLoop = LOOP_CLOSE.test(textBetween(wordsAt(0.45), words));
  add("loop_close", "La boucle est refermée avant la fin", !openLoop || closeLoop, openLoop && !closeLoop ? "Tu as ouvert une boucle : referme-la (« le point que je t'avais annoncé »)." : "", 6);

  // 4. L'appli est citée quand elle sert, une fois, jamais un guide (un guide ne s'ouvre qu'avec le lien envoyé en DM)
  const linkAt = paras.filter((p) => /description/i.test(p.text)).length;
  add("resource", "L'appli est citée 2 fois au plus, au moment où elle sert", linkAt <= 2, linkAt > 2 ? "Le lien en description revient trop souvent : une fois suffit." : "", 8);

  // 4 ter. L'appli est proposée au milieu, juste après un conseil utile (26/12/2026) :
  // à la toute fin, une bonne partie des gens est déjà partie.
  if (words >= 600) {
    const spots = paras.filter((p) => /appli[^\n]*description/i.test(p.text)).map((p) => (p.startWord + p.words / 2) / words);
    const middle = spots.some((x) => x >= 0.25 && x <= 0.75);
    add("app_middle", "L'appli est proposée au milieu de la vidéo, après un conseil utile", middle, middle ? "" : spots.length ? "L'appli n'arrive qu'au début ou à la fin : propose-la au milieu, juste après le conseil qu'elle règle, en 2 phrases, puis reprends la vidéo." : "La vidéo ne propose jamais l'appli : ajoute 2 phrases au milieu, juste après le conseil qu'elle règle, puis reprends la vidéo.", 8);
  }

  // 4 bis. La phrase de la vidéo revient mot pour mot : au début, au milieu, avant la fin.
  if (words >= 600) {
    const refrain = centralPhrase(content);
    add("refrain", "La phrase de la vidéo est redite mot pour mot au milieu et avant la fin", !!refrain, refrain ? "" : "Choisis la phrase qu'elle doit garder, celle de ton ouverture, et redis-la telle quelle au milieu et juste avant la fin.", 8);
  }

  // 5. Du neuf : pas plus de 90 secondes sans question, chiffre, exemple ou avis
  const markers: number[] = [0];
  for (const p of paras) if (RELANCE.test(p.text) || MARKER_RE.test(p.text) || LOOP_OPEN.test(p.text) || RECAP_RE.test(p.text.slice(0, 120)) || /petite parenth[èe]se|description|si tu ne retiens qu'une chose|ton devoir/i.test(p.text)) markers.push(p.startWord);
  markers.push(words);
  let longest = 0;
  let longestAt = 0;
  for (let i = 1; i < markers.length; i++) {
    if (markers[i] - markers[i - 1] > longest) { longest = markers[i] - markers[i - 1]; longestAt = markers[i - 1]; }
  }
  const longestSec = Math.round(longest / WORDS_PER_SECOND);
  add("relances", "Du neuf au moins toutes les 90 secondes", longestSec <= 90, longestSec > 90 ? `${fmtTime(longestSec)} sans rien de neuf : ajoute une question qu'elle se pose, un exemple ou ton avis.` : "", 14);

  const formules = content.match(new RegExp(RELANCE_FORMULE.source, "gi")) ?? [];
  add("formules", "Aucune formule de relance toute faite", formules.length <= 1, formules.length > 1 ? `${formules.length} formules (« ${Array.from(new Set(formules.map((f) => f.toLowerCase()))).slice(0, 3).join(" », « ")} ») : enlève-les, dis directement la suite.` : "", 6);

  // 5 bis. Des exemples concrets dans chaque tiers de la vidéo (doctrine : détails observables).
  if (words >= 600) {
    const thirds = [[0, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 1]].map(([a, b]) => CONCRETE_RE.test(textBetween(wordsAt(a), wordsAt(b))));
    const missing = ["le début", "le milieu", "la fin"].filter((_, i) => !thirds[i]);
    add("examples", "Des exemples concrets dans chaque tiers de la vidéo", missing.length === 0, missing.length ? `Pas d'exemple ni de chiffre dans ${missing.join(" et ")} : ajoute une situation précise ou un calcul vérifiable.` : "", 8);
  }

  // 5 ter. La vidéo tient seule : aucune phrase qui suppose les vidéos d'avant
  // (le renvoi vers une autre vidéo à la fin reste permis, c'est la suite logique).
  const body = textBetween(0, wordsAt(0.88));
  const prior = body.match(PRIOR_VIEWING);
  add("standalone", "La vidéo se comprend seule, sans avoir vu les précédentes", !prior, prior ? `« ${prior[0]} » suppose qu'elle a vu tes vidéos d'avant. Cette vidéo est peut-être la seule qu'elle verra : redonne le contexte en une phrase.` : "", 6);

  // 6. Fin
  const recap = /r[ée]capitul|si tu ne retiens qu'une chose|si tu dois retenir|en r[ée]sum[ée]/i.test(textBetween(wordsAt(0.7), words));
  add("recap", "La fin ne répète pas la vidéo", !recap, recap ? "Enlève le récap : elle vient de l'entendre. Finis sur un geste à faire." : "", 6);
  const end = textBetween(wordsAt(0.88), words);
  const asks = END_ASKS.filter((a) => a.re.test(end)).map((a) => a.label);
  add("end_asks", "Une seule suite en fin de vidéo (2 demandes au plus)", asks.length >= 1 && asks.length <= 2, asks.length > 2 ? `${asks.length} demandes à la suite (${asks.join(", ")}) : garde la vidéo suivante ou l'appli, et l'abonnement en une phrase. La question va en commentaire épinglé, l'audit reste dans la description.` : asks.length === 0 ? "Donne une suite : la vidéo qui règle le problème d'après, ou l'appli." : "", 6);

  // 9. Règles de marque
  const issues = checkVocabulary(content).filter((i) => !i.why.startsWith("Interdit (sauf pour la dénoncer)"));
  const brand: string[] = issues.map((i) => i.why);
  if (usesVous(content)) brand.push("Vouvoiement : tutoie partout");
  if (/\[CHAPITRE|\b\d{1,2}:\d{2}\b/.test(content)) brand.push("Chapitre ou timecode écrit dans le texte parlé : retire-le, les vrais scripts n'en ont jamais");
  if (/\bSantamaria Sanchéz\b/.test(content) && !/Emmanuel Santamaria Sanchéz/.test(content)) brand.push("Nom public : « Emmanuel Santamaria Sanchéz »");
  if (/commente\s+(?:le\s+)?(?:num[ée]ro\s+)?\d{3,4}\b/i.test(content)) brand.push("Pas de « commente un numéro » sur YouTube");
  const uniq = Array.from(new Set(brand));
  add("brand", "Règles de marque et vocabulaire respectés", uniq.length === 0, uniq.join(" ; "), 9);

  return { passed: checks.filter((c) => c.ok).length, total: checks.length, words, minutes, checks, longestGapSec: longestSec, longestGapAtSec: Math.round(longestAt / WORDS_PER_SECOND) };
}

// ── Clips (reels dérivés d'une vidéo longue) ─────────────────────────────

export const CLIP_CTA = "Commente « VIDEO » pour recevoir la vidéo complète";

export interface ClipPlan {
  n: number;
  /** Position approximative dans la vidéo, en secondes. */
  atSec: number;
  words: number;
  seconds: number;
  text: string;
  /** 4 titres hook (texte à l'écran), 3 à 7 mots, sans ponctuation. */
  hooks: string[];
  description: string;
  /** Le début de la vidéo, à publier tel quel : rien à refilmer. */
  intro?: true;
}

function sentences(text: string): string[] {
  return text.replace(/\n+/g, " ").split(/(?<=[.?!])\s+/).map((s) => s.trim()).filter(Boolean);
}

function punch(s: string): number {
  let n = 0;
  if (/\bpas\b|\bjamais\b|\bpersonne\b|\bfaux\b|\ben réalité\b|\ben vrai\b|\bmais\b|\bsauf que\b/i.test(s)) n += 2;
  if (/\d/.test(s)) n += 1;
  if (/\?/.test(s)) n += 1;
  if (/\btu\b|\bton\b|\bta\b|\btes\b/i.test(s)) n += 1;
  return n;
}

function stripPunct(s: string): string {
  return s.replace(/["«»“”()[\]]/g, "").replace(/[.,:;!?…]+/g, " ").replace(/\s+/g, " ").trim();
}

/** 4 titres hook à partir des seuls mots du passage. */
export function clipHooks(text: string): string[] {
  const clauses: { t: string; sc: number }[] = [];
  for (const s of sentences(text)) {
    const parts = s.split(/[,:;]\s+|\s+(?:mais|et que|parce que)\s+/i).concat([s]);
    for (const part of parts) {
      const t = stripPunct(part).replace(/^(?:et|mais|donc|alors|ou|puis|car|sauf que)\s+/i, "");
      const n = t.split(/\s+/).length;
      if (n >= 3 && n <= 7) clauses.push({ t, sc: punch(part) + (n >= 4 ? 1 : 0) });
    }
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const c of clauses.sort((a, b) => b.sc - a.sc)) {
    const key = c.t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c.t.charAt(0).toUpperCase() + c.t.slice(1));
    if (out.length === 4) break;
  }
  return out;
}

/** Les derniers mots d'un passage : l'endroit exact où couper au montage. */
export function lastWords(text: string, n = 6): string {
  return text.trim().replace(/[\s«»".!?…]+$/, "").split(/\s+/).slice(-n).join(" ").replace(/^[«»",;:]\s*/, "");
}

/** Une seule demande, puis la ligne d'abonnement de tous les reels. */
const CLIP_DESCRIPTION = `${CLIP_CTA}\n\n${REEL_CAPTION_FOLLOW}`;

/** Un reel dure entre 1 et 2 minutes (décision d'Emmanuel, 24/12/2026), un extrait aussi. */
const CLIP_WORDS = { min: Math.round(60 * 2.6), max: Math.round(120 * 2.6) };

/**
 * Passages de 1 à 2 minutes à sortir en reels, avec 4 titres hook et la légende.
 * Le premier est le début de la vidéo, coupé pendant qu'elle attend la suite.
 */
export function deriveClips(content: string | null | undefined, durationSec?: number | null, max = 6): ClipPlan[] {
  const paras = toParas((content ?? "").trim());
  const total = paras.reduce((n, p) => n + p.words, 0);
  if (total < 400) return [];
  const duration = durationSec && durationSec > 60 ? durationSec : Math.round(total / WORDS_PER_SECOND);
  let introEnd = 0;
  for (let words = 0; introEnd < paras.length && words < CLIP_WORDS.min; introEnd++) words += paras[introEnd].words;
  const candidates: { start: number; end: number; score: number }[] = [];
  for (let i = introEnd; i < paras.length - 3; i++) { // la fin porte les demandes
    const p = paras[i];
    if (/description|abonne|r[ée]capitul|je suis coach/i.test(p.text)) continue; // ni les demandes ni la présentation
    let words = 0;
    let end = i;
    while (end < paras.length && words < CLIP_WORDS.min) {
      if (/description|abonne|r[ée]capitul/i.test(paras[end].text)) break;
      words += paras[end].words;
      end++;
    }
    if (words < CLIP_WORDS.min || words > CLIP_WORDS.max) continue;
    const text = paras.slice(i, end).map((q) => q.text).join(" ");
    const sc = sentences(text).reduce((n, s) => n + punch(s), 0) + (MARKER_RE.test(p.text) ? 3 : 0);
    candidates.push({ start: i, end, score: sc });
  }
  const chosen: { start: number; end: number }[] = [{ start: 0, end: introEnd }];
  for (const c of candidates.sort((a, b) => b.score - a.score)) {
    if (chosen.length >= max) break;
    if (chosen.some((x) => c.start < x.end && c.end > x.start)) continue;
    chosen.push(c);
  }
  chosen.sort((a, b) => a.start - b.start);
  return chosen.map((c, idx) => {
    const text = paras.slice(c.start, c.end).map((q) => q.text).join("\n\n");
    const w = wordCount(text);
    return {
      n: idx + 1,
      atSec: Math.round((paras[c.start].startWord / total) * duration),
      words: w,
      seconds: Math.round(w / 2.6),
      text,
      hooks: clipHooks(text),
      description: CLIP_DESCRIPTION,
      ...(c.start === 0 ? { intro: true as const } : {}),
    };
  });
}

// ── Checklist de publication et de recyclage ─────────────────────────────

export interface ChecklistItem {
  id: string;
  group: "avant" | "tournage" | "publication" | "apres" | "recyclage";
  label: string;
}

export const PUBLISH_CHECKLIST: ChecklistItem[] = [
  { id: "filtre_offre", group: "avant", label: "Filtre avant tout : ce sujet la rapproche d'un pas de ce que le coaching lui apporte (perdre du gras, se muscler, être à l'aise à la salle). Sinon on ne tourne pas, même si l'idée est tendance" },
  { id: "rates_regardes", group: "avant", label: "Les vidéos ratées du même format regardées aussi, pas seulement celles qui ont percé : ce qui change entre les 2 est noté" },
  { id: "titre_choisi", group: "avant", label: "Titre choisi parmi plusieurs candidats (moins de 60 caractères, une vraie phrase)" },
  { id: "hooks_testes", group: "avant", label: "3 hooks écrits de 3 types différents, le plus fort gardé" },
  { id: "structure_choisie", group: "avant", label: "Structure Y choisie, différente des dernières vidéos (Journal de rotation)" },
  { id: "packaging_avant", group: "avant", label: "Titre et miniature décidés AVANT le script : c'est la promesse, la vidéo la tient" },
  { id: "criteres_acceptation", group: "avant", label: "Critères d'acceptation écrits : tout ce qui doit être vrai à la fin pour que le titre soit vrai (ils décident aussi du style de montage)" },
  { id: "guide_existe", group: "avant", label: "La fin mène à la vidéo suivante ou à l'appli, jamais à un guide" },
  { id: "miniature_ab", group: "avant", label: "2 miniatures A et B pensées (une seule variable qui change)" },
  { id: "brief_miniature", group: "avant", label: "Brief miniature écrit avant le tournage : les plans à prendre le jour J, plusieurs photos par concept (angles, expressions), jamais une capture choisie après coup" },
  { id: "relances_filmees", group: "tournage", label: "Du neuf toutes les 90 secondes et la boucle est refermée" },
  { id: "montage_rythme", group: "tournage", label: "Respirations coupées, un changement visuel à chaque nouvelle idée" },
  { id: "dix_secondes", group: "tournage", label: "Les 5 premières secondes tiennent la promesse du titre et de la miniature, dites et montrées" },
  { id: "description_collee", group: "publication", label: "Description collée : ton site en première ligne, ton Instagram, 3 à 5 hashtags" },
  { id: "miniature_posee", group: "publication", label: "Miniature A posée" },
  { id: "commentaire_epingle", group: "publication", label: "Commentaire épinglé avec la question de la vidéo" },
  { id: "playlist_fin", group: "publication", label: "Playlist, écran de fin et carte vers une seule vidéo, celle qui règle le problème d'après" },
  { id: "journal_rotation", group: "publication", label: "Ligne ajoutée au Journal de rotation" },
  { id: "retention_lue", group: "apres", label: "Courbe de rétention regardée : à quel moment ça décroche, et pourquoi" },
  { id: "ctr_lu", group: "apres", label: "Taux de clic lu source par source (accueil, suggestions, recherche) : bas à l'accueil et peu d'impressions, essaie la miniature B. S'il baisse pendant que les impressions montent, ne touche à rien" },
  { id: "diagnostic_patient", group: "apres", label: "Pas de diagnostic dans les premiers jours : les chiffres disent où regarder, pas quoi changer" },
  { id: "commentaires_positifs", group: "apres", label: "Commentaires lus : beaucoup de « meilleure vidéo sur le sujet », c'est bon signe même si les vues n'ont pas encore décollé" },
  { id: "pourquoi_note", group: "apres", label: "Pourquoi elle a marché, ou ce qui l'a freinée, noté dans Notion. Un sujet raté reste sur la carte, on y revient avec une meilleure vidéo" },
  { id: "commentaires_repondus", group: "apres", label: "Commentaires répondus, les vraies questions notées pour de prochains contenus" },
  { id: "clips_poses", group: "recyclage", label: "3 clips sortis en reels avec « Commente VIDEO pour recevoir la vidéo complète »" },
  { id: "post_ecrit", group: "recyclage", label: "Un post LinkedIn et un post Threads tirés de la vidéo" },
  { id: "carrousel", group: "recyclage", label: "Un carrousel avec les points clés" },
  { id: "mailing", group: "recyclage", label: "Mentionnée dans le prochain mailing" },
];

/** Les gestes du jour de mise en ligne, affichés dans la fiche du script. Mêmes ids que la liste complète. */
export const PUBLISH_STEPS: { id: string; label: string }[] = [
  { id: "miniature_posee", label: "Miniature posée" },
  { id: "description_collee", label: "Description collée" },
  { id: "commentaire_epingle", label: "Commentaire épinglé avec la question de la vidéo" },
  { id: "playlist_fin", label: "Écran de fin vers une seule vidéo" },
  { id: "clips_poses", label: "3 extraits sortis en reels" },
];

// ── Plan vidéo enregistré (colonne coach_scripts.video_plan) ─────────────

export interface VideoPlan {
  structure?: string;
  hookType?: string;
  hookId?: string;
  /** Titres candidats gardés par le coach (le titre retenu est coach_scripts.title). */
  titles?: string[];
  thumbA?: string;
  thumbB?: string;
  /** Phrases fortes du script, coupées pour passer en tout premier au montage. */
  opening?: string[];
  checklist?: Record<string, boolean>;
}

function str(v: unknown, max: number): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
}

export function cleanVideoPlan(raw: unknown): VideoPlan {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Record<string, unknown>;
  const plan: VideoPlan = {};
  const structure = str(r.structure, 4);
  if (structure && getYtStructure(structure)) plan.structure = structure;
  const hookType = str(r.hookType, 3);
  if (hookType && getHookType(hookType)) plan.hookType = hookType;
  const hookId = str(r.hookId, 4);
  if (hookId && /^H\d{2}$/.test(hookId)) plan.hookId = hookId;
  if (Array.isArray(r.titles)) plan.titles = r.titles.filter((t): t is string => typeof t === "string").map((t) => t.trim().slice(0, 120)).filter(Boolean).slice(0, 10);
  const thumbA = str(r.thumbA, 400);
  if (thumbA) plan.thumbA = thumbA;
  const thumbB = str(r.thumbB, 400);
  if (thumbB) plan.thumbB = thumbB;
  if (Array.isArray(r.opening)) {
    const opening = r.opening.filter((t): t is string => typeof t === "string").map((t) => t.trim().slice(0, 300)).filter(Boolean).slice(0, OPENING_MAX);
    if (opening.length) plan.opening = opening;
  }
  if (r.checklist && typeof r.checklist === "object") {
    const known = new Set(PUBLISH_CHECKLIST.map((c) => c.id));
    const list: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(r.checklist as Record<string, unknown>)) if (known.has(k) && v === true) list[k] = true;
    plan.checklist = list;
  }
  return plan;
}

/**
 * L'ouverture au montage : 3 ou 4 phrases fortes prises plus loin dans la vidéo
 * et passées avant tout le reste. Elles sont coupées dans la prise, donc elles
 * doivent exister mot pour mot dans le script (25/12/2026).
 */
export const OPENING_MAX = 4;

const flat = (t: string) => t.replace(/[’‘]/g, "'").replace(/[\s\u00a0\u202f]+/g, " ").trim().toLowerCase();

/** Moment où chaque phrase est dite. Une phrase absente du script n'est pas rendue. */
export function openingCuts(opening: string[] | undefined, content: string | null | undefined): { text: string; atSec: number }[] {
  const body = flat(content ?? "");
  return (opening ?? []).flatMap((text) => {
    const at = body.indexOf(flat(text));
    if (!flat(text) || at < 0) return [];
    return [{ text, atSec: Math.round((body.slice(0, at).match(/\S+/g)?.length ?? 0) / WORDS_PER_SECOND) }];
  });
}

/** Cases cochées automatiquement à partir de ce que le Studio sait déjà. */
export function autoChecklist(input: { title: string; description: string | null | undefined; content: string | null | undefined; plan: VideoPlan }): Record<string, boolean> {
  const auto: Record<string, boolean> = {};
  if (scoreTitle(input.title).score >= 70) auto.titre_choisi = true;
  if (input.plan.structure) auto.structure_choisie = true;
  if (input.plan.thumbA && input.plan.thumbB) auto.miniature_ab = true;
  const a = analyzeYoutubeScript({ content: input.content, title: input.title });
  if (a.checks.find((c) => c.id === "loop_close")?.ok && a.checks.find((c) => c.id === "relances")?.ok) auto.relances_filmees = true;
  return auto;
}

// ── Journal de rotation ──────────────────────────────────────────────────

export interface JournalRow {
  Sujet: string;
  Plateforme: string;
  Format: string;
  Structure: string;
  "Type de hook": string;
  "ID hook": string;
  Pilier: string;
  "Source d'inspiration": string;
  Appel: string;
  "Script id": string;
}

export function journalRow(input: { id: string; title: string; pillar?: string | null; contentFormat?: string | null; plan: VideoPlan }): JournalRow {
  return {
    Sujet: input.title,
    Plateforme: "youtube",
    Format: input.contentFormat || "face_cam",
    Structure: input.plan.structure ?? "",
    "Type de hook": input.plan.hookType ?? "",
    "ID hook": input.plan.hookId ?? "",
    Pilier: input.pillar ?? "",
    "Source d'inspiration": "",
    Appel: "description",
    "Script id": input.id,
  };
}

// ── Blueprint en texte (connecteur Claude, prompts) ──────────────────────

export function blueprintToText(bp: VideoBlueprint): string {
  const lines = [`Vidéo de ${fmtTime(bp.durationSec)} (environ ${bp.totalWords} mots à 2,3 mots par seconde).`, "", "CHRONOLOGIE"];
  for (const s of bp.segments) lines.push(`- ${fmtTime(s.startSec)} à ${fmtTime(s.endSec)} · ${s.label} (~${s.words} mots) : ${s.note}`);
  lines.push("", "RELANCES ET BOUCLES");
  for (const b of bp.beats) lines.push(`- ${fmtTime(b.atSec)} · ${b.kind.replace("_", " ")} : ${b.idea}`);
  return lines.join("\n");
}
