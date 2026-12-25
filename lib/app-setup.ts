// Personnalisation "Mon appli" (demande directe 2026-09-29) : quelques
// questions à l'arrivée (et modifiables à tout moment dans Paramètres), pour
// que chacun n'ait que ce qu'il utilise vraiment : suivis du corps, champs du
// bilan, outils du coach. Fichier partagé serveur/client (aucun import
// serveur) ; la lecture en base est dans lib/app-setup-server.ts.
//
// Règle de base : un module absent de la configuration est ACTIF. Quelqu'un
// qui n'a pas encore répondu garde l'appli complète, rien ne disparaît sans
// qu'il l'ait choisi.

import { isMaternity } from "./maternity";

export type ModuleKey =
  // Suivi du corps
  | "poids"
  | "mensurations"
  | "masse_grasse"
  | "photos"
  // Bilan quotidien
  | "sommeil"
  | "stress"
  | "digestion"
  | "faim"
  | "pas"
  | "cycle"
  // Forme du jour (optionnel)
  | "energie"
  | "humeur"
  | "hydratation"
  | "courbatures"
  | "cardio_repos"
  // Pratique
  | "entrainement"
  | "nutrition"
  | "mindset"
  | "competition"
  | "notes"
  // Veille scientifique (recherche, actualité, bibliothèque, études)
  | "science"
  // Disciplines (moteur Performances, lib/disciplines.ts)
  | "perf_course"
  | "perf_hyrox"
  | "perf_crossfit"
  | "perf_force"
  | "perf_calisthenics"
  | "perf_reeducation"
  | "perf_sante"
  | "perf_prepa"
  | "perf_maternite"
  // Coach
  | "coaching_clients"
  | "contenu"
  | "formations_vente"
  | "lives"
  | "business"
  | "equipe";

export type Modules = Partial<Record<ModuleKey, boolean>>;

export interface AppSetup {
  answers: Record<string, unknown>;
  modules: Modules;
  completed: boolean;
}

export const EMPTY_SETUP: AppSetup = { answers: {}, modules: {}, completed: false };

/** Modules désactivés par défaut (nouveautés qu'on ne force sur personne). */
const OFF_BY_DEFAULT: ModuleKey[] = [
  "masse_grasse", "competition", "energie", "humeur", "hydratation", "courbatures", "cardio_repos",
  "perf_course", "perf_hyrox", "perf_crossfit", "perf_force", "perf_calisthenics", "perf_reeducation", "perf_sante", "perf_prepa", "perf_maternite",
];

/** Disciplines du moteur Performances, avec leur module. */
export const PERF_MODULES = {
  course: "perf_course",
  hyrox: "perf_hyrox",
  crossfit: "perf_crossfit",
  force: "perf_force",
  calisthenics: "perf_calisthenics",
  reeducation: "perf_reeducation",
  sante: "perf_sante",
  prepa: "perf_prepa",
  maternite: "perf_maternite",
} as const satisfies Record<string, ModuleKey>;

/** Disciplines actives pour cette personne (ordre fixe). */
export function activeDisciplines(setup: AppSetup | null | undefined): (keyof typeof PERF_MODULES)[] {
  return (Object.keys(PERF_MODULES) as (keyof typeof PERF_MODULES)[]).filter((k) => isOn(setup, PERF_MODULES[k]));
}

export function isOn(setup: AppSetup | null | undefined, key: ModuleKey): boolean {
  const v = setup?.modules?.[key];
  if (typeof v === "boolean") return v;
  return !OFF_BY_DEFAULT.includes(key);
}

/** Le cycle : pour une femme tant qu'elle ne l'a pas coupé, pour les autres seulement s'ils l'ont demandé. */
export function showsCycle(setup: AppSetup | null | undefined, gender: string | null | undefined): boolean {
  // Enceinte ou jeune maman : seulement si elle le demande.
  return gender === "Femme" && !isMaternity(setup?.answers) ? isOn(setup, "cycle") : setup?.modules?.cycle === true;
}

