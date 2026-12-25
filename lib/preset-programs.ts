import type { ExerciseInput, ProgramInput } from "@/utils/programs";
import type { MemberPreferences } from "@/lib/personalization";
import type { TrainingStyle } from "@/lib/training-styles";
import { restSecondsFor, type TrainingLevel } from "@/lib/coaching-knowledge";
import { MOVEMENTS } from "@/lib/exercise-catalogue";
import { isHeavyLift } from "@/lib/exercise-selection";

// Programmes tout prêts, écrits avec les mouvements du catalogue
// (lib/exercise-catalogue.ts) : machines et poulies, un mouvement une seule
// fois par séance, repos et fourchettes de lib/coaching-knowledge.ts.

export interface PresetProgram {
  id: string;
  name: string;
  split: string;
  description: string;
  frequency: number;
  /** Niveau pour lequel il est pensé. */
  level?: TrainingLevel;
  /** Discipline pour laquelle il est pensé (bodybuilding si absent). */
  style?: TrainingStyle;
  input: ProgramInput;
}

type Line = [name: string, sets?: number, reps?: string];

function lines(list: Line[], rir: number): ExerciseInput[] {
  return list.map(([name, sets = 3, reps]) => {
    const m = MOVEMENTS.find((x) => x.name === name)!;
    const compound = m.category === "compose";
    return {
      name,
      sets,
      reps: reps ?? (compound ? "8-12" : "10-15"),
      rir,
      rest_seconds: restSecondsFor(compound ? "compound" : "isolation", { heavy: compound && isHeavyLift(name) }),
      notes: null,
      muscle_group: m.group,
      muscle_subgroup: m.zone,
      is_direct: true,
    };
  });
}

function preset(p: Omit<PresetProgram, "input" | "frequency"> & { rir: number; days: [string, Line[]][] }): PresetProgram {
  const { rir, days, ...rest } = p;
  return {
    ...rest,
    frequency: days.length,
    input: { name: p.name, type: p.split, frequency: days.length, days: days.map(([day_label, list]) => ({ day_label, exercises: lines(list, rir) })) },
  };
}

const PUSH: Line[] = [["Développé incliné"], ["Développé horizontal"], ["Développé épaules"], ["Élévation latérale"], ["Extension triceps"]];
const PULL: Line[] = [["Tirage vertical"], ["Tirage horizontal"], ["Tirage coudes ouverts", 2], ["Oiseau", 2], ["Curl"]];
const LEGS: Line[] = [["Presse à cuisses"], ["Soulevé de terre roumain"], ["Leg extension"], ["Leg curl assis"], ["Mollets assis"]];
const LEGS_B: Line[] = [["Hip thrust"], ["Hack squat"], ["Leg curl allongé"], ["Leg extension", 2], ["Mollets debout"]];
const UPPER: Line[] = [["Développé horizontal"], ["Tirage vertical"], ["Développé épaules"], ["Tirage horizontal"], ["Extension triceps", 2], ["Curl", 2]];
const UPPER_B: Line[] = [["Développé incliné"], ["Tirage horizontal"], ["Tirage vertical", 2], ["Écarté", 2], ["Élévation latérale"], ["Extension triceps au-dessus de la tête", 2], ["Curl marteau", 2]];

