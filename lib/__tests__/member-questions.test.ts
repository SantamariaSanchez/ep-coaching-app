import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { MEMBER_QUESTIONS, QUESTION_THEMES, questionsFor, questionText } from "../member-questions";
import { SUPPLEMENT_RULES, TRAINING_RULES } from "../coaching-knowledge";
import { fuzzyMatchAny } from "../fuzzy-search";
import { toDigits } from "../digits";

const all = MEMBER_QUESTIONS.map((x) => `${x.q} ${x.short} ${x.a}`);

test("chaque question a un thème connu, un identifiant unique et une page qui existe", () => {
  assert.equal(new Set(MEMBER_QUESTIONS.map((x) => x.id)).size, MEMBER_QUESTIONS.length);
  for (const x of MEMBER_QUESTIONS) {
    assert.ok(QUESTION_THEMES.some((th) => th.id === x.theme), x.id);
    if (x.link) assert.ok(existsSync(`app/dashboard/client/${x.link.path.split("#")[0]}/page.tsx`), x.link.path);
  }
});

test("la réponse se lit d'un coup : quelques mots, puis 3 ou 4 lignes", () => {
  for (const x of MEMBER_QUESTIONS) {
    assert.ok(x.short.length <= 45, `${x.id} : ${x.short}`);
    assert.ok(x.a.length <= 330, `${x.id} : ${x.a.length}`);
  }
});

test("aucune source, aucun mot refusé, aucun tiret long, les nombres en chiffres", () => {
  const source = /\b(étude|études|recherche|chercheurs?|scientifi\w+|méta-analyse|PubMed|DOI|selon)\b/i;
  const refused = /\b(balance|plateau|carnet|féculents?|craqu\w+|lundi|hack|palier)\b/i;
  for (const txt of all) {
    assert.doesNotMatch(txt, source);
    assert.doesNotMatch(txt, refused);
    assert.doesNotMatch(txt, /[—–]/);
    assert.equal(toDigits(txt), txt);
  }
});

test("aucun déficit ni vitesse de perte chiffrés : la page est lue par tout le monde", () => {
  for (const txt of all) assert.doesNotMatch(txt, /\d+\s*(kcal|calories|%|kilos? par (semaine|mois))/i);
});

test("douleur, règles, traitement et rapport à la nourriture renvoient vers un professionnel", () => {
  for (const id of ["mal", "regles", "culpabilite", "creatine", "comparer"]) {
    assert.match(MEMBER_QUESTIONS.find((x) => x.id === id)!.a, /médecin/, id);
  }
});

test("les chiffres viennent des règles du coaching", () => {
  const a = (id: string) => MEMBER_QUESTIONS.find((x) => x.id === id)!;
  assert.match(a("creatine").a, new RegExp(`^${SUPPLEMENT_RULES.creatineGPerDay.min} à ${SUPPLEMENT_RULES.creatineGPerDay.max} g`));
  assert.match(a("quel-poids").short, new RegExp(`${TRAINING_RULES.rirBeginner.min} ou ${TRAINING_RULES.rirBeginner.max}`));
});

test("on trouve une réponse avec ses mots à elle, même mal écrits", () => {
  const ids = (q: string) => MEMBER_QUESTIONS.filter((x) => fuzzyMatchAny(questionText(x), q)).map((x) => x.id);
  assert.ok(ids("proteine").includes("proteines"));
  assert.ok(ids("creatin").includes("creatine"));
  assert.ok(ids("règles").includes("regles"));
  assert.ok(ids("pates").includes("glucides"));
  assert.ok(ids("courbature").includes("pas-de-courbatures"));
});

test("premier jour et mauvais accueil : une phrase à dire, et quelqu'un à qui parler", () => {
  const first = MEMBER_QUESTIONS.find((x) => x.id === "premier-jour")!;
  const rude = MEMBER_QUESTIONS.find((x) => x.id === "mal-recu")!;
  assert.match(first.short, /^« .+ »$/);
  for (const x of [first, rude]) assert.match(x.a, /l'accueil/, x.id);
  assert.match(rude.a, /change de salle/);
});

test("une blessure : le médecin décide, l'appli garde les charges", () => {
  const x = MEMBER_QUESTIONS.find((q) => q.id === "blessure")!;
  assert.match(x.a, /médecin/);
  assert.match(x.a, /Tant que t'as pas leur accord, tu laisses la salle/);
  assert.equal(x.link?.path, "parametres#notifications");
});

test("un homme ne lit ni règles, ni filles", () => {
  assert.equal(questionsFor("Femme").length, MEMBER_QUESTIONS.length);
  assert.equal(questionsFor(null).length, MEMBER_QUESTIONS.length);
  const his = questionsFor("Homme");
  // Seules les questions écrites pour les femmes disparaissent (la cellulite, 26/12/2026).
  assert.equal(his.length, MEMBER_QUESTIONS.filter((x) => !x.her).length);
  assert.deepEqual(MEMBER_QUESTIONS.filter((x) => x.her).map((x) => x.id), ["trop-musclee", "regles", "programme-cycle", "cellulite", "comparer"]);
  assert.ok(his.some((x) => x.id === "creatine"));
  for (const x of his) assert.doesNotMatch(questionText(x).join(" "), /\b(celles|filles?|règles|musclée|certaines|précises)\b/i, x.id);
});

test("relation difficile à la nourriture : rien sur perdre, compter ou se peser, et le médecin d'abord", () => {
  for (const gender of ["Femme", "Homme", null]) {
    const list = questionsFor(gender, true);
    assert.equal(list[0].id, "culpabilite");
    assert.match(list[0].a, /médecin/);
    for (const x of list) {
      assert.notEqual(x.theme, "poids", x.id);
      assert.doesNotMatch(questionText(x).join(" "), /maigrir|perdre du gras|calories|affiner|jeûne|\bpar kilo\b/i, x.id);
    }
    assert.ok(list.some((x) => x.id === "faim") && list.some((x) => x.id === "trop-mange"));
  }
});

test("la page et la recherche posent toutes les 2 la question du profil", () => {
  assert.match(readFileSync("components/science/AnswersView.tsx", "utf8"), /questionsFor\(gender, quiet\)/);
  assert.match(readFileSync("app/api/library-search/route.ts", "utf8"), /questionsFor\(intake\?\.gender, eatingSafetyLevel\(eating\) === "stop"\)/);
  assert.match(readFileSync("components/client/LogbookClient.tsx", "utf8"), /!quiet && checkins\.length > 0/);
});

test("la semaine difficile se prépare avant : une seule séance, et le bouton cité existe", () => {
  const q = MEMBER_QUESTIONS.find((x) => x.id === "semaine-nulle")!;
  assert.match(q.a, /une séance, tes 2 premiers exercices/);
  assert.match(readFileSync("components/client/SessionView.tsx", "utf8"), /J'ai peu de temps/);
});

test("les réponses que tout le monde lit ne s'adressent pas à une femme seulement", () => {
  for (const x of questionsFor("Homme")) assert.doesNotMatch(questionText(x).join(" "), /\b(venue|regardée|fatiguée|habituée|sportive)\b/, x.id);
});

test("le regard des autres : on ne répond pas que la personne se trompe", () => {
  const q = MEMBER_QUESTIONS.find((x) => x.id === "regard")!;
  assert.match(q.a, /^Ça arrive/);
});
