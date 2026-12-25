import type { ClientIntake } from "@/utils/client-intake";
import type { NutritionProfile } from "@/utils/nutrition";
import type { DailyLog } from "@/utils/daily-logs";
import type { ProgramWithDays } from "@/utils/programs";
import type { SessionWithSets } from "@/utils/sessions";
import { eatingSafetyLevel, type EatingRelation } from "@/lib/eating-safety";

// Onglet de ClientProfileTabs le plus concerné par la suggestion — permet
// d'afficher un petit indicateur directement sur l'onglet (voir badge dans
// ClientProfileTabs) plutôt que de forcer le coach à ouvrir "Profil" pour
// découvrir qu'il y a quelque chose à regarder ailleurs. Les suggestions
// sans lien clair avec un onglet précis (ex. objectifs manquants) restent
// sans tab — elles ne vivent que dans le panneau de "Profil".
export type SuggestionTab = "nutrition" | "programme" | "bilans" | "cycle";

export interface ClientSuggestion {
  id: string;
  severity: "info" | "warning";
  text: string;
  tab?: SuggestionTab;
}

// Découpe un texte libre ("squat, développé couché et fentes") en termes
// comparables — utilisé pour croiser les mentions libres du client
// (exercices problématiques, matériel détesté) avec le programme assigné.
function splitFreeText(text: string): string[] {
  return text
    .split(/[,;\n]|(?:\bet\b)|(?:\bou\b)/i)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 3);
}

