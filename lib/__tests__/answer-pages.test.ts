import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANSWER_PAGES, ANSWER_THEMES, answerPage, answerWords, QUESTIONS_WITH_PAGE, type AnswerPage } from "../answer-pages";
import { MEMBER_QUESTIONS } from "../member-questions";
import { PUBLIC_PAGES } from "../public-pages";
import { toDigits } from "../digits";

const texts = (x: AnswerPage) => [
  x.h1, x.title, x.description, x.short,
  ...x.sections.flatMap((s) => [s.h, ...(s.p ?? []), ...(s.steps ?? []), ...(s.list ?? []), ...(s.after ?? []), ...(s.table?.head ?? []), ...(s.table?.rows.flat() ?? [])]),
];

test("chaque page a son adresse, son titre et sa description, à la bonne taille pour Google", () => {
  for (const key of ["slug", "h1", "title", "description", "short"] as const) {
    assert.equal(new Set(ANSWER_PAGES.map((x) => x[key])).size, ANSWER_PAGES.length, key);
  }
  for (const x of ANSWER_PAGES) {
    assert.match(x.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(x.title.length <= 60, `${x.slug} : titre ${x.title.length}`);
    assert.ok(x.description.length >= 90 && x.description.length <= 155, `${x.slug} : description ${x.description.length}`);
    assert.ok(x.short.length <= 175, `${x.slug} : réponse ${x.short.length}`);
    assert.ok(answerWords(x) >= 220, `${x.slug} : ${answerWords(x)} mots`);
    assert.ok(ANSWER_THEMES.some((t) => t.id === x.theme));
  }
});

test("chaque page mène à 3 autres, et toutes sont reliées", () => {
  const linked = new Set(ANSWER_PAGES.flatMap((x) => x.next));
  for (const x of ANSWER_PAGES) {
    assert.equal(new Set(x.next).size, 3, x.slug);
    assert.ok(!x.next.includes(x.slug), x.slug);
    for (const n of x.next) assert.ok(answerPage(n), `${x.slug} vers ${n}`);
    assert.ok(linked.has(x.slug), `rien ne mène à ${x.slug}`);
    for (const s of x.sections) if (s.link) assert.ok(answerPage(s.link) && s.link !== x.slug, `${x.slug} vers ${s.link}`);
    assert.ok(x.published <= x.updated, x.slug);
  }
});

test("jamais un guide, un prix, une promesse ni une vitesse de perte", () => {
  for (const x of ANSWER_PAGES) for (const s of texts(x)) {
    assert.doesNotMatch(s, /\bguides?\b|gratuit|commente \d|€|\beuros?\b|garanti/i, `${x.slug} : ${s}`);
    assert.doesNotMatch(s, /\d+\s*(kcal|%|kilos? par (semaine|mois))/i, `${x.slug} : ${s}`);
    assert.doesNotMatch(s, /\d+\s*calories/i, `${x.slug} : ${s}`);
    assert.doesNotMatch(s, /mes clientes|Emmanuel|Peccoux/i, `${x.slug} : ${s}`);
  }
});

test("les nombres en chiffres, aucun tiret long, aucun mot refusé", () => {
  for (const x of ANSWER_PAGES) for (const s of texts(x)) {
    assert.doesNotMatch(s, /[—–]/, x.slug);
    assert.equal(toDigits(s), s, x.slug);
    assert.doesNotMatch(s, /\b(balance|plateau|carnet|féculents?|craqu\w+|lundi|hack|palier|n'hésite)\b/i, `${x.slug} : ${s}`);
  }
});

// « t'as plus d'énergie » se lit dans les 2 sens : à l'écrit, on garde le « ne » (25/12/2026).
test("un « plus » qui veut dire « ne plus » garde son « ne »", () => {
  for (const x of ANSWER_PAGES) for (const s of texts(x)) {
    assert.doesNotMatch(s, /raison de plus|t'as plus (d'énergie|faim)|(?<!n')a plus (de|d'|aucune?) |t'arrives plus/i, `${x.slug} : ${s}`);
  }
  // Ce que Google affiche s'écrit sans faute : titres, descriptions, réponse courte.
  for (const x of ANSWER_PAGES) for (const s of [x.h1, x.title, x.description, x.short]) {
    for (const m of s.matchAll(/([^.:,]*)\bpas\b(?! à pas)/g)) assert.match(m[1], /\b(ne|n')|^ ?(et )?$/, `${x.slug} : ${s}`);
  }
});

test("une étude est dite par des chercheurs, jamais « on a suivi »", () => {
  for (const x of ANSWER_PAGES) for (const s of texts(x)) assert.doesNotMatch(s, /\bon a (suivi|fait|mesuré|comparé)\b/i, `${x.slug} : ${s}`);
});

test("ce qui touche à la santé renvoie vers un médecin", () => {
  for (const slug of ["programme-musculation-femme-debutante", "perdre-du-gras-et-prendre-du-muscle", "poids-qui-ne-bouge-pas", "perdre-du-ventre-femme", "combien-de-proteines-femme", "creatine-femme", "musculation-combien-de-temps-resultats"]) {
    assert.match(texts(answerPage(slug)!).join(" "), /médecin/, slug);
  }
});

test("les moteurs et les IA voient toutes les pages", () => {
  const llms = readFileSync("public/llms.txt", "utf8");
  for (const x of ANSWER_PAGES) {
    assert.ok(PUBLIC_PAGES.some((p) => p.path === `/reponses/${x.slug}` && p.updated === x.updated), x.slug);
    assert.ok(llms.includes(`/reponses/${x.slug}) : ${x.short}`), `llms.txt : ${x.slug}`);
  }
  for (const id of QUESTIONS_WITH_PAGE) assert.ok(MEMBER_QUESTIONS.some((q) => q.id === id), id);
});
