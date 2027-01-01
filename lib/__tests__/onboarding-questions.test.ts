import test from "node:test";
import assert from "node:assert/strict";
import { EN } from "@/lib/i18n-en";
import {
  answered, APP_QUESTIONS, autoNext, BIG_START_MESSAGE, canContinue, cleanAnswers, COACHING_QUESTIONS, PRIORITY_QUESTIONS, saidFor, toggleOption, visibleQuestions, withDefaults, type Answers,
} from "@/lib/onboarding-questions";
import { basicIntakeFrom, coachingIntakeFrom, dayWindowFrom, knownAnswers, painText, preferencesFrom, targetsFrom } from "@/lib/onboarding-map";
import { parseDraft } from "@/lib/onboarding-draft";

const ALL = [...APP_QUESTIONS, ...PRIORITY_QUESTIONS, ...COACHING_QUESTIONS];
const body: Answers = { sexe: "Femme", age: "24", taille: "165", poids: "62", seances: "3", duree: "60", objectif: "perte_poids", annees: "jamais" };

test("l'arrivée dans l'appli reste courte, 9 écrans au plus", () => {
  assert.ok(visibleQuestions(APP_QUESTIONS, body).length <= 9);
});

test("aucun nombre en lettres ni tiret long dans une question", () => {
  for (const q of ALL) {
    const texts = [q.title, q.note ?? "", ...q.fields.flatMap((f) => [f.label ?? "", f.placeholder ?? "", ...(f.options ?? []).map((o) => o.label)])];
    for (const s of texts) {
      assert.doesNotMatch(s, /\b(deux|trois|quatre|cinq|six|sept|huit|dix)\b/i, s);
      assert.doesNotMatch(s, /[—–]/, s);
    }
  }
});

test("la relation à la nourriture n'est demandée que si on calcule des calories", () => {
  assert.ok(!visibleQuestions(APP_QUESTIONS, {}).some((q) => q.id === "relation"));
  assert.ok(visibleQuestions(APP_QUESTIONS, body).some((q) => q.id === "relation"));
});

test("sans réponse sur la nourriture, aucun chiffre ; relation signalée, aucun déficit", () => {
  assert.equal(targetsFrom(body), null);
  const libre = targetsFrom({ ...body, relation: "non" });
  const signalee = targetsFrom({ ...body, relation: "actuel" });
  assert.ok(libre && signalee);
  assert.equal(libre.phaseApplied, "deficit");
  assert.notEqual(signalee.phaseApplied, "deficit");
  assert.ok(signalee.calories > libre.calories);
  assert.equal(libre.calories % 10, 0);
});

test("ce que l'appli sait déjà n'est pas redemandé", () => {
  const known = knownAnswers({ fullName: "Zoé Petit", weight: 62, relation: "non", checkinDay: 1, intake: { gender: "Femme", height_cm: 165, sessions_desired: 3, session_duration: "60 min", training_access: "salle" } });
  const ids = visibleQuestions(COACHING_QUESTIONS, known, new Set(Object.keys(known))).flatMap((q) => q.fields.map((f) => f.id));
  for (const id of ["prenom", "nom", "sexe", "taille", "poids", "relation", "checkin", "seances", "duree", "lieu"]) assert.ok(!ids.includes(id), id);
  assert.ok(ids.includes("naissance") && ids.includes("obj3"));
});

test("« Rien » reste seul, et 2 muscles au plus", () => {
  const pain = COACHING_QUESTIONS.find((q) => q.id === "douleurs")!.fields[0];
  assert.deepEqual(toggleOption(pain, ["genou"], "aucune"), ["aucune"]);
  assert.deepEqual(toggleOption(pain, ["aucune"], "genou"), ["genou"]);
  const muscles = PRIORITY_QUESTIONS.find((q) => q.id === "muscles")!.fields[0];
  assert.deepEqual(toggleOption(muscles, ["Fessiers", "Dos"], "Pectoraux"), ["Dos", "Pectoraux"]);
});

test("une douleur dite à l'arrivée compte dès le premier programme, sans être obligatoire", () => {
  const annees = APP_QUESTIONS.find((q) => q.id === "annees")!;
  assert.equal(canContinue(annees, { annees: "jamais" }), true);
  assert.equal(painText({}), null);
  assert.match(painText({ douleurs: ["genou", "nuque"] })!, /genou.*nuque/);
  assert.match(String(basicIntakeFrom({ souci: ["oui"] }).health_issues), /santé/);
  assert.equal(basicIntakeFrom({}).health_issues, undefined);
});

test("un écran facultatif ne bloque jamais : une seule réponse suffit", () => {
  const jours = PRIORITY_QUESTIONS.find((q) => q.id === "quotidien")!;
  assert.equal(canContinue(jours, {}), false);
  assert.equal(canContinue(jours, { coucher: "08:00" }), true);
  const corps = APP_QUESTIONS.find((q) => q.id === "corps")!;
  assert.equal(canContinue(corps, { sexe: "Femme" }), true);
  assert.equal(canContinue(corps, { sexe: "Femme", age: "24", taille: "1650" }), false);
  assert.equal(canContinue(corps, { sexe: "Femme", maternite: ["oui"] }), true);
});

test("un nombre impossible ne passe pas", () => {
  const taille = APP_QUESTIONS.find((q) => q.id === "corps")!.fields.find((f) => f.id === "taille")!;
  assert.equal(answered(taille, { taille: "1650" }), false);
  assert.equal(answered(taille, { taille: "165" }), true);
});