// Suggestions concrètes générées à partir de la fiche client (+ objectifs
// nutrition + bilan quotidien récent + programme assigné) — pas une IA, un
// jeu de règles simples et explicables, chacune reliée à un champ précis
// rempli par le coach. Le but : que la fiche client serve vraiment à
// quelque chose plutôt que d'être juste un formulaire rempli une fois et
// jamais réutilisé.
export function generateClientSuggestions(
  intake: ClientIntake | null,
  nutritionProfile: NutritionProfile | null,
  recentDailyLogs: DailyLog[],
  periodLogsCount = 0,
  program: ProgramWithDays | null = null,
  eatingRelation: EatingRelation | null = null,
  lastPeriodStart: string | null = null,
  today: Date = new Date()
): ClientSuggestion[] {
  if (!intake) return [];
  const s: ClientSuggestion[] = [];

  // ── Sécurité d'abord : relation à l'alimentation (lib/eating-safety.ts) ──
  const eatingLevel = eatingSafetyLevel(eatingRelation);
  if (eatingLevel === "stop") {
    s.push({
      id: "eating-stop",
      severity: "warning",
      text: "Elle signale un trouble alimentaire, ou un doute. Aucun déficit chiffré : oriente-la vers un professionnel de santé, et ne parle jamais de son apparence.",
      tab: "nutrition",
    });
  } else if (eatingLevel === "watch") {
    s.push({
      id: "eating-watch",
      severity: "warning",
      text: "Elle a déjà eu un trouble alimentaire. Pas de pression sur les chiffres : la maintenance et les habitudes d'abord.",
      tab: "nutrition",
    });
  }

  // ── Demande directe du client — toujours visible, pas conditionnelle ──
  if (intake.how_coach_can_help) {
    s.push({
      id: "help-request",
      severity: "info",
      text: `Ce qu'elle attend de toi : « ${intake.how_coach_can_help} »`,
    });
  }

  if (intake.stress_level != null && intake.stress_level >= 8) {
    s.push({
      id: "stress",
      severity: "warning",
      text: `Stress à ${intake.stress_level}/10 : allège sa semaine au lieu de pousser plus fort.`,
      tab: "programme",
    });
  }

  if (
    (intake.sleep_quality != null && intake.sleep_quality <= 3) ||
    (intake.sleep_hours != null && intake.sleep_hours < 6)
  ) {
    s.push({
      id: "sleep",
      severity: "warning",
      text: "Elle dort peu ou mal : règle ça avant de monter ses charges.",
      tab: "bilans",
    });
  }

  if (
    intake.cheat_meals_per_week === 0 &&
    intake.goal_3_months &&
    /sec|sèch|deficit|défic|maigr/i.test(intake.goal_3_months)
  ) {
    s.push({
      id: "no-refeed",
      severity: "info",
      text: "Elle ne s'autorise aucun écart en perte de gras : prévois-lui un repas libre.",
      tab: "nutrition",
    });
  }

  if (
    intake.known_calories != null &&
    nutritionProfile?.calories_target != null &&
    Math.abs(intake.known_calories - nutritionProfile.calories_target) > 500
  ) {
    s.push({
      id: "calorie-mismatch",
      severity: "warning",
      text: `Elle dit manger ${intake.known_calories} kcal, son objectif est à ${nutritionProfile.calories_target} kcal : parles-en avec elle avant de toucher au plan.`,
      tab: "nutrition",
    });
  }

  // ── Glucides / lipides déclarés vs cibles — même logique que les kcal et
  // les protéines, mais sur les deux autres macros souvent oubliées ──
  if (nutritionProfile) {
    const macroChecks: Array<[number | null, number | null | undefined, string]> = [
      [intake.known_carbs, nutritionProfile.carbs_target, "glucides"],
      [intake.known_fat, nutritionProfile.fats_target, "lipides"],
    ];
    for (const [known, target, label] of macroChecks) {
      if (known != null && target != null && Math.abs(known - target) > target * 0.4) {
        s.push({
          id: `macro-mismatch-${label}`,
          severity: "info",
          text: `${label === "glucides" ? "Glucides" : "Lipides"} : ${known} g aujourd'hui, ${target} g dans son plan. Vérifie que ça ressemble à ce qu'elle mange déjà.`,
          tab: "nutrition",
        });
      }
    }
  }

  if (
    intake.meals_current != null &&
    intake.meals_ideal != null &&
    intake.meals_current < intake.meals_ideal
  ) {
    s.push({
      id: "meal-frequency",
      severity: "info",
      text: `Elle fait ${intake.meals_current} repas par jour et en voudrait ${intake.meals_ideal}.`,
      tab: "nutrition",
    });
  }

  if (
    intake.avg_daily_steps != null &&
    intake.avg_daily_steps < 4000 &&
    intake.goal_3_months &&
    /sec|sèch|deficit|défic|maigr|perte/i.test(intake.goal_3_months)
  ) {
    s.push({
      id: "low-steps",
      severity: "info",
      text: `Environ ${intake.avg_daily_steps} pas par jour : ajoute des pas avant de baisser ses calories.`,
      tab: "bilans",
    });
  }

  // ── Appareil connecté déclaré mais aucun pas moyen renseigné — signe
  // probable qu'il n'est jamais synchronisé/vérifié côté coach ──
  if (intake.wearable_device && intake.avg_daily_steps == null) {
    s.push({
      id: "wearable-unused",
      severity: "info",
      text: `Elle a un appareil connecté (${intake.wearable_device}) mais ses pas n'arrivent pas ici.`,
      tab: "bilans",
    });
  }

  if (intake.injuries) {
    s.push({
      id: "injuries",
      severity: "warning",
      text: `Blessure ou douleur : « ${intake.injuries} ». Vérifie que son programme passe à côté.`,
      tab: "programme",
    });
  }

  // ── Problèmes de santé généraux — distinct des blessures ponctuelles,
  // souvent plus structurant (conditions chroniques, contre-indications) ──
  if (intake.health_issues) {
    s.push({
      id: "health-issues",
      severity: "warning",
      text: `Santé : « ${intake.health_issues} ». Ça compte pour le programme et pour la diète.`,
      tab: "programme",
    });
  }

  // ── Exercices qui fonctionnent bien pour ce client — toujours affiché
  // s'il est renseigné, pour ne pas les perdre de vue lors d'une refonte de
  // programme (contrairement aux exercices problématiques, rien ne les
  // vérifie automatiquement contre le programme assigné) ──
  if (intake.exercises_that_work) {
    s.push({
      id: "exercises-that-work",
      severity: "info",
      text: `Exercices qui marchent pour elle : « ${intake.exercises_that_work} ». Garde-les.`,
      tab: "programme",
    });
  }

  if (
    intake.sessions_current != null &&
    intake.sessions_desired != null &&
    intake.sessions_current < intake.sessions_desired
  ) {
    s.push({
      id: "session-gap",
      severity: "info",
      text: `Elle fait ${intake.sessions_current} séances par semaine et en voudrait ${intake.sessions_desired} : ajoutes-en une à la fois.`,
      tab: "programme",
    });
  }

  if (intake.gender === "Femme" && periodLogsCount === 0) {
    s.push({
      id: "cycle-tracking",
      severity: "info",
      text: "Son cycle n'est pas suivi : ça aide à lire son poids et son énergie.",
      tab: "cycle",
    });
  }

  if (intake.gender === "Femme") {
    const gap = cycleGapSuggestion(lastPeriodStart, today);
    if (gap) s.push(gap);
  }

  const weighIns = recentDailyLogs
    .filter((l) => l.weight_morning != null)
    .sort((a, b) => a.log_date.localeCompare(b.log_date));
  if (weighIns.length >= 5 && intake.goal_3_months) {
    const first = weighIns[0].weight_morning!;
    const last = weighIns[weighIns.length - 1].weight_morning!;
    const deltaKg = last - first;
    const wantsGain = /massif|prise|surplus|gain/i.test(intake.goal_3_months);
    const wantsLoss = /sec|sèch|deficit|défic|maigr|perte/i.test(intake.goal_3_months);
    if (wantsGain && deltaKg < 0) {
      s.push({
        id: "weight-trend-mismatch-gain",
        severity: "warning",
        text: `Elle veut prendre du muscle et son poids a baissé de ${Math.abs(deltaKg).toFixed(1).replace(".", ",")} kg : ses calories sont sûrement trop basses.`,
        tab: "nutrition",
      });
    } else if (wantsLoss && deltaKg > 0.5) {
      s.push({
        id: "weight-trend-mismatch-loss",
        severity: "warning",
        text: `Elle veut perdre du gras et son poids a monté de ${deltaKg.toFixed(1).replace(".", ",")} kg : regarde d'abord si le plan lui convient.`,
        tab: "nutrition",
      });
    }
  }

  // ── Notes libres — toujours visible si remplies, facile à oublier ──
  if (intake.additional_notes) {
    s.push({
      id: "additional-notes",
      severity: "info",
      text: `Sa note : « ${intake.additional_notes} »`,
    });
  }

  // ── Ce qui l'a convaincu : matière première pour le contenu ──
  if (intake.why_joined) {
    s.push({
      id: "why-joined",
      severity: "info",
      text: `Pourquoi elle est venue : « ${intake.why_joined} »`,
    });
  }
  if (intake.why_hesitated) {
    s.push({
      id: "why-hesitated",
      severity: "info",
      text: `Ce qui l'a fait hésiter : « ${intake.why_hesitated} »`,
    });
  }
  if (intake.why_me) {
    s.push({
      id: "why-me",
      severity: "info",
      text: `Pourquoi toi : « ${intake.why_me} »`,
    });
  }

  // ── Fiche incomplète sur les objectifs — difficile de calibrer sans ça ──
  if (!intake.goal_3_months && !intake.goal_12_months) {
    s.push({
      id: "no-goals",
      severity: "warning",
      text: "Pas d'objectif dans sa fiche : demande-lui ce qu'elle veut dans 3 mois.",
    });
  }

  // ── Préférences contradictoires ──
  if (intake.plan_preference === "fixe" && intake.calorie_preference === "variable") {
    s.push({
      id: "plan-calorie-conflict",
      severity: "info",
      text: "Elle veut un plan fixe et des calories qui changent selon les jours : demande-lui ce qu'elle attend avant de le construire.",
      tab: "nutrition",
    });
  }

  // ── Protéines potentiellement insuffisantes en régime végétal ──
  if (
    (intake.diet_type === "vegan" || intake.diet_type === "vegetarien") &&
    intake.known_protein != null &&
    nutritionProfile?.proteins_target != null &&
    intake.known_protein < nutritionProfile.proteins_target * 0.7
  ) {
    s.push({
      id: "plant-protein-gap",
      severity: "warning",
      text: `Régime ${intake.diet_type === "vegan" ? "vegan" : "végétarien"} : ${intake.known_protein} g de protéines pour ${nutritionProfile.proteins_target} g visés. Trouve avec elle des sources végétales qu'elle aime.`,
      tab: "nutrition",
    });
  }

  // ── Sédentarité professionnelle ──
  if (
    intake.avg_daily_steps != null &&
    intake.avg_daily_steps < 5000 &&
    intake.work_hours &&
    /bureau|assis|sédent|ordinateur|télétravail|remote/i.test(intake.work_hours + " " + (intake.occupation ?? ""))
  ) {
    s.push({
      id: "sedentary-job",
      severity: "info",
      text: "Elle est assise toute la journée : plusieurs petites marches tiendront mieux qu'une seule longue.",
      tab: "bilans",
    });
  }

  // ── Budget compléments nul mais cheat meals fréquents / impact négatif déclaré ──
  if (intake.supplement_budget === 0 && intake.cheat_meal_impact) {
    s.push({
      id: "no-supplement-budget",
      severity: "info",
      text: `Pas de budget pour des compléments. Ce que ses écarts lui font : « ${intake.cheat_meal_impact} ».`,
      tab: "nutrition",
    });
  }

  // ── Restrictions alimentaires en texte libre non reflétées ailleurs ──
  if (intake.dietary_restrictions && !intake.diet_type) {
    s.push({
      id: "restrictions-no-diet-type",
      severity: "warning",
      text: `Elle ne mange pas de tout : « ${intake.dietary_restrictions} ». Vérifie son plan.`,
      tab: "nutrition",
    });
  }

  // ── Exercices problématiques / matériel détesté présents dans le programme assigné ──
  if (program) {
    const assignedNames = program.days
      .flatMap((d) => d.exercises)
      .map((e) => e.name.toLowerCase());

    const problematicTerms = intake.exercises_problematic ? splitFreeText(intake.exercises_problematic) : [];
    const dislikedTerms = intake.disliked_equipment ? splitFreeText(intake.disliked_equipment) : [];

    for (const term of [...problematicTerms, ...dislikedTerms]) {
      const match = assignedNames.find((n) => n.includes(term) || term.includes(n));
      if (match) {
        s.push({
          id: `program-conflict-${term}`,
          severity: "warning",
          text: `« ${match} » est dans son programme, elle a dit que « ${term} » ne lui va pas : remplace-le.`,
          tab: "programme",
        });
      }
    }
  }

  // ── Séances désirées vs jours réellement programmés ──
  if (program && intake.sessions_desired != null && program.days.length > 0 && program.days.length < intake.sessions_desired) {
    s.push({
      id: "program-days-gap",
      severity: "info",
      text: `Elle veut ${intake.sessions_desired} séances par semaine, son programme en a ${program.days.length}.`,
      tab: "programme",
    });
  }

  // ── Style de séance préféré jamais confronté au programme assigné —
  // signalé une fois pour rappel, pas de matching automatique fiable (texte
  // libre trop varié pour comparer proprement aux jours du programme) ──
  if (program && intake.preferred_split && program.days.length > 0) {
    s.push({
      id: "preferred-split-reminder",
      severity: "info",
      text: `Découpage qu'elle préfère : « ${intake.preferred_split} ».`,
      tab: "programme",
    });
  }

  // ── Salle renseignée mais jamais reliée à l'annuaire ──
  if (intake.gym_name && !intake.gym_link) {
    s.push({
      id: "gym-no-link",
      severity: "info",
      text: `Sa salle : « ${intake.gym_name} ». Relie-la à l'annuaire pour voir ses machines.`,
    });
  }

  return s;
}

