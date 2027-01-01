// Les questions d'arrivée dans l'appli, en trois étages (Emmanuel, 24/12/2026) :
//   1. APP_QUESTIONS      : tout le monde. Chaque réponse règle quelque chose.
//   2. PRIORITY_QUESTIONS : au choix, pour aller plus loin (muscles, douleurs, jours).
//   3. COACHING_QUESTIONS : les personnes coachées. Long, mais tout sert au programme,
//      à la diète ou au suivi. Se termine par l'appel d'onboarding, qui garde les
//      questions ouvertes (lib/call-scripts.ts) : jamais deux fois la même chose.
// Fichier pur, testé dans lib/__tests__/onboarding-questions.test.ts.
import { TRAINING_RULES } from "@/lib/coaching-knowledge";
import { MATERNITY_FOOD_MESSAGE } from "@/lib/maternity";
import type { PicName } from "@/lib/pics";
import { EATING_RELATION_OPTIONS, EATING_RELATION_QUESTION } from "@/lib/eating-safety";

export type Answer = string | string[];
export type Answers = Record<string, Answer>;

export interface Option {
  value: string;
  label: string;
  pic?: PicName;
  /** « Aucune », « Rien » : seule réponse possible quand on la choisit. */
  alone?: boolean;
}

export interface Field {
  id: string;
  type: "tiles" | "list" | "chips" | "days" | "number" | "stepper" | "scale" | "date" | "text" | "area" | "photo";
  label?: string;
  options?: Option[];
  multi?: boolean;
  /** Nombre de choix au plus (« jusqu'à deux muscles »). */
  max?: number;
  min?: number;
  maxValue?: number;
  unit?: string;
  /** Valeur de départ d'un compteur ou d'une échelle. */
  start?: number;
  step?: number;
  ends?: [string, string];
  placeholder?: string;
  optional?: boolean;
  /** Une phrase affichée dès que la réponse est donnée, ou selon ce qui a été répondu. */
  said?: string | ((a: Answers) => string | null);
  showIf?: (a: Answers) => boolean;
}

export interface Question {
  id: string;
  title: string;
  /** Une ligne, seulement quand elle rassure ou change la réponse. */
  note?: string;
  chapter?: string;
  look?: boolean;
  fields: Field[];
  /** Toute la question peut être passée. */
  optional?: boolean;
  showIf?: (a: Answers) => boolean;
}

export const one = (a: Answers, id: string): string => {
  const v = a[id];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};
export const many = (a: Answers, id: string): string[] => {
  const v = a[id];
  return Array.isArray(v) ? v : v ? [v] : [];
};

export const DAYS: Option[] = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((label, i) => ({ value: String(i + 1), label }));

const PAIN: Field = {
  id: "douleurs", type: "chips", multi: true,
  options: [
    { value: "aucune", label: "Rien", alone: true },
    { value: "genou", label: "Genou" }, { value: "dos", label: "Bas du dos" }, { value: "epaule", label: "Épaule" },
    { value: "hanche", label: "Hanche" }, { value: "poignet", label: "Poignet" }, { value: "coude", label: "Coude" }, { value: "cheville", label: "Cheville" }, { value: "nuque", label: "Nuque" },
  ],
};
/** À l'arrivée : la même question, sans obligation. Son premier programme en tient compte tout de suite. */
export const PAIN_OPTIONS = PAIN.options!.filter((o) => o.value !== "aucune");
const PAIN_FIRST: Field = { ...PAIN, optional: true, label: "Quelque chose fait mal ?", options: PAIN_OPTIONS };
export const HEALTH_FIRST_MESSAGE = "Montre ton programme et tes calories à ton médecin avant de commencer.";
const HEALTH_FIRST: Field = { id: "souci", type: "chips", multi: true, optional: true, said: HEALTH_FIRST_MESSAGE, options: [{ value: "oui", label: "J'ai un souci de santé" }] };
const DIET: Field = {
  id: "regime", type: "tiles",
  options: [
    { value: "omnivore", label: "De tout", pic: "poulet" }, { value: "vegetarien", label: "Végétarien", pic: "oeuf" },
    { value: "pescetarien", label: "Poisson, sans viande", pic: "poisson" }, { value: "vegan", label: "Vegan", pic: "legume" },
  ],
};
const ALLERGIES: Field = {
  id: "allergies", type: "chips", multi: true, optional: true, label: "Allergies",
  options: [
    { value: "gluten", label: "Gluten" }, { value: "lactose", label: "Lactose" }, { value: "oeuf", label: "Œuf" }, { value: "arachide", label: "Arachide" },
    { value: "fruits-a-coque", label: "Fruits à coque" }, { value: "soja", label: "Soja" }, { value: "poisson", label: "Poisson" }, { value: "crustaces", label: "Crustacés" },
  ],
};
const STEPS: Field = {
  id: "pas", type: "chips", label: "Tes pas par jour",
  options: [
    { value: "3500", label: "Moins de 5 000" }, { value: "6500", label: "5 000 à 8 000" },
    { value: "9000", label: "8 000 à 10 000" }, { value: "12000", label: "Plus de 10 000" },
  ],
};
/** Compteur de pas moyen tant que la personne n'a pas répondu. */
export const DEFAULT_STEPS = 6500;