// ── Questionnaire ───────────────────────────────────────────────────────

export interface ChoiceOption {
  /** Le même choix en un mot ou 2, pour la liste. */
  short?: string;
  value: string;
  label: string;
  hint?: string;
}

export interface SetupQuestion {
  key: string;
  title: string;
  subtitle?: string;
  multi: boolean;
  options: ChoiceOption[];
  /** Traduit la réponse en modules actifs/inactifs. */
  toModules?: (answer: string[]) => Modules;
  /** Question affichée seulement si... */
  showIf?: (answers: Record<string, unknown>) => boolean;
  /** Ses modules s'appliquent après ceux des autres questions (priorité). */
  applyLast?: boolean;
}

const has = (a: string[], v: string) => a.includes(v);

/** Pratiques proposées aux membres (et niches proposées aux coachs). */
export const PRACTICE_OPTIONS: ChoiceOption[] = [
  { value: "musculation", label: "Musculation", hint: "Prise de muscle, esthétique" },
  { value: "perte_gras", label: "Perte de gras", hint: "Affiner la silhouette, remise en forme" },
  { value: "bodybuilding_compet", label: "Bodybuilding de compétition", hint: "Prépa, posing, peak week" },
  { value: "force", label: "Force et powerlifting", hint: "%1RM, RPE, 1RM estimé, total, DOTS" },
  { value: "calisthenics", label: "Street workout, calisthenics", hint: "Poids du corps, lest, skills, étapes" },
  { value: "halterophilie", label: "Haltérophilie", hint: "Arraché, épaulé-jeté, total" },
  { value: "hybride", label: "Hybride", hint: "Force et endurance dans la même semaine" },
  { value: "course", label: "Course à pied", hint: "Allure, volume, records" },
  { value: "hyrox", label: "Hyrox", hint: "Stations, runs, roxzone" },
  { value: "crossfit", label: "CrossFit", hint: "WOD, benchmarks, haltéro" },
  { value: "reeducation", label: "Rééducation, reprise après blessure", hint: "Douleur, amplitude, séances" },
  { value: "sante", label: "Suivi santé renforcé", hint: "Tension, prises de sang" },
  { value: "maternite", label: "Grossesse ou post-partum", hint: "Séances adaptées, périnée" },
];