// Item 30 : décharge suggérée à partir des données déjà loguées en séance
// (feeling/énergie déclarés + RIR réel), distinct de l'item 12 qui repère
// la stagnation de charge sur UN exercice précis (ExerciseProgressionChart)
// — ici c'est un signal de fatigue accumulée sur l'ensemble du bloc, tous
// exercices confondus, avant même que la charge ne stagne quelque part.
export function generateFatigueTrendSuggestion(
  sessions: SessionWithSets[] // le plus récent en premier, cf. getAllClientSessions
): ClientSuggestion | null {
  // Les 2 questions sont facultatives : la note d'une séance est la moyenne de ce qu'elle a répondu.
  const score = (s: SessionWithSets) => {
    const v = [s.general_feeling, s.energy_level].filter((n): n is number => n != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const rated = sessions.filter((s) => score(s) != null);
  if (rated.length < 6) return null;

  const recent = rated.slice(0, 3);
  const previous = rated.slice(3, 6);
  const mean = (arr: SessionWithSets[]) => arr.reduce((sum, s) => sum + (score(s) ?? 0), 0) / arr.length;

  // Baisse d'au moins 1 point sur 5 entre les 3 dernières séances et les 3
  // précédentes : pas un mauvais jour isolé, une vraie tendance sur 6 séances.
  if (mean(previous) - mean(recent) < 1) return null;

  const recentRir = recent.flatMap((s) => s.sets.map((set) => set.rir_actual).filter((r): r is number => r != null));
  const previousRir = previous.flatMap((s) => s.sets.map((set) => set.rir_actual).filter((r): r is number => r != null));
  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const rirNote =
    recentRir.length > 0 && previousRir.length > 0 && avg(recentRir) < avg(previousRir) - 0.5
      ? " Elle pousse aussi ses séries plus près de l'échec."
      : "";

  return {
    id: "fatigue-trend",
    severity: "warning",
    text: `Elle est plus fatiguée sur ses 3 dernières séances que sur les 3 d'avant.${rirNote} Demande-lui son sommeil et son stress, et allège si besoin.`,
    tab: "programme",
  };
}

// Chantier P27 (sécurité du coaching féminin) : une cliente qui suit son
// cycle et n'a plus noté de début de règles depuis plus de 3 mois. Fait
// médical : l'absence de règles pendant 3 mois ou plus (hors grossesse,
// ménopause, certaines contraceptions) justifie un avis médical. L'appli ne
// conclut rien (la cliente a peut-être juste oublié de noter) : elle invite
// la coach à vérifier avec elle et, si l'absence se confirme, à orienter vers
// un médecin. Aucun chiffre de calories, aucun diagnostic.
export const CYCLE_GAP_DAYS = 90;

export function cycleGapSuggestion(lastPeriodStart: string | null, today: Date): ClientSuggestion | null {
  if (!lastPeriodStart) return null;
  const days = Math.floor((today.getTime() - new Date(lastPeriodStart).getTime()) / 86400000);
  if (!(days > CYCLE_GAP_DAYS)) return null;
  return {
    id: "cycle-gap",
    severity: "warning",
    text: `Aucun début de règles noté depuis ${days} jours. Demande-lui si c'est un oubli. Si elles sont vraiment absentes depuis plus de 3 mois, oriente-la vers son médecin, sans toucher au déficit ni aux séances.`,
    tab: "cycle",
  };
}