/** 5 ou 6 séances pour commencer, c'est souvent 0 dès la première semaine chargée. On le dit, on donne la condition pour en ajouter une (4 semaines tenues, comme comfortableSessions), et on garde son choix. */
export const BIG_START_MESSAGE = `Quand on commence, ${TRAINING_RULES.frequencyPerMuscle.start} séances suffisent pour progresser. Tu les tiens 4 semaines de suite ? Là, tu en ajoutes une.`;
const startsBig = (a: Answers) => (one(a, "annees") === "jamais" || one(a, "objectif") === "remise_en_forme") && Number(one(a, "seances")) >= 5;

const woman = (a: Answers) => one(a, "sexe") === "Femme";
/** Enceinte ou jeune maman, dit à l'arrivée ou dans la question sur le cycle. */
export const saysMaternity = (a: Answers) => woman(a) && (many(a, "maternite").includes("oui") || one(a, "cycle") === "enceinte");
const notMaternity = (a: Answers) => !saysMaternity(a);
const wantsPlan = (a: Answers) => one(a, "nourriture") === "plan";
const hasBody = (a: Answers) => ["age", "taille", "poids"].every((k) => Number(one(a, k)) > 0);

export const APP_QUESTIONS: Question[] = [
  {
    id: "objectif", title: "Qu'est-ce qui t'amène ?",
    fields: [{
      id: "objectif", type: "tiles",
      options: [
        { value: "perte_poids", label: "Perdre du gras", pic: "metre" }, { value: "prise_muscle", label: "Prendre du muscle", pic: "biceps" },
        { value: "performance", label: "Prendre de la force", pic: "kettlebell" }, { value: "sante_bien_etre", label: "Me sentir mieux", pic: "coeur" },
        { value: "remise_en_forme", label: "Reprendre doucement", pic: "pousse" },
      ],
    }],
  },
  {
    id: "annees", title: "La muscu et toi ?",
    fields: [{
      id: "annees", type: "list",
      options: [
        { value: "jamais", label: "Je commence", pic: "pousse" }, { value: "moins_1", label: "Moins d'un an", pic: "bronze" },
        { value: "1_3", label: "1 à 3 ans", pic: "argent" }, { value: "plus_3", label: "Plus de 3 ans", pic: "or" },
      ],
    }, PAIN_FIRST, HEALTH_FIRST],
  },
  {
    id: "rythme", title: "Combien de séances par semaine ?", note: "Une semaine normale, pas ta meilleure.",
    fields: [
      { id: "seances", type: "chips", said: (a) => (startsBig(a) ? BIG_START_MESSAGE : null), options: ["2", "3", "4", "5", "6"].map((v) => ({ value: v, label: v })) },
      { id: "duree", type: "chips", label: "Le temps d'une séance", options: [{ value: "30", label: "30 min" }, { value: "45", label: "45 min" }, { value: "60", label: "1 h" }, { value: "75", label: "1 h 15" }, { value: "90", label: "1 h 30" }] },
    ],
  },
  {
    id: "lieu", title: "Tu t'entraînes où ?",
    fields: [{
      id: "lieu", type: "list",
      options: [
        { value: "salle", label: "En salle", pic: "machine" }, { value: "domicile_equipe", label: "Chez moi, avec du matériel", pic: "haltere" },
        { value: "domicile_minimal", label: "Chez moi, sans rien", pic: "basket" },
      ],
    }],
  },
  {
    id: "nourriture", title: "Et pour manger ?",
    fields: [{
      id: "nourriture", type: "list",
      options: [
        { value: "calories", label: "Je veux compter mes calories", pic: "cible" }, { value: "plan", label: "Je veux un plan à suivre", pic: "logbook" },
        { value: "libre", label: "Je note juste ce que je mange", pic: "bol" },
      ],
    }],
  },
  // Elle veut un plan : il se fait tout seul à la fin, il lui faut son régime et ses allergies.
  { id: "assiette", title: "Dans ton assiette", showIf: wantsPlan, fields: [DIET, ALLERGIES] },
  {
    id: "frein", title: "Ce qui t'a déjà fait lâcher ?",
    fields: [{
      id: "frein", type: "list",
      options: [
        { value: "manque_de_temps", label: "Le temps", pic: "chrono" }, { value: "manque_de_motivation", label: "La régularité", pic: "flamme" },
        { value: "sais_pas_par_ou_commencer", label: "Je savais pas quoi faire", pic: "question" }, { value: "deja_essaye_sans_resultat", label: "Je voyais rien changer", pic: "loupe" },
      ],
    }],
  },
  {
    id: "corps", title: "Pour calculer tes besoins", optional: true,
    fields: [
      { id: "sexe", type: "chips", options: [{ value: "Femme", label: "Femme" }, { value: "Homme", label: "Homme" }] },
      // Un seul geste, pour celles que ça concerne. Ses chiffres ne servent plus : on ne lui calcule rien.
      { id: "maternite", type: "chips", multi: true, optional: true, showIf: woman, said: MATERNITY_FOOD_MESSAGE, options: [{ value: "oui", label: "Enceinte, ou jeune maman" }] },
      { id: "age", type: "number", label: "Âge", unit: "ans", min: 13, maxValue: 99, placeholder: "24", showIf: notMaternity },
      { id: "taille", type: "number", label: "Taille", unit: "cm", min: 120, maxValue: 230, placeholder: "165", showIf: notMaternity },
      { id: "poids", type: "number", label: "Poids", unit: "kg", min: 30, maxValue: 250, placeholder: "62", showIf: notMaternity },
    ],
  },
  {
    id: "relation", title: "Avec la nourriture", note: EATING_RELATION_QUESTION, showIf: (a) => hasBody(a) && notMaternity(a),
    fields: [{ id: "relation", type: "list", options: EATING_RELATION_OPTIONS.map((o) => ({ value: o.value, label: o.label })) }],
  },
  { id: "ambiance", title: "Ton appli, tes couleurs", look: true, fields: [] },
];