/** Questions "suivi perso" : membres, clients, et l'espace Moi des coachs. */
export const MEMBER_QUESTIONS: SetupQuestion[] = [
  {
    key: "pratique",
    title: "Qu'est-ce que tu pratiques ?",
    subtitle: "L'appli s'adapte à ton sport : elle ajoute les bons outils et cache ceux qui ne te servent à rien.",
    multi: true,
    options: PRACTICE_OPTIONS,
    applyLast: true,
    toModules: (a) => ({
      perf_course: has(a, "course") || has(a, "hybride"),
      perf_hyrox: has(a, "hyrox"),
      perf_crossfit: has(a, "crossfit"),
      perf_force: has(a, "force") || has(a, "halterophilie") || has(a, "hybride"),
      perf_calisthenics: has(a, "calisthenics"),
      perf_reeducation: has(a, "reeducation"),
      perf_sante: has(a, "sante"),
      perf_prepa: has(a, "bodybuilding_compet"),
      perf_maternite: has(a, "maternite"),
      ...(has(a, "bodybuilding_compet") ? { competition: true, photos: true, masse_grasse: true } : {}),
      ...(has(a, "perte_gras") ? { poids: true, pas: true } : {}),
    }),
  },
  {
    key: "annees",
    title: "Depuis combien de temps tu t'entraînes régulièrement ?",
    subtitle: "Ça sert à choisir le bon niveau de suivi : plus léger si tu débutes, plus fin si tu as de l'expérience.",
    multi: false,
    options: [
      { value: "jamais", label: "Pas encore, je débute" },
      { value: "moins_1", label: "Moins d'un an" },
      { value: "1_3", label: "1 à 3 ans" },
      { value: "plus_3", label: "Plus de 3 ans" },
    ],
  },
  {
    key: "historique",
    title: "Qu'as-tu déjà vécu et suivi de près ?",
    subtitle: "Coche ce qui te correspond, ça règle le niveau de détail de ton suivi. Rien à cocher si ce n'est pas ton cas.",
    multi: true,
    options: [
      { value: "prise_muscle", label: "Une phase de prise de muscle", hint: "Surplus calorique suivi" },
      { value: "deficit", label: "Une phase de déficit", hint: "Perte de gras avec suivi" },
      { value: "peak_week", label: "Une peak week" },
      { value: "competition", label: "Une compétition" },
    ],
  },
  {
    key: "corps",
    title: "Qu'est-ce que tu veux suivre sur ton corps ?",
    subtitle: "Coche tout ce qui t'intéresse, tu pourras changer plus tard.",
    multi: true,
    options: [
      { value: "poids", label: "Mon poids", hint: "Pesée du matin" },
      { value: "mensurations", label: "Mes mensurations", hint: "Tour de taille, bras, cuisses..." },
      { value: "masse_grasse", label: "Mon taux de masse grasse", hint: "Balance, pince, DEXA..." },
      { value: "photos", label: "Des photos de progression" },
    ],
    toModules: (a) => ({ poids: has(a, "poids"), mensurations: has(a, "mensurations"), masse_grasse: has(a, "masse_grasse"), photos: has(a, "photos") }),
  },
  {
    key: "bilan",
    title: "Dans ton bilan du jour, qu'est-ce qui te parle ?",
    subtitle: "Seuls ces champs te seront demandés.",
    multi: true,
    options: [
      { value: "sommeil", label: "Mon sommeil", hint: "Durée et qualité" },
      { value: "pas", label: "Mes pas" },
      { value: "stress", label: "Mon stress" },
      { value: "digestion", label: "Ma digestion" },
      { value: "faim", label: "Ma faim" },
    ],
    toModules: (a) => ({ sommeil: has(a, "sommeil"), pas: has(a, "pas"), stress: has(a, "stress"), digestion: has(a, "digestion"), faim: has(a, "faim") }),
  },
  {
    key: "forme",
    title: "Tu veux aller plus loin dans ton suivi ?",
    subtitle: "Optionnel : ajoute ce qui t'aide vraiment à comprendre ta forme.",
    multi: true,
    options: [
      { value: "energie", label: "Mon énergie", hint: "Note de 1 à 5" },
      { value: "humeur", label: "Mon moral", hint: "Note de 1 à 5" },
      { value: "hydratation", label: "Mon hydratation", hint: "Litres d'eau bus" },
      { value: "courbatures", label: "Mes courbatures", hint: "Récupération musculaire" },
      { value: "cardio_repos", label: "Mon cardio au repos", hint: "FC de repos et VFC (montre, bague)" },
    ],
    toModules: (a) => ({ energie: has(a, "energie"), humeur: has(a, "humeur"), hydratation: has(a, "hydratation"), courbatures: has(a, "courbatures"), cardio_repos: has(a, "cardio_repos") }),
  },
  {
    key: "entrainement",
    title: "Comment tu t'entraînes ?",
    multi: false,
    options: [
      { value: "salle", label: "En salle, avec un programme", short: "En salle" },
      { value: "maison", label: "À la maison ou dehors, avec un programme", short: "À la maison" },
      { value: "sans", label: "Pas d'entraînement suivi pour l'instant", short: "Aucun" },
    ],
    toModules: (a) => ({ entrainement: !has(a, "sans") }),
  },
  {
    key: "nutrition",
    title: "Et ta nutrition ?",
    multi: false,
    options: [
      { value: "tracker", label: "Je veux suivre ce que je mange", short: "Suivi", hint: "Calories et macros" },
      { value: "plan", label: "Je suis un plan alimentaire", short: "Plan" },
      { value: "sans", label: "Pas de suivi nutrition pour l'instant", short: "Aucun" },
    ],
    toModules: (a) => ({ nutrition: !has(a, "sans") }),
  },
  {
    key: "extras",
    title: "Autre chose à suivre ?",
    multi: true,
    options: [
      { value: "cycle", label: "Mon cycle menstruel" },
      { value: "mindset", label: "Mon mental", hint: "Habitudes, journal" },
      { value: "competition", label: "Je prépare une compétition" },
      { value: "notes", label: "Prendre des notes", hint: "Idées, captures, dictées, relié à Claude" },
    ],
    toModules: (a) => ({ cycle: has(a, "cycle"), mindset: has(a, "mindset"), competition: has(a, "competition"), notes: has(a, "notes") }),
  },
];

