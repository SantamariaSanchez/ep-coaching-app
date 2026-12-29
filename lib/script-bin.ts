import type { createAdminClient } from "@/lib/supabase-admin";

// La corbeille du Studio (29/12/2026) : ce que le coach SUPPRIME, jamais ce qu'il
// poste. Le script quitte coach_scripts (aucune autre page ne le voit) et sa ligne
// entière reste dans le journal des suppressions, colonne `detail`, jusqu'à ce
// qu'il soit remis, effacé pour de bon, ou vieux de 30 jours.

type Admin = ReturnType<typeof createAdminClient>;
type Row = Record<string, unknown>;

export const BIN_DAYS = 30;
const MARK = '{"corbeille":1';
const TABLE = "coach_script_deletion_reasons";
export type DeletionReason = "info_fausse" | "sujet_nul" | "autre";

export interface BinItem { id: string; title: string; platform: string; deletedAt: string }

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
  return toItems((data ?? []) as unknown as Row[]);
}

/** Remis tel quel, à l'étape où il était. */
export async function restoreFromBin(admin: Admin, coachId: string, ids: string[]): Promise<{ error?: string }> {
  const { data, error } = await admin.from(TABLE).select("id, detail").eq("coach_id", coachId).in("id", ids);
  if (error) return { error: "Impossible de le remettre, réessaie." };
  for (const row of (data ?? []) as unknown as Row[]) {
    const p = unpackScript(row.detail);
    if (!p) continue;
    const { error: putError } = await admin.from("coach_scripts").insert({ ...p.script, coach_id: coachId });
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
  return error ? { error: "Suppression impossible, réessaie." } : {};
}

/** Une fois par jour : ce qui dort depuis plus de 30 jours. */
export async function purgeBin(admin: Admin, now = new Date()): Promise<{ error?: string }> {
  const { error } = await admin.from(TABLE).update({ detail: null }).like("detail", `${MARK}%`).lt("created_at", binCutoff(now));
  return error ? { error: error.message } : {};
}
