import { test } from "node:test";
import assert from "node:assert/strict";
import { isInTrash, trashDaysLeft, trashCutoff, TRASH_DAYS } from "../script-trash";
import { markScriptPublished, purgeScriptTrash, reopenPublishedScript, reopenedStatus } from "../script-publish";

const now = new Date("2026-12-23T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

test("un script publié reste cinq jours dans la corbeille", () => {
  assert.equal(TRASH_DAYS, 5);
  assert.ok(isInTrash({ status: "publie", updated_at: ago(4.9) }, now));
  assert.ok(!isInTrash({ status: "publie", updated_at: ago(5.1) }, now));
  assert.ok(!isInTrash({ status: "a_tourner", updated_at: ago(1) }, now));
  assert.equal(trashDaysLeft(ago(0), now), 5);
  assert.equal(trashDaysLeft(ago(3.5), now), 2);
  assert.equal(trashDaysLeft(ago(4.9), now), 1);
});

type Row = Record<string, unknown>;
/** Faux client Supabase : filtres enchaînés sur des tables en mémoire. */
function fakeAdmin(db: Record<string, Row[]>, failOn?: string) {
  let n = 0;
  return {
    from(table: string) {
      const tests: ((r: Row) => boolean)[] = [];
      let op: "select" | "update" | "delete" | "insert" = "select";
      let patch: Row = {};
      let order: { key: string; asc: boolean } | null = null;
      const run = () => {
        if (failOn === table) return { data: null, error: { message: "panne" } };
        if (op === "insert") { db[table].push({ id: `n${++n}`, ...patch }); return { data: null, error: null }; }
        let hit = db[table].filter((r) => tests.every((f) => f(r)));
        if (order) { const o = order; hit = hit.slice().sort((a, b) => String(a[o.key]).localeCompare(String(b[o.key])) * (o.asc ? 1 : -1)); }
        if (op === "update") hit.forEach((r) => Object.assign(r, patch));
        if (op === "delete") db[table] = db[table].filter((r) => !hit.includes(r));
        return { data: hit, error: null };
      };
      const q = {
        select: () => q,
        update: (p: Row) => ((op = "update"), (patch = p), q),
        insert: (p: Row) => ((op = "insert"), (patch = p), q),
        delete: () => ((op = "delete"), q),
        eq: (k: string, v: unknown) => (tests.push((r) => r[k] === v), q),
        neq: (k: string, v: unknown) => (tests.push((r) => r[k] !== v), q),
        lt: (k: string, v: string) => (tests.push((r) => String(r[k]) < v), q),
        in: (k: string, v: unknown[]) => (tests.push((r) => v.includes(r[k])), q),
        order: (key: string, o?: { ascending?: boolean }) => ((order = { key, asc: o?.ascending !== false }), q),
        limit: () => q,
        maybeSingle: async () => { const r = run(); return { ...r, data: r.data?.[0] ?? null }; },
        then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, ko),
      };
      return q;
    },
  } as unknown as Parameters<typeof purgeScriptTrash>[0];
}

const script = (id: string, o: Row = {}): Row => ({ id, coach_id: "c", title: `T ${id}`, hook: null, pillar: null, platform: "reel", source_reference: null, status: "publie", updated_at: ago(9), ...o });

test("purge : efface les vieux publiés, garde ceux qui ont amené un lead et tout le reste", async () => {
  const db = {
    coach_scripts: [script("vieux"), script("lead"), script("recent", { updated_at: ago(2) }), script("tourne", { status: "tourne" }), script("atourner", { status: "a_tourner" })],
    leads: [{ origin_script_id: "lead" }],
  };
  const res = await purgeScriptTrash(fakeAdmin(db), now);
  assert.deepEqual(res, { deleted: 1, kept: 1 });
  assert.deepEqual(db.coach_scripts.map((r) => r.id), ["lead", "recent", "tourne", "atourner"]);
  assert.ok(trashCutoff(now) < ago(2));
});

test("purge : si les leads ne se lisent pas, rien n'est effacé", async () => {
  const db = { coach_scripts: [script("vieux")], leads: [] };
  const res = await purgeScriptTrash(fakeAdmin(db, "leads"), now);
  assert.equal(res.error, "panne");
  assert.equal(db.coach_scripts.length, 1);
});

test("publier puis récupérer : rien n'est perdu, le journal suit, un double clic compte une fois", async () => {
  const db = { coach_scripts: [script("a", { status: "tourne", content: "texte" })], content_published_log: [] as Row[] };
  const admin = fakeAdmin(db);
  assert.equal((await markScriptPublished(admin, "c", "a")).title, "T a");
  assert.equal((await markScriptPublished(admin, "c", "a")).already, true);
  assert.equal(db.coach_scripts[0].status, "publie");
  assert.equal(db.content_published_log.length, 1);
  assert.equal((await reopenPublishedScript(admin, "c", "a")).status, "tourne");
  assert.equal(db.coach_scripts[0].content, "texte");
  assert.equal(db.content_published_log.length, 0);
  assert.ok((await reopenPublishedScript(admin, "autre", "a")).error);
});

test("un post écrit récupéré revient à publier, une vidéo revient en tournée", () => {
  assert.equal(reopenedStatus("linkedin"), "a_tourner");
  assert.equal(reopenedStatus("reel"), "tourne");
});