export const COACH_PLATFORMS: ChoiceOption[] = [
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "youtube", label: "YouTube" },
  { value: "facebook", label: "Facebook" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "threads", label: "Threads" },
];

export const CAREER_MODES: ChoiceOption[] = [
  { value: "independant", label: "À mon compte", hint: "Mes propres clients, ma marque" },
  { value: "marque", label: "Pour une marque de coaching", hint: "Ex. dans l'équipe EP Coaching" },
  { value: "avec_coach", label: "Avec un autre coach", hint: "En binôme ou pour un coach plus établi" },
  { value: "entreprise", label: "Mon entreprise, avec une équipe", hint: "Je recrute et je manage" },
];

/** Questions coach : façon de travailler, objectifs, plateformes. */
export const COACH_QUESTIONS: SetupQuestion[] = [
  {
    key: "career_mode",
    title: "Comment tu travailles en ce moment ?",
    subtitle: "Ça peut évoluer, tu changes quand tu veux.",
    multi: false,
    options: CAREER_MODES,
    toModules: (a) => ({ equipe: has(a, "entreprise") }),
  },
  {
    key: "niches",
    title: "Tu coaches qui, surtout ?",
    subtitle: "Ta ou tes niches. Tes clients auront directement les bons outils de suivi, et ton guide de positionnement part de là.",
    multi: true,
    options: [
      ...PRACTICE_OPTIONS,
      { value: "femmes", label: "Les femmes", hint: "Cycle, grossesse, post-partum" },
      { value: "prepa", label: "Préparation physique", hint: "Sportifs d'autres disciplines" },
      { value: "seniors", label: "Seniors, santé", hint: "Autonomie, mobilité, prévention" },
    ],
  },
  {
    key: "objectifs",
    title: "Tes objectifs du moment ?",
    subtitle: "L'appli met en avant les outils qui vont avec.",
    multi: true,
    // Appliquée après les questions de l'espace Moi : pour un coach, c'est
    // ce choix qui décide de la veille scientifique dans son menu.
    applyLast: true,
    options: [
      { value: "coacher", label: "Coacher des clients en individuel" },
      { value: "contenu", label: "Créer du contenu et grossir mon audience" },
      { value: "formations", label: "Vendre des formations" },
      { value: "lives", label: "Animer des lives et des groupes" },
      { value: "business", label: "Structurer mon business", hint: "Offre, ventes, pub, compta" },
      { value: "equipe", label: "Recruter et manager une équipe" },
      { value: "science", label: "Faire ma veille scientifique", hint: "Les études résumées et PubMed" },
    ],
    // Personnalisation (2026-10-13, retour direct : « une fille qui coache,
    // faut pas lui mettre en avant la science ») : la veille scientifique
    // n'apparaît que pour qui la coche.
    toModules: (a) => ({
      science: has(a, "science"),
      coaching_clients: has(a, "coacher"),
      contenu: has(a, "contenu"),
      formations_vente: has(a, "formations"),
      lives: has(a, "lives"),
      business: has(a, "business"),
      ...(has(a, "equipe") ? { equipe: true } : {}),
    }),
  },
  {
    key: "plateformes",
    title: "Sur quelles plateformes tu publies ?",
    subtitle: "Le Studio et tes stats ne montreront que celles-là.",
    multi: true,
    options: COACH_PLATFORMS,
    showIf: (ans) => Array.isArray(ans.objectifs) && (ans.objectifs as string[]).includes("contenu"),
  },
  {
    key: "clients_count",
    title: "Combien de clients tu suis ?",
    multi: false,
    options: [
      { value: "0", label: "Pas encore" },
      { value: "1-10", label: "1 à 10" },
      { value: "11-30", label: "11 à 30" },
      { value: "31+", label: "Plus de 30" },
    ],
    showIf: (ans) => Array.isArray(ans.objectifs) && (ans.objectifs as string[]).includes("coacher"),
  },
  {
    key: "suivi_perso",
    title: "Toi aussi, tu suis ton propre physique dans l'appli ?",
    subtitle: "Ton espace Moi : bilan, nutrition, entraînement.",
    multi: false,
    options: [
      { value: "oui", label: "Oui, je me suis moi-même" },
      { value: "non", label: "Non, l'appli me sert à coacher" },
    ],
  },
];

