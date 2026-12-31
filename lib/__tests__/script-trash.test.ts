import { test } from "node:test";
import assert from "node:assert/strict";
import { postedCutoff, postedDaysAgo } from "../script-trash";
import { markScriptPublished, reopenPublishedScript, reopenedStatus, takenReelTitles } from "../script-publish";
import { binUntouched, emptyBin, listBin, moveToBin, purgeBin, restoreFromBin } from "../script-bin";

const now = new Date("2026-12-23T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

test("« hier » se compte en jours de Paris, pas en 24 heures", () => {
  assert.equal(postedDaysAgo("2026-12-22T22:30:00Z", now), 1);
  assert.equal(postedDaysAgo("2026-12-22T23:30:00Z", now), 0);
  assert.equal(postedDaysAgo(ago(3), now), 3);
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
        if (op === "insert") { const rows = (Array.isArray(patch) ? patch : [patch]).map((r: Row) => ({ id: `n${++n}`, created_at: now.toISOString(), ...r })); db[table].push(...rows); return { data: rows, error: null }; }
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
        gte: (k: string, v: string) => (tests.push((r) => String(r[k]) >= v), q),
        lt: (k: string, v: string) => (tests.push((r) => String(r[k]) < v), q),
        like: (k: string, v: string) => (tests.push((r) => String(r[k] ?? "").startsWith(v.replace(/%$/, ""))), q),
        in: (k: string, v: unknown[]) => (tests.push((r) => v.includes(r[k])), q),
        order: (key: string, o?: { ascending?: boolean }) => ((order = { key, asc: o?.ascending !== false }), q),
        limit: () => q,
        maybeSingle: async () => { const r = run(); return { ...r, data: r.data?.[0] ?? null }; },
        then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, ko),
      };
      return q;
    },
  } as unknown as Parameters<typeof purgeBin>[0];
}

const script = (id: string, o: Row = {}): Row => ({ id, coach_id: "c", title: `T ${id}`, hook: null, pillar: null, platform: "reel", source_reference: null, status: "publie", updated_at: ago(9), ...o });

const J0 = "coach_script_deletion_reasons";
test("posté depuis plus de 30 jours : effacé ; celui qui a amené un lead garde son titre, sans texte", async () => {
  const old = { updated_at: ago(40), content: "texte" };
  const db = {
    coach_scripts: [script("reel", old), script("lead", old), script("recent", { content: "texte" }), script("afaire", { ...old, status: "a_tourner" })],
    leads: [{ origin_script_id: "lead" }],
    [J0]: [] as Row[],
  };
  assert.deepEqual(await purgeBin(fakeAdmin(db), now), { deleted: 1, kept: 1 });
  assert.deepEqual(db.coach_scripts.map((r) => [r.id, r.content]), [["lead", ""], ["recent", "texte"], ["afaire", "texte"]]);
  // Le lendemain, le titre gardé ne repasse pas.
  assert.deepEqual(await purgeBin(fakeAdmin(db), now), { deleted: 0, kept: 0 });
  assert.ok(postedCutoff(now) < ago(29));
});

test("purge : si les leads ne se lisent pas, rien n'est effacé", async () => {
  const db = { coach_scripts: [script("vieux", { updated_at: ago(40), content: "texte" })], leads: [], [J0]: [] as Row[] };
  const res = await purgeBin(fakeAdmin(db, "leads"), now);
  assert.equal(res.error, "panne");
  assert.equal(db.coach_scripts.length, 1);
});

test("posté : dans la corbeille, il se remet, ou part quand on la vide, sans toucher aux autres", async () => {
  const db = {
    coach_scripts: [script("p1", { content: "a", title: "Un" }), script("p2", { content: "b", platform: "linkedin" }), script("todo", { status: "a_tourner", content: "c" }), script("autre", { coach_id: "x", content: "d" })],
    leads: [] as Row[], content_published_log: [{ id: "l", coach_id: "c", title: "Un", platform: "reel", published_at: new Date().toISOString() }] as Row[], [J0]: [] as Row[],
  };
  const admin = fakeAdmin(db);
  assert.deepEqual((await listBin(admin, "c")).map((x) => [x.id, x.posted]), [["p1", true], ["p2", true]]);
  assert.deepEqual(await restoreFromBin(admin, "c", ["p2", "autre"]), {});
  assert.equal(db.coach_scripts.find((r) => r.id === "p2")?.status, "a_tourner");
  assert.equal(db.coach_scripts.find((r) => r.id === "autre")?.status, "publie");
  assert.deepEqual(await emptyBin(admin, "c"), {});
  assert.deepEqual(db.coach_scripts.map((r) => r.id), ["p2", "todo", "autre"]);
  // La corbeille vidée, le titre posté reste pris : on ne réécrit pas le même reel.
  assert.ok((await takenReelTitles(admin, "c")).includes("Un"));
});