export const PRIORITY_QUESTIONS: Question[] = [
  {
    id: "muscles", title: "Tes muscles en priorité", note: "2 au plus. Ils passent en premier, avec plus de séries.", optional: true,
    fields: [{
      id: "muscles", type: "tiles", multi: true, max: 2,
      options: [
        { value: "Fessiers", label: "Fessiers", pic: "fessiers" }, { value: "Quadriceps", label: "Cuisses", pic: "quadriceps" },
        { value: "Ischio-jambiers", label: "Arrière des cuisses", pic: "ischios" }, { value: "Dos", label: "Dos", pic: "dos" },
        { value: "Épaules", label: "Épaules", pic: "epaules" }, { value: "Pectoraux", label: "Pecs", pic: "pectoraux" },
      ],
    }],
  },
  { id: "jours", title: "Tes jours possibles", optional: true, fields: [{ id: "jours", type: "days", multi: true, options: DAYS }] },
  { id: "assiette", title: "Dans ton assiette", optional: true, showIf: (a) => !wantsPlan(a), fields: [DIET, ALLERGIES] },
  {
    id: "quotidien", title: "Tes journées", optional: true,
    fields: [STEPS, { id: "coucher", type: "chips", label: "Tu te couches vers", options: [{ value: "22:00", label: "22 h" }, { value: "23:00", label: "23 h" }, { value: "00:00", label: "Minuit" }, { value: "01:00", label: "Plus tard" }, { value: "08:00", label: "Le matin" }] }],
  },
];


