import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanMarkdown, deriveTitle, groupNotes, noteBody, noteDate, noteExcerpt, noteProgress, noteText, noteTitle, parseTags, splitIcon, toMarkdown } from "../note-text";

const note = (o: Partial<Parameters<typeof noteTitle>[0]> = {}) => ({ title: "", body: "", attachment_path: null, created_at: "2026-10-15T10:00:00Z", ...o });

test("titre lisible : une photo sans texte porte sa date", () => {
  assert.equal(noteTitle(note({ title: "Capture", attachment_path: "x.jpg" })), "Photo du 15 octobre");
  assert.equal(noteTitle(note({ body: "Tourner à la salle\nmardi" })), "Tourner à la salle");
  assert.equal(noteTitle(note({ title: "Question de cliente", body: "autre" })), "Question de cliente");
});

test("un seul texte : le titre n'est jamais écrit deux fois ni perdu", () => {
  assert.equal(noteText({ title: "Un", body: "Un\ndeux" }), "Un\ndeux");
  assert.equal(noteText({ title: "Titre à part", body: "le texte" }), "Titre à part\nle texte");
  assert.equal(noteText({ title: "Capture", body: "" }), "");
  assert.equal(noteExcerpt({ title: "Un", body: "Un\n\ndeux  trois" }), "deux trois");
});

test("rangement par date, épinglées d'abord", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  const n = (id: string, updated_at: string, pinned = false) => ({ id, updated_at, pinned });
  const g = groupNotes([n("oct", "2026-10-15T10:00:00Z"), n("auj", "2026-12-23T08:00:00Z"), n("hier", "2026-12-22T08:00:00Z"), n("sem", "2026-12-18T08:00:00Z"), n("pin", "2025-01-01T08:00:00Z", true)], now);
  assert.deepEqual(g.map((x) => x.label), ["Épinglées", "Aujourd'hui", "Hier", "7 derniers jours", "Octobre 2026"]);
  assert.equal(noteDate("2026-12-23T08:05:00Z", now), "09:05");
  assert.match(noteDate("2025-01-01T08:00:00Z", now), /2025/);
});

test("mise en forme : jamais visible dans la liste", () => {
  const body = "## Mardi\n\n- [x] **squat** 3 séries\n- [ ] rdl\n\n---\n\n> penser à [filmer](https://x.fr)";
  assert.equal(deriveTitle(body), "Mardi");
  assert.equal(noteExcerpt({ title: "Mardi", body }), "squat 3 séries rdl penser à filmer");
  assert.deepEqual(noteProgress(body), { done: 1, total: 2 });
  assert.equal(noteProgress("rien"), null);
});

test("les anciennes notes gardent leurs lignes, et le format reste stable", () => {
  const md = toMarkdown("Courses\nskyr\n- un\n- deux\nfin");
  assert.equal(md, "Courses\n\nskyr\n\n- un\n- deux\n\nfin");
  assert.equal(toMarkdown(md), md);
  assert.equal(toMarkdown("a  \nb"), "a  \nb");
  assert.deepEqual(parseTags(cleanMarkdown("#idee\\_reel ok")), ["idee_reel"]);
});

test("le titre sort du corps sans rien perdre", () => {
  assert.equal(noteBody({ title: "Un", body: "Un\ndeux" }), "deux");
  assert.equal(noteBody({ title: "À part", body: "le texte" }), "le texte");
  assert.equal(noteBody({ title: "Un", body: "Un #salle\ndeux" }), "Un #salle\ndeux");
  const long = "mot ".repeat(40).trim();
  assert.equal(noteBody({ title: deriveTitle(long), body: `${long}\nsuite` }), `${long}\nsuite`);
  assert.deepEqual(splitIcon("🍓 Courses"), { icon: "🍓", title: "Courses" });
  assert.deepEqual(splitIcon("3 séries"), { icon: null, title: "3 séries" });
});
