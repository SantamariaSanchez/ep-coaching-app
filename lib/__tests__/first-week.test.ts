import test from "node:test";
import assert from "node:assert/strict";
import { catchUpSession, firstWeekdays, plannedDate } from "@/lib/program-week";
import { buildTraining } from "@/lib/client-home";
import type { ProgramWithDays } from "@/utils/programs";

const day = (id: string, weekday: number, position: number) => ({ id, program_id: "p", day_label: `Séance ${id}`, weekday, position, exercises: [] });
const two = [day("A", 1, 0), day("B", 4, 1)];
const program = (created_at: string, days = two) => ({ id: "p", client_id: "c", name: "Mon programme", type: null, frequency: 2, is_active: true, created_at, days }) as unknown as ProgramWithDays;
const FRI = "2026-12-25";

test("la première séance tombe le jour de l'inscription, les autres sont espacées", () => {
  for (let start = 1; start <= 7; start++) for (let n = 2; n <= 6; n++) {
    const w = firstWeekdays(n, start);
    assert.equal(w[0], start);
    assert.equal(new Set(w).size, n);
  }
  assert.deepEqual(firstWeekdays(2, 5), [5, 1]);
  assert.deepEqual(firstWeekdays(3, 1), [1, 3, 5]);
  assert.deepEqual(firstWeekdays(3, 5), [5, 1, 3]);
});

test("ses jours à elle passent avant : la séance A est le prochain de ses jours", () => {
  assert.deepEqual(firstWeekdays(2, 5, [1, 3]), [1, 3]);
  assert.deepEqual(firstWeekdays(3, 3, [1, 3, 5, 6]), [3, 5, 1]);
});

test("rien n'est en retard avant que le programme existe", () => {
  assert.equal(plannedDate(1, FRI, "2026-12-25T09:00:00Z"), "2026-12-28");
  assert.equal(plannedDate(1, FRI, "2026-12-01T09:00:00Z"), "2026-12-21");
  assert.equal(catchUpSession(two, [], FRI, "2026-12-25T09:00:00Z"), null);
  assert.deepEqual(buildTraining(program("2026-12-25T09:00:00Z"), [], [], FRI).week.filter((d) => d.planned), []);
});

test("jour de repos avec une séance en attente : elle est proposée, sauf la veille ou le lendemain d'une autre", () => {
  const old = "2026-12-01T09:00:00Z";
  // Samedi : lundi et jeudi pas faites.
  assert.equal(catchUpSession(two, [], "2026-12-26", old)?.id, "A");
  assert.equal(catchUpSession(two, [{ day_label: "Séance A", session_date: "2026-12-21" }], "2026-12-26", old)?.id, "B");
  // Mercredi : la suivante est demain. Dimanche : lundi arrive.
  assert.equal(catchUpSession(two, [], "2026-12-23", old), null);
  assert.equal(catchUpSession(two, [], "2026-12-27", old), null);
  // Elle s'est entraînée hier.
  assert.equal(catchUpSession(two, [{ day_label: "Séance A", session_date: "2026-12-25" }], "2026-12-26", old), null);
  const home = buildTraining(program(old), [], [], "2026-12-26");
  assert.equal(home.today, null);
  assert.equal(home.left?.dayLabel, "Séance A");
  assert.ok(home.next);
});