export const COACHING_QUESTIONS: Question[] = [
  // Toi
  {
    id: "identite", chapter: "Toi", title: "On se présente",
    fields: [
      { id: "prenom", type: "text", label: "Prénom" }, { id: "nom", type: "text", label: "Nom" },
      { id: "naissance", type: "date", label: "Date de naissance" },
    ],
  },
  {
    id: "corps", chapter: "Toi", title: "Ton point de départ",
    fields: [
      { id: "sexe", type: "chips", options: [{ value: "Femme", label: "Femme" }, { value: "Homme", label: "Homme" }] },
      { id: "taille", type: "number", label: "Taille", unit: "cm", min: 120, maxValue: 230, placeholder: "165" },
      { id: "poids", type: "number", label: "Poids", unit: "kg", min: 30, maxValue: 250, placeholder: "62" },
    ],
  },
  {
    id: "journees", chapter: "Toi", title: "Tes journées",
    fields: [
      { id: "metier", type: "text", label: "Travail ou études", placeholder: "Infirmière, étudiante…" },
      { id: "posture", type: "chips", label: "Tu es surtout", options: [{ value: "Assise", label: "Sur une chaise" }, { value: "Debout", label: "Debout" }, { value: "En mouvement", label: "En mouvement" }] },
      { id: "horaires", type: "chips", label: "Tes horaires", options: [{ value: "fixe", label: "Toujours les mêmes" }, { value: "variable", label: "Ça change" }, { value: "decale", label: "Nuit ou décalés" }] },
      STEPS,
    ],
  },
  // Où tu vas
  {
    id: "obj3", chapter: "Où tu vas", title: "Dans 3 mois, tu voudrais quoi ?",
    fields: [
      {
        id: "obj3_choix", type: "chips", multi: true, optional: true,
        options: [
          "Me sentir bien dans mes vêtements", "Voir mes fessiers changer", "Voir mes bras se dessiner", "Perdre du ventre", "Être à l'aise à la salle",
          "Soulever plus lourd", "Tenir le rythme", "Avoir de l'énergie", "Manger sans me prendre la tête",
        ].map((v) => ({ value: v, label: v })),
      },
      { id: "obj3", type: "area", optional: true, placeholder: "Avec tes mots" },
    ],
  },
  { id: "obj12", chapter: "Où tu vas", title: "Et dans un an ?", fields: [{ id: "obj12", type: "area", placeholder: "Même si ça te paraît loin" }] },
  {
    id: "essais", chapter: "Où tu vas", title: "Tu as déjà essayé quoi ?",
    fields: [
      {
        id: "essais", type: "chips", multi: true,
        options: [
          { value: "Rien encore", label: "Rien encore", alone: true }, ...["Un régime", "Une appli", "Un coach", "Un programme gratuit", "Les cours collectifs", "La salle, sans aide"].map((v) => ({ value: v, label: v })),
        ],
      },
      {
        id: "arret", type: "chips", multi: true, optional: true, label: "Ce qui t'a fait arrêter", showIf: (a) => many(a, "essais").some((v) => v !== "Rien encore"),
        options: ["J'avais faim", "J'avais plus d'énergie", "Je voyais rien", "Plus le temps", "Je me suis fait mal", "Je m'ennuyais", "Personne me suivait", "Ma vie a changé", "Un petit truc bête"].map((v) => ({ value: v, label: v })),
      },
    ],
  },
  // Ta santé
  {
    id: "forme", chapter: "Ta santé", title: "En ce moment",
    fields: [
      { id: "sommeil_heures", type: "stepper", label: "Heures de sommeil", unit: "h", min: 3, maxValue: 12, start: 7, step: 0.5 },
      { id: "sommeil_qualite", type: "scale", label: "Ton sommeil", ends: ["Mauvais", "Très bon"], start: 6 },
      { id: "stress", type: "scale", label: "Ton stress", ends: ["Tranquille", "Au maximum"], start: 5 },
      { id: "montre", type: "chips", label: "Montre connectée", options: [{ value: "Non", label: "Non" }, { value: "Apple Watch", label: "Apple Watch" }, { value: "Garmin", label: "Garmin" }, { value: "Oura", label: "Oura" }, { value: "Autre montre", label: "Une autre" }] },
    ],
  },
  {
    id: "sante", chapter: "Ta santé", title: "Ta santé", note: "Ton coach est le seul à lire tes réponses.",
    fields: [
      {
        id: "sante", type: "chips", multi: true,
        options: [
          { value: "Rien à signaler", label: "Rien à signaler", alone: true },
          ...["Asthme", "Tension", "Diabète", "Thyroïde", "Anémie", "SOPK", "Endométriose", "Digestion fragile", "Migraines"].map((v) => ({ value: v, label: v })),
        ],
      },
      { id: "sante_plus", type: "area", optional: true, placeholder: "Un traitement, une opération, autre chose" },
    ],
  },
  {
    id: "douleurs", chapter: "Ta santé", title: "Quelque chose fait mal ?",
    fields: [PAIN, { id: "douleurs_plus", type: "area", optional: true, placeholder: "Depuis quand, sur quel mouvement", showIf: (a) => many(a, "douleurs").some((v) => v !== "aucune") }],
  },
  {
    id: "cycle", chapter: "Ta santé", title: "Ton cycle", showIf: woman,
    fields: [
      { id: "cycle", type: "chips", options: [{ value: "regulier", label: "Régulier" }, { value: "irregulier", label: "Irrégulier" }, { value: "absent", label: "Plus de règles depuis 3 mois" }, { value: "menopause", label: "Ménopausée" }, { value: "enceinte", label: "Enceinte, ou jeune maman" }, { value: "nsp", label: "Je préfère passer" }] },
      { id: "contraception", type: "chips", label: "Contraception", options: ["Aucune", "Pilule", "Stérilet hormonal", "Stérilet cuivre", "Implant", "Autre", "Je préfère passer"].map((v) => ({ value: v, label: v })) },
    ],
  },
  // Ton assiette
  {
    id: "relation", chapter: "Ton assiette", title: "Avec la nourriture", note: EATING_RELATION_QUESTION,
    fields: [{ id: "relation", type: "list", options: EATING_RELATION_OPTIONS.map((o) => ({ value: o.value, label: o.label })) }],
  },
  {
    id: "repas", chapter: "Ton assiette", title: "Tes repas",
    fields: [
      { id: "repas_actuel", type: "stepper", label: "Repas par jour", min: 1, maxValue: 7, start: 3 },
      { id: "repas_ideal", type: "stepper", label: "Ton idéal", min: 2, maxValue: 6, start: 4 },
      { id: "sorties", type: "stepper", label: "Restos par semaine", min: 0, maxValue: 10, start: 1 },
      { id: "cuisine", type: "chips", label: "Le temps pour cuisiner", options: [{ value: "Presque pas", label: "Presque pas" }, { value: "20 minutes", label: "20 minutes" }, { value: "J'aime ça", label: "J'aime ça" }] },
    ],
  },
  {
    id: "journee_type", chapter: "Ton assiette", title: "Ce que tu as mangé hier", note: "Tout compte, même le chocolat du soir. Ici, rien n'est mal.",
    fields: [{ id: "journee_type", type: "area", placeholder: "Matin, midi, goûter, soir" }],
  },
  {
    id: "lendemain", chapter: "Ton assiette", title: "Le lendemain d'un gros repas",
    fields: [{
      id: "lendemain", type: "chips", multi: true,
      options: [
        { value: "Ça va", label: "Ça va", alone: true }, ...["Ballonnée", "Fatiguée", "Je saute un repas", "Je m'en veux un peu", "Je m'en veux beaucoup"].map((v) => ({ value: v, label: v })),
      ],
    }],
  },
  { id: "regime", chapter: "Ton assiette", title: "Tu manges de tout ?", fields: [DIET, ALLERGIES] },
  {
    id: "gouts", chapter: "Ton assiette", title: "Tes goûts",
    fields: [
      { id: "adore", type: "area", label: "J'en mangerais tous les jours", placeholder: "Pâtes, skyr, mangue…" },
      { id: "deteste", type: "area", label: "Jamais dans mon assiette", optional: true, placeholder: "Thon, champignons…" },
    ],
  },
  {
    id: "plan", chapter: "Ton assiette", title: "Tu préfères quoi ?",
    fields: [{
      id: "plan", type: "list",
      options: [
        { value: "fixe", label: "Un plan précis, je suis", pic: "logbook" }, { value: "flexible", label: "Un plan que je peux changer", pic: "bol" },
        { value: "calories", label: "Mes calories, je gère", pic: "cible" }, { value: "coach", label: "Mon coach choisit", pic: "messages" },
      ],
    }],
  },
  // Tes séances
  {
    id: "rythme", chapter: "Tes séances", title: "Tes séances par semaine",
    fields: [
      { id: "seances_actuel", type: "stepper", label: "En ce moment", min: 0, maxValue: 7, start: 1 },
      { id: "seances", type: "stepper", label: "Ce que tu peux tenir", min: 2, maxValue: 6, start: 3 },
      { id: "duree", type: "chips", label: "Le temps d'une séance", options: [{ value: "30", label: "30 min" }, { value: "45", label: "45 min" }, { value: "60", label: "1 h" }, { value: "75", label: "1 h 15" }, { value: "90", label: "1 h 30" }] },
    ],
  },
  {
    id: "jours", chapter: "Tes séances", title: "Tes créneaux",
    fields: [
      { id: "jours", type: "days", multi: true, options: DAYS },
      { id: "moment", type: "chips", multi: true, options: [{ value: "le matin", label: "Matin" }, { value: "le midi", label: "Midi" }, { value: "l'après-midi", label: "Après-midi" }, { value: "le soir", label: "Soir" }] },
    ],
  },
  {
    id: "salle", chapter: "Tes séances", title: "Tu t'entraînes où ?",
    fields: [
      { id: "lieu", type: "list", options: [{ value: "salle", label: "En salle", pic: "machine" }, { value: "domicile_equipe", label: "Chez moi, avec du matériel", pic: "haltere" }, { value: "domicile_minimal", label: "Chez moi, sans rien", pic: "basket" }] },
      { id: "nom_salle", type: "text", label: "Ta salle et sa ville", placeholder: "Basic-Fit Lyon Part-Dieu", showIf: (a) => one(a, "lieu") === "salle" },
      { id: "aise", type: "chips", label: "Là-bas", showIf: (a) => one(a, "lieu") === "salle", options: ["À l'aise", "Je sais pas où aller", "On me regarde", "J'y vais pas encore"].map((v) => ({ value: v, label: v })) },
    ],
  },
  {
    id: "photos_salle", chapter: "Tes séances", title: "Ta salle en photo", note: "Je choisis tes exercices avec les machines que tu as vraiment.", optional: true,
    showIf: (a) => one(a, "lieu") !== "domicile_minimal", fields: [{ id: "gym", type: "photo", multi: true }],
  },
  {
    id: "exercices", chapter: "Tes séances", title: "Tes exercices",
    fields: [
      { id: "routine", type: "area", label: "Ce que tu fais en ce moment", optional: true, placeholder: "Presse, tirage, tapis…" },
      { id: "aime", type: "area", label: "Tu aimes", optional: true, placeholder: "Hip thrust, poulie…" },
      { id: "evite", type: "area", label: "Tu veux éviter", optional: true, placeholder: "Burpees, squat…" },
      { id: "cardio", type: "chips", multi: true, label: "Cardio", options: [{ value: "Aucun", label: "Aucun", alone: true }, ...["Marche", "Course", "Vélo", "Escalier", "Cours collectifs"].map((v) => ({ value: v, label: v }))] },
    ],
  },
  // Nous deux
  {
    id: "photos", chapter: "Nous deux", title: "Tes photos de départ", note: "Ton coach est le seul à les voir. Ça fait plaisir de les avoir dans 3 mois.", optional: true,
    fields: [{ id: "face", type: "photo", label: "Face" }, { id: "profil", type: "photo", label: "Profil" }, { id: "dos", type: "photo", label: "Dos" }],
  },
  {
    id: "suivi", chapter: "Nous deux", title: "Si tu décroches, je fais quoi ?",
    fields: [
      { id: "relance", type: "chips", options: [{ value: "Lui écrire", label: "Tu m'écris" }, { value: "L'appeler", label: "Tu m'appelles" }, { value: "Lui laisser quelques jours", label: "Tu me laisses quelques jours" }] },
      { id: "checkin", type: "days", label: "Ton jour pour faire le point", options: DAYS },
    ],
  },
  {
    id: "venue", chapter: "Nous deux", title: "Pour finir",
    fields: [
      { id: "pourquoi", type: "area", label: "Ce qui t'a donné envie de venir", optional: true, placeholder: "Une vidéo, une phrase, une amie" },
      { id: "hesitation", type: "area", label: "Ce qui t'a fait hésiter", optional: true },
      { id: "autre", type: "area", label: "Autre chose à me dire", optional: true },
    ],
  },
];

