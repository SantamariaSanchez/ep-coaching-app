import test from "node:test";
import assert from "node:assert/strict";
import { EMPTY_SETUP, isOn, MEMBER_QUESTIONS, modulesFromAnswers, showsCycle, type AppSetup, type ModuleKey } from "../app-setup";
import { defaultAnswers } from "../app-setup-defaults";

const set = (cycle?: boolean): AppSetup => ({ answers: {}, completed: true, modules: cycle === undefined ? {} : { cycle } });

test("l'onglet Cycle : une femme l'a, les autres seulement s'ils l'ont demandé", () => {
  assert.equal(showsCycle(EMPTY_SETUP, "Femme"), true);
  assert.equal(showsCycle(set(false), "Femme"), false);
  assert.equal(showsCycle(set(), "Homme"), false);
  assert.equal(showsCycle(set(), null), false);
  assert.equal(showsCycle(set(true), null), true);
  assert.equal(showsCycle(null, "Homme"), false);
});

test("« Mon appli » montre ce qui est allumé : cocher une case n'éteint pas les autres", () => {
  // Juste après l'arrivée : seuls le sport et l'expérience ont une réponse.
  const fresh: AppSetup = { completed: true, modules: {}, answers: { pratique: ["musculation"], annees: "1_3" } };
  const a = defaultAnswers(fresh, { role: "client", gender: "Homme", trainingAccess: "domicile_minimal" });
  assert.deepEqual(a.corps, ["poids", "mensurations", "photos"]);
  assert.deepEqual(a.bilan, ["sommeil", "pas", "stress", "digestion", "faim"]);
  assert.equal(a.entrainement, "maison");
  assert.equal(a.annees, "1_3");
  assert.ok(!(a.extras as string[]).includes("cycle"));
  // Enregistrer sans rien changer ne change rien.
  const after = modulesFromAnswers(MEMBER_QUESTIONS, a);
  for (const k of ["poids", "mensurations", "photos", "sommeil", "pas", "faim", "nutrition", "entrainement", "mindset", "notes", "energie", "masse_grasse"] as ModuleKey[]) {
    assert.equal(after[k], isOn(fresh, k), k);
  }
  const hers = defaultAnswers(fresh, { role: "client", gender: "Femme" });
  assert.ok((hers.extras as string[]).includes("cycle"));
  // Une réponse déjà donnée reste la sienne.
  assert.deepEqual(defaultAnswers({ ...fresh, answers: { corps: [] } }, { role: "client", gender: null }).corps, []);
});
