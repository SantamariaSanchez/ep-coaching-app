import type { createAdminClient } from "@/lib/supabase-admin";
import { postedCutoff } from "@/lib/script-trash";
import { reopenPublishedScript } from "@/lib/script-publish";
import { rulesFromAnswers } from "@/lib/studio-rules";

// La corbeille du Studio (29/12/2026) : ce qui est posté et ce qui est supprimé.
// « Les trucs postés ne servent plus à rien, la corbeille c'est au cas où on s'est
// trompé de bouton. » Tout se remet, tout se vide, et 30 jours après ça part seul.
// - Posté : la ligne reste dans coach_scripts, statut « publie » (lib/script-publish.ts).
// - Supprimé : la ligne quitte coach_scripts et reste entière dans le journal des
//   suppressions, colonne `detail`.
// Vidé alors qu'il a amené un lead : le texte part, le titre reste, sinon le lead
// perdrait le contenu d'où il vient.

type Admin = ReturnType<typeof createAdminClient>;
type Row = Record<string, unknown>;

export const BIN_DAYS = 30;
const MARK = '{"corbeille":1';
const TABLE = "coach_script_deletion_reasons";
export type DeletionReason = "info_fausse" | "sujet_nul" | "autre";

export interface BinItem { id: string; title: string; platform: string; deletedAt: string; posted?: boolean }

export const binCutoff = (now: Date): string => new Date(now.getTime() - BIN_DAYS * 86_400_000).toISOString();
export const packScript = (script: Row, leads: string[]): string => JSON.stringify({ corbeille: 1, leads, script });
export function unpackScript(detail: unknown): { script: Row; leads: string[] } | null {
  if (typeof detail !== "string" || !detail.startsWith(MARK)) return null;
  try {
    const p = JSON.parse(detail) as { script?: Row; leads?: string[] };
    return p.script?.id ? { script: p.script, leads: Array.isArray(p.leads) ? p.leads : [] } : null;
  } catch {
    return null;
  }
}

/** À la corbeille. La copie s'écrit avant l'effacement : sans copie, rien n'est supprimé. */
export async function moveToBin(admin: Admin, coachId: string, ids: string[], reason: DeletionReason): Promise<{ error?: string; bin?: BinItem[] }> {
  const { data, error } = await admin.from("coach_scripts").select("*").eq("coach_id", coachId).in("id", ids);
  if (error) return { error: "Suppression impossible, réessaie." };
  const rows = (data ?? []) as unknown as Row[];
  if (!rows.length) return { bin: [] };
  const found = rows.map((r) => r.id as string);
  const { data: leads } = await admin.from("leads").select("id, origin_script_id").in("origin_script_id", found);
  const leadsOf = (id: unknown) => ((leads ?? []) as { id: string; origin_script_id: string }[]).filter((l) => l.origin_script_id === id).map((l) => l.id);
  const { data: kept, error: keepError } = await admin
    .from(TABLE)
    .insert(rows.map((r) => ({ coach_id: coachId, script_title: r.title, pillar: r.pillar, platform: r.platform, format: r.format, reason, detail: packScript(r, leadsOf(r.id)) })))
    .select("id, script_title, platform, created_at");
  if (keepError || !kept) return { error: "Suppression impossible, réessaie." };
  const bin = toItems(kept as unknown as Row[]);
  const { error: delError } = await admin.from("coach_scripts").delete().eq("coach_id", coachId).in("id", found);
  if (delError) {
    await admin.from(TABLE).delete().eq("coach_id", coachId).in("id", bin.map((b) => b.id));
    return { error: "Suppression impossible, réessaie." };
  }
  return { bin };
}

const toItems = (rows: Row[]): BinItem[] => rows.map((r) => ({ id: r.id as string, title: r.script_title as string, platform: (r.platform as string | null) ?? "reel", deletedAt: r.created_at as string }));