/** Les questions à poser : conditions, et ce que l'appli sait déjà n'est jamais redemandé. */
export function visibleQuestions(list: Question[], a: Answers, known: ReadonlySet<string> = new Set()): Question[] {
  return list
    .filter((q) => !q.showIf || q.showIf(a))
    .map((q) => ({ ...q, fields: q.fields.filter((f) => !known.has(f.id)) }))
    .filter((q) => q.look || q.fields.length > 0);
}

export function visibleFields(q: Question, a: Answers): Field[] {
  return q.fields.filter((f) => !f.showIf || f.showIf(a));
}

/** Une réponse donnée, et possible (« 1 650 cm » ne l'est pas). */
/** La phrase sous une réponse : fixe, ou choisie selon ce qui a été répondu. */
export function saidFor(f: Field, a: Answers): string | null {
  if (!f.said || many(a, f.id).length === 0) return null;
  return typeof f.said === "function" ? f.said(a) : f.said;
}

export function answered(f: Field, a: Answers): boolean {
  if (f.type === "photo") return true;
  const v = a[f.id];
  if (Array.isArray(v)) return v.length > 0;
  if (!v?.trim()) return f.start !== undefined;
  if (f.type !== "number") return true;
  const n = Number(v.replace(",", "."));
  return n >= (f.min ?? 0) && n <= (f.maxValue ?? Infinity);
}