const J = J0;
const binDb = () => ({ coach_scripts: [script("a", { status: "tourne", content: "texte" }), script("b", { status: "a_tourner" }), script("autre", { coach_id: "x", status: "a_tourner" })], leads: [{ id: "l1", origin_script_id: "a" }] as Row[], [J]: [] as Row[] });

test("corbeille : supprimé puis remis, à l'identique, avec ses leads", async () => {
  const db = binDb();
  const admin = fakeAdmin(db);
  const { bin } = await moveToBin(admin, "c", ["a", "autre"], "sujet_nul");
  assert.equal(bin?.length, 1);
  assert.deepEqual(db.coach_scripts.map((r) => r.id), ["b", "autre"]);
  assert.equal((await listBin(admin, "c"))[0].title, "T a");
  db.leads[0].origin_script_id = null;
  assert.deepEqual(await restoreFromBin(admin, "c", [bin![0].id]), {});
  assert.equal(db.coach_scripts.find((r) => r.id === "a")?.content, "texte");
  assert.equal(db.coach_scripts.find((r) => r.id === "a")?.status, "tourne");
  assert.equal(db.leads[0].origin_script_id, "a");
  assert.equal((await listBin(admin, "c")).length, 0);
});

test("corbeille : sans copie gardée, rien n'est supprimé", async () => {
  const db = binDb();
  assert.ok((await moveToBin(fakeAdmin(db, J), "c", ["a"], "autre")).error);
  assert.equal(db.coach_scripts.length, 3);
});

test("tout supprimer : le texte part, la raison reste, un autre coach garde la sienne", async () => {
  const db = binDb();
  const admin = fakeAdmin(db);
  await moveToBin(admin, "c", ["a", "b"], "info_fausse");
  await moveToBin(admin, "x", ["autre"], "autre");
  await emptyBin(admin, "c");
  assert.equal((await listBin(admin, "c")).length, 0);
  assert.equal(db[J].length, 3);
  assert.equal(db[J][0].reason, "info_fausse");
  assert.equal((await listBin(admin, "x")).length, 1);
  await purgeBin(admin, new Date(now.getTime() + 31 * 86_400_000));
  assert.equal((await listBin(admin, "x")).length, 0);
});

test("tourné par erreur : il revient à tourner sans toucher au journal", async () => {
  const db = { coach_scripts: [script("a", { status: "tourne" })], content_published_log: [{ id: "l", coach_id: "c", title: "T a", platform: "reel", published_at: ago(9) }] as Row[] };
  assert.equal((await reopenPublishedScript(fakeAdmin(db), "c", "a", "a_tourner")).status, "a_tourner");
  assert.equal(db.coach_scripts[0].status, "a_tourner");
  assert.equal(db.content_published_log.length, 1);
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

test("corbeille après X jours : seulement ce que personne n'a touché, et le remettre le garde", async () => {
  const db = {
    coach_scripts: [
      script("vieux", { status: "a_tourner", updated_at: ago(15), content: "texte" }),
      script("repris", { status: "a_tourner", updated_at: ago(3) }),
      script("filme", { status: "tourne", updated_at: ago(40) }),
      script("poste", { status: "publie", updated_at: ago(40) }),
      script("autre", { coach_id: "x", status: "a_tourner", updated_at: ago(40) }),
    ],
    leads: [] as Row[], [J]: [] as Row[],
  };
  const admin = fakeAdmin(db);
  assert.deepEqual(await binUntouched(admin, "c", 0, now), { moved: 0 });
  assert.equal(db.coach_scripts.length, 5);
  assert.deepEqual(await binUntouched(admin, "c", 14, now), { moved: 1 });
  assert.deepEqual(db.coach_scripts.map((r) => r.id), ["repris", "filme", "poste", "autre"]);
  const [item] = (await listBin(admin, "c")).filter((x) => !x.posted);
  assert.deepEqual(await restoreFromBin(admin, "c", [item.id]), {});
  // Remis : il a de nouveau 14 jours devant lui.
  assert.deepEqual(await binUntouched(admin, "c", 14, now), { moved: 0 });
  assert.equal(db.coach_scripts.find((r) => r.id === "vieux")?.content, "texte");
});
