import { test } from "node:test";
import assert from "node:assert/strict";
import { groupNotes, noteDate, noteExcerpt, noteText, noteTitle } from "../note-text";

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