/** Calcule les modules à partir des réponses (questions visibles seulement). */
export function modulesFromAnswers(questions: SetupQuestion[], answers: Record<string, unknown>): Modules {
  const out: Modules = {};
  const ordered = [...questions.filter((q) => !q.applyLast), ...questions.filter((q) => q.applyLast)];
  for (const q of ordered) {
    if (q.showIf && !q.showIf(answers)) continue;
    const raw = answers[q.key];
    const arr = Array.isArray(raw) ? (raw as string[]) : typeof raw === "string" ? [raw] : null;
    if (!arr || !q.toModules) continue;
    Object.assign(out, q.toModules(arr));
  }
  return out;
}

// ── Modules -> menu ─────────────────────────────────────────────────────
// Rubriques du menu masquées quand un module est coupé (segments relatifs à
// /dashboard/client ou /dashboard/coach). Le contenu reste accessible par
// son adresse : on allège le menu, on ne verrouille rien.

const MEMBER_SEGMENTS: Partial<Record<ModuleKey, string[]>> = {
  photos: ["photos"],
  sommeil: ["tracking"],
  pas: ["steps"],
  cycle: ["cycle"],
  entrainement: ["program", "logbook"],
  nutrition: ["nutrition"],
  mindset: ["mindset"],
  notes: ["notes"],
};

const COACH_SEGMENTS: Partial<Record<ModuleKey, string[]>> = {
  science: ["science"],
  contenu: ["studio", "masterclass"],
  lives: ["live"],
  business: ["business", "business/ads", "admin/ventes"],
};

export function hiddenSegments(setup: AppSetup | null, space: "client" | "coach"): Set<string> {
  const hidden = new Set<string>();
  const personal = space === "client" ? "" : "moi/";
  // Performances : visible seulement quand une discipline est choisie, même
  // sans questionnaire rempli (rien à y montrer sinon).
  if (activeDisciplines(setup).length === 0) hidden.add(`${personal}performances`);
  if (!setup?.completed) return hidden;
  for (const [key, segs] of Object.entries(MEMBER_SEGMENTS)) {
    if (!isOn(setup, key as ModuleKey)) for (const s of segs ?? []) hidden.add(`${personal}${s}`);
  }
  if (space === "coach") {
    for (const [key, segs] of Object.entries(COACH_SEGMENTS)) {
      if (!isOn(setup, key as ModuleKey)) for (const s of segs ?? []) hidden.add(s);
    }
    // Les notes du coach vivent à /notes (pas sous Moi).
    hidden.delete("moi/notes");
    if (!isOn(setup, "notes")) hidden.add("notes");
    // Coach qui ne se suit pas lui-même : tout l'espace Moi disparaît du menu.
    if (setup.answers.suivi_perso === "non") hidden.add("moi/*");
  }
  return hidden;
}

/** Plateformes de publication choisies par un coach (toutes si non renseigné). */
export function coachPlatforms(setup: AppSetup | null): string[] {
  const p = setup?.answers?.plateformes;
  return Array.isArray(p) && p.length ? (p as string[]) : COACH_PLATFORMS.map((o) => o.value);
}