export const PRESET_PROGRAMS: PresetProgram[] = [
  preset({
    id: "debutant2", level: "debutant", rir: 2, name: "Débuter, 2 séances", split: "Full Body",
    description: "Tout le corps à chaque séance, sur des machines simples. Tu gardes 2 répétitions en réserve.",
    days: [
      ["Séance A", [["Presse à cuisses"], ["Tirage vertical"], ["Développé horizontal"], ["Leg curl assis"], ["Élévation latérale"]]],
      ["Séance B", [["Hip thrust"], ["Tirage horizontal"], ["Développé incliné"], ["Leg extension"], ["Leg curl allongé"], ["Oiseau"]]],
    ],
  }),
  preset({
    id: "debutant3", level: "debutant", rir: 2, name: "Débuter, 3 séances", split: "Full Body",
    description: "Chaque grand muscle revient 2 fois par semaine, sur des machines simples.",
    days: [
      ["Séance A", [["Presse à cuisses"], ["Développé horizontal"], ["Tirage vertical"], ["Leg curl assis"], ["Élévation latérale"]]],
      ["Séance B", [["Hip thrust"], ["Tirage horizontal"], ["Développé épaules"], ["Leg extension"], ["Abduction"]]],
      ["Séance C", [["Presse à cuisses pieds hauts"], ["Développé incliné"], ["Tirage coudes ouverts"], ["Leg curl allongé"], ["Curl", 2], ["Extension triceps", 2]]],
    ],
  }),
  preset({
    id: "haut_bas_corps", level: "intermediaire", rir: 2, name: "Haut, bas, corps entier", split: "Upper/Lower",
    description: "3 séances : haut du corps, bas du corps, puis tout le corps.",
    days: [
      ["Haut du corps", UPPER],
      ["Bas du corps", [["Hip thrust"], ["Presse à cuisses"], ["Soulevé de terre roumain"], ["Leg extension"], ["Mollets assis"]]],
      ["Corps entier", [["Hack squat"], ["Développé incliné"], ["Tirage horizontal"], ["Leg curl assis"], ["Élévation latérale"], ["Abduction", 2]]],
    ],
  }),
  preset({
    id: "fullbody", level: "intermediaire", rir: 1, name: "Corps entier, 3 séances", split: "Full Body",
    description: "Tout le corps à chaque séance, avec des mouvements différents.",
    days: [
      ["Corps entier A", [["Hack squat"], ["Développé horizontal"], ["Tirage vertical"], ["Leg curl assis"], ["Élévation latérale"]]],
      ["Corps entier B", [["Hip thrust"], ["Développé épaules"], ["Tirage horizontal"], ["Leg extension"], ["Curl", 2], ["Extension triceps", 2]]],
      ["Corps entier C", [["Presse à cuisses"], ["Développé incliné"], ["Tirage coudes ouverts"], ["Soulevé de terre roumain"], ["Mollets assis"]]],
    ],
  }),
  preset({
    id: "upperlower", level: "avance", rir: 1, name: "Haut / Bas, 4 séances", split: "Upper/Lower",
    description: "2 séances haut du corps et 2 séances bas du corps.",
    days: [["Haut A", UPPER], ["Bas A", LEGS], ["Haut B", UPPER_B], ["Bas B", LEGS_B]],
  }),
  preset({
    id: "ppl_ul5", level: "intermediaire", rir: 1, name: "Push / Pull / Legs + Haut / Bas", split: "PPL",
    description: "5 séances : poussée, tirage, jambes, puis haut et bas du corps.",
    days: [["Push", PUSH], ["Pull", PULL], ["Legs", LEGS], ["Haut", UPPER_B], ["Bas", LEGS_B]],
  }),
  preset({
    id: "ppl", level: "avance", rir: 1, name: "Push / Pull / Legs, 6 séances", split: "PPL",
    description: "Chaque séance revient 2 fois dans la semaine.",
    days: [["Push A", PUSH], ["Pull A", PULL], ["Legs A", LEGS], ["Push B", PUSH], ["Pull B", PULL], ["Legs B", LEGS_B]],
  }),
  preset({
    id: "maison_equipe", level: "intermediaire", rir: 1, name: "À la maison avec haltères", split: "Full Body",
    description: "3 séances avec des haltères et des élastiques.",
    days: [
      ["Séance A", [["Squat gobelet"], ["Développé haltères au sol"], ["Tirage haltère"], ["Soulevé de terre roumain haltères"], ["Élévation latérale haltères"]]],
      ["Séance B", [["Fente arrière"], ["Développé épaules haltères"], ["Tirage élastique"], ["Leg curl au sol"], ["Curl haltères", 2], ["Extension triceps haltère", 2]]],
      ["Séance C", [["Squat gobelet"], ["Développé haltères au sol"], ["Tirage haltère"], ["Soulevé de terre roumain haltères"], ["Abduction élastique"], ["Mollets sur une marche", 2]]],
    ],
  }),
  preset({
    id: "maison", level: "debutant", rir: 2, name: "À la maison, sans matériel", split: "Full Body",
    description: "2 séances courtes, pour les semaines sans salle.",
    days: [
      ["Séance A", [["Squat sans charge", 3, "12-20"], ["Pompes", 3, "6-10"], ["Pont fessier", 3, "12-20"], ["Crunch au sol", 2, "12-20"]]],
      ["Séance B", [["Fente arrière", 3, "10-15"], ["Pompes", 3, "6-10"], ["Leg curl au sol", 3, "8-12"], ["Mollets sur une marche", 2, "12-20"]]],
    ],
  }),
  {
    id: "force4",
    level: "intermediaire",
    name: "Force : Squat, développé couché, soulevé de terre (4 jours)",
    split: "Force",
    description: "4 séances par semaine, environ 90 min. 1 jour par mouvement de compétition avec un top set au RPE puis des séries de back-off, des variantes pause et un jour de volume haut du corps. Pour qui connaît déjà la technique des 3 mouvements.",
    frequency: 4,
    style: "force",
    input: {
      name: "Programme Force : Squat, développé couché, soulevé de terre (4 jours)",
      type: "Force",
      frequency: 4,
      days: [
        {
          day_label: "Jour 1 : Squat",
          notes: "Échauffe-toi avec des séries montantes. Note ton RPE sur le top set : 8 veut dire 2 répétitions en réserve.",
          exercises: [
            { name: "Squat barre (back squat)", sets: 4, reps: "5", rir: null, rest_seconds: 240, notes: "Top set de 5 à RPE 8, puis 3 séries à environ 90 % de la charge", muscle_group: "Quadriceps", muscle_subgroup: null, is_direct: true, technique: "top_backoff", intensity: "RPE 8" },
            { name: "Squat pause (arrêt 2 s en bas)", sets: 3, reps: "5", rir: null, rest_seconds: 180, notes: "Charge à environ 75 % de ton squat. Garde la tension en bas", muscle_group: "Quadriceps", muscle_subgroup: null, is_direct: true, intensity: "RPE 7" },
            { name: "Soulevé de terre roumain", sets: 3, reps: "8", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Ischio-jambiers", muscle_subgroup: null, is_direct: true },
            { name: "Presse à cuisses", sets: 3, reps: "10", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Quadriceps", muscle_subgroup: null, is_direct: true },
            { name: "Crunch", sets: 3, reps: "10-15", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Abdominaux", muscle_subgroup: null, is_direct: true },
          ],
        },
        {
          day_label: "Jour 2 : Développé couché",
          notes: "Pas de rebond sur la poitrine : pause de 1 seconde, comme en compétition.",
          exercises: [
            { name: "Développé couché barre", sets: 4, reps: "5", rir: null, rest_seconds: 240, notes: "Top set de 5 à RPE 8, puis 3 séries à environ 90 % de la charge", muscle_group: "Pectoraux", muscle_subgroup: null, is_direct: true, technique: "top_backoff", intensity: "RPE 8" },
            { name: "Développé couché pause (arrêt poitrine)", sets: 3, reps: "5", rir: null, rest_seconds: 180, notes: "Environ 75 % de ton développé couché", muscle_group: "Pectoraux", muscle_subgroup: null, is_direct: true, intensity: "RPE 7" },
            { name: "Tirage horizontal barre", sets: 4, reps: "8", rir: 2, rest_seconds: 180, notes: "Pour équilibrer la poussée", muscle_group: "Dos", muscle_subgroup: null, is_direct: true },
            { name: "Développé militaire barre", sets: 3, reps: "6-10", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Épaules", muscle_subgroup: null, is_direct: true },
            { name: "Extension triceps au-dessus de la tête", sets: 3, reps: "10-15", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Triceps", muscle_subgroup: null, is_direct: true },
          ],
        },
        {
          day_label: "Jour 3 : Soulevé de terre",
          notes: "Barre collée aux jambes, dos plat. Arrête la série dès que la technique se dégrade.",
          exercises: [
            { name: "Soulevé de terre", sets: 3, reps: "3", rir: null, rest_seconds: 300, notes: "Top set de 3 à RPE 8, puis 2 séries à environ 90 % de la charge", muscle_group: "Dos", muscle_subgroup: null, is_direct: true, technique: "top_backoff", intensity: "RPE 8" },
            { name: "Soulevé de terre pause (arrêt sous le genou)", sets: 3, reps: "4", rir: null, rest_seconds: 180, notes: "Environ 70 % de ton soulevé de terre", muscle_group: "Dos", muscle_subgroup: null, is_direct: true, intensity: "RPE 7" },
            { name: "Tirage vertical", sets: 4, reps: "6-10", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Dos", muscle_subgroup: null, is_direct: true },
            { name: "Extension de hanche", sets: 3, reps: "10-15", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Fessiers", muscle_subgroup: null, is_direct: true },
            { name: "Crunch", sets: 3, reps: "10-15", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Abdominaux", muscle_subgroup: null, is_direct: true },
          ],
        },
        {
          day_label: "Jour 4 : Haut du corps volume",
          notes: "Séance plus légère : tu cherches le volume et la technique, pas le maximum.",
          exercises: [
            { name: "Développé couché prise serrée", sets: 4, reps: "6-10", rir: null, rest_seconds: 180, notes: "Environ 70 % de ton développé couché", muscle_group: "Pectoraux", muscle_subgroup: null, is_direct: true, intensity: "RPE 7" },
            { name: "Développé incliné", sets: 3, reps: "8-12", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Pectoraux", muscle_subgroup: null, is_direct: true },
            { name: "Tirage coudes ouverts", sets: 4, reps: "8-12", rir: 2, rest_seconds: 180, notes: null, muscle_group: "Dos", muscle_subgroup: null, is_direct: true },
            { name: "Élévation latérale", sets: 3, reps: "12-20", rir: 1, rest_seconds: 180, notes: null, muscle_group: "Épaules", muscle_subgroup: null, is_direct: true },
            { name: "Curl", sets: 3, reps: "10-15", rir: 1, rest_seconds: 180, notes: null, muscle_group: "Biceps", muscle_subgroup: null, is_direct: true },
          ],
        },
      ],
    },
  },
];

export interface PresetRecommendation {
  preset: PresetProgram;
  reason: string;
}

// Programme de départ conseillé à partir des réponses au quiz d'onboarding
// (lib/personalization.ts). Mêmes principes que derivePersonalization() :
// des règles simples et explicables, jamais une décision cachée. La raison
// est affichée telle quelle à la personne pour qu'elle sache pourquoi ce
// programme et pas un autre, et elle peut toujours en changer.
export function recommendPreset(
  prefs: Partial<MemberPreferences> | null | undefined,
  style?: TrainingStyle | null,
  /** Où la personne s'entraîne : jamais une presse à cuisses conseillée dans un salon. */
  place?: string | null
): PresetRecommendation {
  const byId = (id: string) => PRESET_PROGRAMS.find((p) => p.id === id)!;
  const level = prefs?.experience_level ?? null;
  const goal = prefs?.primary_goal ?? null;
  const freq = prefs?.training_frequency ?? null;

  if (place === "domicile_minimal") return { preset: byId("maison"), reason: "2 séances courtes chez toi, sans rien acheter." };
  if (place === "domicile_equipe") return { preset: byId("maison_equipe"), reason: "3 séances chez toi avec des haltères et des élastiques." };

  // Discipline principale (Mon appli) : la force a son propre programme.
  if (style === "force" && level !== "debutant") {
    return { preset: byId("force4"), reason: "Tu fais de la force : 4 séances autour du squat, du développé couché et du soulevé de terre, avec top set au RPE et back-off." };
  }

  // Quiz passé sans réponse : on ne sait rien, donc le départ le plus
  // simple plutôt qu'un programme "Intermédiaire" à barre lourde.
  if (!level && !goal && !freq) {
    return {
      preset: byId("debutant2"),
      reason: "Le départ le plus simple : 2 séances par semaine qui font travailler tout le corps. Tu pourras en changer à tout moment.",
    };
  }

  if (freq === "0" || goal === "remise_en_forme") {
    return { preset: byId("debutant2"), reason: "2 séances simples par semaine, sur des machines faciles à régler : le plus simple pour commencer." };
  }
  if (level === "debutant") {
    if (freq === "3-4" || freq === "5+") {
      return {
        preset: byId("debutant3"),
        reason: "Tu débutes et tu peux t'entraîner 3 fois : chaque grand muscle revient 2 fois par semaine, avec des machines et des gestes simples, pour apprendre vite sans te fatiguer.",
      };
    }
    return {
      preset: byId("debutant2"),
      reason: "Tu débutes : 2 séances simples par semaine pour apprendre les mouvements et prendre l'habitude.",
    };
  }
  if (freq === "1-2") {
    return {
      preset: byId("debutant2"),
      reason: "Tu vises 1 à 2 séances par semaine : un full body sur 2 jours fait travailler tout le corps à chaque fois.",
    };
  }
  if (freq === "5+") {
    return {
      preset: byId("ppl_ul5"),
      reason: "Tu peux t'entraîner 5 fois : poussée, tirage, jambes puis haut et bas du corps, chaque grand muscle revient 2 fois par semaine. Si ton sommeil ou ton stress se dégradent, passe à 4 séances.",
    };
  }
  if (freq === "3-4" && level === "confirme") {
    return {
      preset: byId("upperlower"),
      reason: "Tu t'entraînes sérieusement depuis des années : 4 séances haut et bas du corps pour plus de volume sur chaque muscle.",
    };
  }
  if (goal === "prise_muscle") {
    return {
      preset: byId("haut_bas_corps"),
      reason: "Tu veux prendre du muscle sur 3 séances : haut du corps, bas du corps et corps entier, chaque grand muscle est travaillé 2 fois par semaine.",
    };
  }
  return {
    preset: byId("fullbody"),
    reason: "3 séances corps entier par semaine, la base la plus solide pour progresser sur tout.",
  };
}