test("dans 3 mois : des choix ou des mots suffisent", () => {
  const q = COACHING_QUESTIONS.find((x) => x.id === "obj3")!;
  assert.equal(canContinue(q, {}), false);
  assert.equal(canContinue(q, { obj3: "Voir mes bras" }), true);
  assert.equal(canContinue(q, { obj3_choix: ["Perdre du ventre"] }), true);
});

test("toucher suffit seulement quand il y a un seul choix", () => {
  assert.equal(autoNext(APP_QUESTIONS[0]), true);
  assert.equal(autoNext(PRIORITY_QUESTIONS[0]), false);
});

test("le serveur garde seulement ce qui est proposé", () => {
  const a = cleanAnswers({ objectif: "pirate", seances: "3", taille: "9999", role: "admin" }, APP_QUESTIONS);
  assert.deepEqual(a, { seances: "3" });
});

test("les réponses remplissent la fiche que lit le coach", () => {
  const a = withDefaults(COACHING_QUESTIONS.find((q) => q.id === "forme")!, {
    ...body, obj3_choix: ["Tenir le rythme"], obj3: "Et dormir", jours: ["1", "3"], moment: ["le soir"], douleurs: ["genou"], cycle: "absent", relance: "Lui écrire",
  });
  const i = coachingIntakeFrom(a);
  assert.equal(i.goal_3_months, "Tenir le rythme\nEt dormir");
  assert.equal(i.availability, "Lundi, mercredi : le soir");
  assert.equal(i.injuries, painText(a));
  assert.equal(i.sleep_hours, 7);
  assert.match(String(i.additional_notes), /médecin/);
  assert.equal(basicIntakeFrom({}).height_cm, undefined);
  assert.equal(preferencesFrom(a).primary_goal, "perte_poids");
});

test("ménopausée : ce n'est pas une absence de règles à faire vérifier", () => {
  const cycle = COACHING_QUESTIONS.find((q) => q.id === "cycle")!;
  const a = cleanAnswers({ sexe: "Femme", cycle: "menopause" }, COACHING_QUESTIONS);
  assert.equal(a.cycle, "menopause", JSON.stringify(cycle.fields[0]));
  const notes = String(coachingIntakeFrom({ ...body, cycle: "menopause" }).additional_notes);
  assert.match(notes, /ménopausée/);
  assert.doesNotMatch(notes, /médecin/);
});

test("un brouillon abîmé est ignoré", () => {
  assert.equal(parseDraft("{oups"), null);
  assert.equal(parseDraft('{"answers":[]}'), null);
  assert.deepEqual(parseDraft('{"answers":{"age":"24"},"at":-3}'), { answers: { age: "24" }, phase: undefined, at: 0 });
});

test("l'heure du coucher donne sa journée dans l'agenda, travail de nuit compris", () => {
  const w = (coucher: string) => dayWindowFrom({ coucher });
  assert.deepEqual(w("22:00"), { agenda_day_start: 360, agenda_day_end: 1320 });
  assert.deepEqual(w("00:00"), { agenda_day_start: 480, agenda_day_end: 1440 });
  assert.deepEqual(w("01:00"), { agenda_day_start: 540, agenda_day_end: 60 });
  assert.deepEqual(w("08:00"), { agenda_day_start: 960, agenda_day_end: 480 });
  assert.equal(w(""), null);
});

test("5 séances pour commencer : on dit que 2 suffisent, et on garde son choix", () => {
  const rythme = APP_QUESTIONS.find((q) => q.id === "rythme")!;
  const seances = rythme.fields.find((f) => f.id === "seances")!;
  assert.equal(saidFor(seances, { annees: "jamais", seances: "5" }), BIG_START_MESSAGE);
  // Une condition qu'on peut vérifier, pas « quand tu te sentiras prêt », et la phrase existe en anglais.
  assert.match(BIG_START_MESSAGE, /4 semaines de suite/);
  assert.ok(EN[BIG_START_MESSAGE]);
  assert.equal(saidFor(seances, { annees: "1_3", objectif: "remise_en_forme", seances: "6" }), BIG_START_MESSAGE);
  assert.equal(saidFor(seances, { annees: "jamais", seances: "3" }), null);
  assert.equal(saidFor(seances, { annees: "plus_3", seances: "5" }), null);
  assert.equal(saidFor(seances, { annees: "jamais" }), null);
  assert.equal(canContinue(rythme, { annees: "jamais", seances: "5", duree: "60" }), true);
});

test("ce qui a fait arrêter : une raison énorme ou minuscule se dit aussi, et le coach la lit", () => {
  const essais = COACHING_QUESTIONS.find((q) => q.id === "essais")!;
  const labels = essais.fields.flatMap((f) => (f.options ?? []).map((o) => o.label));
  for (const s of ["Ma vie a changé", "Un petit truc bête"]) assert.ok(labels.includes(s), s);
  for (const s of labels) {
    assert.ok(EN[s], `pas de traduction : ${s}`);
    assert.doesNotMatch(s, /\bseule\b/i, "la question parle aussi à un homme");
  }
  const notes = String(coachingIntakeFrom({ essais: ["Une appli"], arret: ["Un petit truc bête"] }).additional_notes);
  assert.match(notes, /A arrêté parce que : Un petit truc bête/);
});