export async function listBin(admin: Admin, coachId: string): Promise<BinItem[]> {
  const { data } = await admin.from(TABLE).select("id, script_title, platform, created_at").eq("coach_id", coachId).like("detail", `${MARK}%`).order("created_at", { ascending: false }).limit(300);
  const { data: posted } = await admin.from("coach_scripts").select("id, title, platform, updated_at").eq("coach_id", coachId).eq("status", "publie").neq("content", "").order("updated_at", { ascending: false }).limit(500);
  const sent = ((posted ?? []) as unknown as Row[]).map((r): BinItem => ({ id: r.id as string, title: r.title as string, platform: (r.platform as string | null) ?? "reel", deletedAt: r.updated_at as string, posted: true }));
  return [...toItems((data ?? []) as unknown as Row[]), ...sent].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

/** Remis tel quel, à l'étape où il était. Sa date repart de maintenant, sinon le ménage du matin le reprendrait. */
export async function restoreFromBin(admin: Admin, coachId: string, ids: string[]): Promise<{ error?: string }> {
  const { data, error } = await admin.from(TABLE).select("id, detail").eq("coach_id", coachId).in("id", ids);
  if (error) return { error: "Impossible de le remettre, réessaie." };
  const { data: posted } = await admin.from("coach_scripts").select("id").eq("coach_id", coachId).eq("status", "publie").in("id", ids);
  for (const s of (posted ?? []) as unknown as Row[]) {
    const res = await reopenPublishedScript(admin, coachId, s.id as string);
    if (res.error) return { error: res.error };
  }
  for (const row of (data ?? []) as unknown as Row[]) {
    const p = unpackScript(row.detail);
    if (!p) continue;
    const { error: putError } = await admin.from("coach_scripts").insert({ ...p.script, coach_id: coachId, updated_at: new Date().toISOString() });
    if (putError) return { error: "Impossible de le remettre, réessaie." };
    if (p.leads.length) await admin.from("leads").update({ origin_script_id: p.script.id }).in("id", p.leads);
    await admin.from(TABLE).delete().eq("coach_id", coachId).eq("id", row.id as string);
  }
  return {};
}

/** Effacé pour de bon : la raison reste au journal, le texte part. Sans `ids`, tout. */
export async function emptyBin(admin: Admin, coachId: string, ids?: string[]): Promise<{ error?: string }> {
  let q = admin.from(TABLE).update({ detail: null }).eq("coach_id", coachId).like("detail", `${MARK}%`);
  if (ids) q = q.in("id", ids);
  const { error } = await q;
  if (error) return { error: "Suppression impossible, réessaie." };
  let posted = admin.from("coach_scripts").select("id").eq("coach_id", coachId).eq("status", "publie").neq("content", "");
  if (ids) posted = posted.in("id", ids);
  const { data, error: readError } = await posted;
  if (readError) return { error: "Suppression impossible, réessaie." };
  const res = await erasePosted(admin, ((data ?? []) as unknown as Row[]).map((r) => r.id as string));
  return res.error ? { error: "Suppression impossible, réessaie." } : {};
}

/** Efface des scripts postés. Celui qui a amené un lead garde son titre, sans texte. */
async function erasePosted(admin: Admin, ids: string[]): Promise<{ deleted: number; kept: number; error?: string }> {
  let deleted = 0;
  let kept = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const { data: leads, error } = await admin.from("leads").select("origin_script_id").in("origin_script_id", part);
    // Sans savoir lesquels ont amené un lead, on n'efface rien.
    if (error) return { deleted, kept, error: error.message };
    const used = new Set(((leads ?? []) as { origin_script_id: string }[]).map((l) => l.origin_script_id));
    const gone = part.filter((id) => !used.has(id));
    const stay = part.filter((id) => used.has(id));
    // Le statut est revérifié : un script remis entre-temps reste.
    if (gone.length) {
      const { error: e } = await admin.from("coach_scripts").delete().in("id", gone).eq("status", "publie");
      if (e) return { deleted, kept, error: e.message };
    }
    if (stay.length) {
      const { error: e } = await admin.from("coach_scripts").update({ content: "", instagram_caption: null }).in("id", stay).eq("status", "publie");
      if (e) return { deleted, kept, error: e.message };
    }
    deleted += gone.length;
    kept += stay.length;
  }
  return { deleted, kept };
}

/** « Corbeille après X jours » : à tourner, ni filmé ni retouché depuis. Un script tourné ou posté ne bouge jamais. */
export async function binUntouched(admin: Admin, coachId: string, days: number, now = new Date()): Promise<{ moved: number; error?: string }> {
  if (!(days > 0)) return { moved: 0 };
  const before = new Date(now.getTime() - days * 86_400_000).toISOString();
  const { data, error } = await admin.from("coach_scripts").select("id").eq("coach_id", coachId).eq("status", "a_tourner").lt("updated_at", before).limit(1000);
  if (error) return { moved: 0, error: error.message };
  const ids = ((data ?? []) as unknown as Row[]).map((r) => r.id as string);
  let moved = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const res = await moveToBin(admin, coachId, ids.slice(i, i + 100), "autre");
    if (res.error) return { moved, error: res.error };
    moved += res.bin?.length ?? 0;
  }
  return { moved };
}

/** Le ménage du matin, pour les coachs qui l'ont allumé. */
export async function binUntouchedForAll(admin: Admin, now = new Date()): Promise<{ moved: number; error?: string }> {
  const { data, error } = await admin.from("user_app_setup").select("user_id, answers").gt("answers->studio->rules->bin", 0);
  if (error) return { moved: 0, error: error.message };
  let moved = 0;
  let failed: string | undefined;
  for (const row of (data ?? []) as { user_id: string; answers: unknown }[]) {
    const res = await binUntouched(admin, row.user_id, rulesFromAnswers(row.answers).bin, now);
    moved += res.moved;
    failed ??= res.error;
  }
  return { moved, ...(failed ? { error: failed } : {}) };
}

/** Une fois par jour : ce qui dort depuis plus de 30 jours. */
export async function purgeBin(admin: Admin, now = new Date()): Promise<{ deleted: number; kept: number; error?: string }> {
  const { error } = await admin.from(TABLE).update({ detail: null }).like("detail", `${MARK}%`).lt("created_at", binCutoff(now));
  const { data, error: readError } = await admin.from("coach_scripts").select("id").eq("status", "publie").neq("content", "").lt("updated_at", postedCutoff(now)).order("updated_at").limit(200);
  const res = await erasePosted(admin, ((data ?? []) as unknown as Row[]).map((r) => r.id as string));
  const failed = error?.message ?? readError?.message ?? res.error;
  return { deleted: res.deleted, kept: res.kept, ...(failed ? { error: failed } : {}) };
}