export function canContinue(q: Question, a: Answers): boolean {
  const fields = visibleFields(q, a);
  // « Dans trois mois » : des choix ou des mots, au moins l'un des deux.
  if (q.id === "obj3") return fields.some((f) => answered(f, a));
  // Écran qu'on peut passer : une seule réponse suffit, elle ne reste pas coincée. Un nombre impossible, lui, se corrige.
  if (q.optional && fields.some((f) => answered(f, a))) return fields.every((f) => answered(f, a) || !many(a, f.id).some((v) => v.trim()));
  return fields.every((f) => f.optional || answered(f, a));
}

/** Un seul choix sur l'écran : toucher la réponse passe à la suite. */
export function autoNext(q: Question): boolean {
  return q.fields.length === 1 && !q.fields[0].multi && ["tiles", "list"].includes(q.fields[0].type);
}

/** Cocher, décocher, « Rien » seul, et jamais plus que le maximum. */
export function toggleOption(f: Field, current: string[], value: string): string[] {
  if (current.includes(value)) return current.filter((v) => v !== value);
  const opt = f.options?.find((o) => o.value === value);
  if (opt?.alone) return [value];
  const next = [...current.filter((v) => !f.options?.find((o) => o.value === v)?.alone), value];
  return f.max && next.length > f.max ? next.slice(-f.max) : next;
}

/** Les compteurs et échelles affichent une valeur : elle compte comme réponse. */
export function withDefaults(q: Question, a: Answers): Answers {
  const out = { ...a };
  for (const f of visibleFields(q, a)) if (f.start !== undefined && !out[f.id]) out[f.id] = String(f.start);
  return out;
}

/** Côté serveur : seulement les questions connues, seulement les choix proposés, textes bornés. */
export function cleanAnswers(raw: unknown, list: Question[]): Answers {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Answers = {};
  for (const f of list.flatMap((q) => q.fields)) {
    const v = input[f.id];
    const values = (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === "string" && x.trim() !== "");
    const ok = f.options ? values.filter((x) => f.options!.some((o) => o.value === x)) : values.map((x) => x.slice(0, 5000));
    if (!ok.length || (f.type === "number" && !answered(f, { [f.id]: ok[0] }))) continue;
    out[f.id] = f.multi ? ok.slice(0, f.max ?? 50) : ok[0];
  }
  return out;
}
