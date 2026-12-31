import { isOn, MEMBER_QUESTIONS, PRACTICE_OPTIONS, showsCycle, type AppSetup, type ModuleKey } from "@/lib/app-setup";

export interface WhoIsIt { role: "coach" | "client"; gender: string | null | undefined; trainingAccess?: string | null; coachNiches?: string[] }

/**
 * « Mon appli » montre ce que l'appli fait déjà. Une question jamais posée (après
 * l'arrivée, seuls le sport et l'expérience le sont) se remplit avec ce qui est
 * allumé : cocher une case n'éteint jamais les autres sans le vouloir.
 */
export function defaultAnswers(setup: AppSetup, who: WhoIsIt): Record<string, unknown> {
  // Un client arrive avec les disciplines de la niche de son coach (un coach
  // running propose directement le suivi course à ses clients).
  const practices = PRACTICE_OPTIONS.map((o) => o.value);
  const fromCoach = (who.coachNiches ?? []).filter((n) => practices.includes(n));
  const on = (key: string) => MEMBER_QUESTIONS.find((q) => q.key === key)!.options.map((o) => o.value)
    .filter((v) => (v === "cycle" ? showsCycle(setup, who.gender) : isOn(setup, v as ModuleKey)));
  const member = {
    pratique: fromCoach.length ? fromCoach : ["musculation"],
    corps: on("corps"),
    bilan: on("bilan"),
    forme: on("forme"),
    entrainement: !isOn(setup, "entrainement") ? "sans" : who.trainingAccess?.startsWith("domicile") ? "maison" : "salle",
    nutrition: isOn(setup, "nutrition") ? "tracker" : "sans",
    extras: on("extras"),
  };
  // Les réponses déjà données passent par-dessus.
  if (who.role === "client" || setup.completed) return { ...member, ...setup.answers };
  return {
    career_mode: "independant",
    objectifs: ["coacher", "contenu", "formations", "lives", "business"],
    plateformes: ["instagram"],
    clients_count: "0",
    suivi_perso: "oui",
    ...member,
    ...setup.answers,
  };
}

/** Ce qu'on ne propose pas à un homme, sauf s'il l'a déjà choisi. */
export const HER_OPTIONS = ["cycle", "maternite"];
