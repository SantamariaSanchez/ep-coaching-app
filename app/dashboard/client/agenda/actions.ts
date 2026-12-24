"use server";

import { requireAuth } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { revalidatePath } from "next/cache";
import { getAgendaSettings, type ScheduleBlock } from "@/utils/agenda";
import { isBlockTimeAlreadyPastToday } from "@/lib/schedule-time";
import { isBlockOnDate } from "@/lib/agenda-day";
import { stripProtected } from "@/lib/safe-row";
import {
  blockKind,
  mealSlotOf,
  overlaps,
  placeAll,
  sanitizePrefs,
  sanitizeTemplateBlock,
  sanitizeTemplates,
  sanitizeWindow,
  toCalendar,
  type AgendaPrefs,
  type DayTemplate,
  type TemplateBlock,
} from "@/lib/agenda-engine";
import { applyHidden, type AgendaOps } from "@/lib/agenda-bulk";
import { todayInParis } from "@/lib/dates";
import { cleanMealTimes, planMealBlocks, type MealTime } from "@/lib/meal-agenda";
import { dbErrorResult } from "@/lib/db-error";

// Chacun (client ou coach pour lui-même) gère uniquement son propre agenda —
// pas de paramètre clientId, l'utilisateur connecté est toujours le
// propriétaire du bloc. Le coach consulte l'agenda d'un client en lecture
// seule ailleurs (fiche client), jamais via ces actions.
//
// Client admin (bypass RLS) plutôt que le client serveur classique — la
// table a RLS désactivée en théorie, mais mieux vaut ne pas dépendre de cet
// état pour une simple insertion, comme partout ailleurs dans l'app où le
// serveur écrit des données pour le compte de l'utilisateur.

interface BlockData {
  day_of_week: number;
  start_time: string;
  end_time: string;
  label: string;
  color: string;
  icon: string | null;
  notes: string | null;
  tasks: string[];
  notify: boolean;
  /** Lien séance / repas / trajet (migration 20261020), optionnel. */
  link_ref?: string | null;
  /** Renseigné = bloc ponctuel (rendez-vous, imprévu) valable ce jour-là seulement. */
  specific_date?: string | null;
}

// ── Colonne link_ref (migration 20261020) ──────────────────────────────────
// Le code doit tourner que la migration soit passée ou non (elle s'exécute à
// la main dans le SQL Editor) : si la colonne n'existe pas encore, on
// réessaie sans elle, le bloc est enregistré sans son lien (déduit alors du
// nom et de l'icône, voir lib/agenda-engine.ts).
function isUnknownColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  return /does not exist|could not find the .* column/i.test(error.message ?? "");
}

function withoutLink<T extends Record<string, unknown>>(row: T): Omit<T, "link_ref"> {
  const copy = { ...row };
  delete copy.link_ref;
  return copy;
}

type Admin = ReturnType<typeof createAdminClient>;

async function insertRows(supabase: Admin, rows: Record<string, unknown>[]): Promise<{ data: ScheduleBlock[] | null; error: string | null }> {
  if (rows.length === 0) return { data: [], error: null };
  let res = await supabase.from("schedule_blocks").insert(rows).select();
  if (isUnknownColumnError(res.error)) res = await supabase.from("schedule_blocks").insert(rows.map(withoutLink)).select();
  if (res.error || !res.data) return { data: null, error: res.error?.message ?? "Erreur." };
  return { data: res.data as ScheduleBlock[], error: null };
}

function cleanLinkRef(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, 120) : null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanDate(v: unknown): string | null {
  return typeof v === "string" && DATE_RE.test(v) ? v : null;
}

// Un bloc dont le jour est aujourd'hui et l'heure déjà passée doit être
// marqué "déjà notifié aujourd'hui" dès sa création/modification, sinon le
// cron (toutes les 5 min, voir app/api/cron/schedule-block-notify) le trouve
// "dû" et envoie une notification parasite dans les minutes qui suivent au
// lieu d'attendre la vraie prochaine occurrence la semaine suivante. Bug réel
// remonté le 2026-08-30 ("ça m'envoie des notifs à 16h42 pour le
// pré-workout" — le bloc venait d'être créé à 16h08 pour un horaire de 14h00).
function initialLastNotifiedAt(dayOfWeek: number, startTime: string): string | null {
  return isBlockTimeAlreadyPastToday(dayOfWeek, startTime) ? new Date().toISOString() : null;
}

function revalidateAgendaPaths() {
  revalidatePath("/dashboard/client/agenda");
  revalidatePath("/dashboard/client/aujourdhui");
  revalidatePath("/dashboard/coach/moi/agenda");
}

export async function addScheduleBlock(
  data: BlockData
): Promise<{ error?: string; block?: ScheduleBlock }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };

  const supabase = createAdminClient();
  const { data: rows, error } = await insertRows(supabase, [
    {
      ...stripProtected(data),
      owner_id: guard.userId,
      link_ref: cleanLinkRef(data.link_ref),
      specific_date: cleanDate(data.specific_date),
      last_notified_at: initialLastNotifiedAt(data.day_of_week, data.start_time),
    },
  ]);

  if (error || !rows?.[0]) return { error: error ?? "Erreur." };

  revalidateAgendaPaths();
  return { block: rows[0] };
}

// Même bloc posé sur plusieurs jours d'un coup ("répéter aussi le lun/mer/ven")
// — un seul aller retour serveur au lieu d'appeler addScheduleBlock en boucle
// côté client, et une seule revalidation.
export async function addScheduleBlocksBulk(
  data: BlockData,
  days: number[]
): Promise<{ error?: string; blocks?: ScheduleBlock[] }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };

  const uniqueDays = Array.from(new Set(days)).filter((d) => d >= 1 && d <= 7);
  if (uniqueDays.length === 0) return { error: "Aucun jour sélectionné." };

  const supabase = createAdminClient();
  const { data: rows, error } = await insertRows(
    supabase,
    uniqueDays.map((day_of_week) => ({
      owner_id: guard.userId,
      day_of_week,
      start_time: data.start_time,
      end_time: data.end_time,
      label: data.label,
      color: data.color,
      icon: data.icon,
      notes: data.notes,
      tasks: data.tasks,
      notify: data.notify,
      link_ref: cleanLinkRef(data.link_ref),
      last_notified_at: initialLastNotifiedAt(day_of_week, data.start_time),
    }))
  );

  if (error || !rows) return { error: error ?? "Erreur." };

  revalidateAgendaPaths();
  return { blocks: rows as ScheduleBlock[] };
}

export async function updateScheduleBlock(
  blockId: string,
  data: BlockData
): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };

  const supabase = createAdminClient();
  const patch: Record<string, unknown> = {
    ...stripProtected(data),
    // Recalculé à chaque modification (nouveau jour/heure ou juste un
    // autre champ) : voir initialLastNotifiedAt plus haut. Idempotent et
    // sans risque de double envoi — au pire ça avance l'horodatage
    // "déjà géré aujourd'hui" sans jamais renvoyer de notif au passage.
    last_notified_at: initialLastNotifiedAt(data.day_of_week, data.start_time),
  };
  if ("link_ref" in data) patch.link_ref = cleanLinkRef(data.link_ref);
  // Ponctuel ou récurrent : fixé à la création, jamais changé par une modification.
  delete patch.specific_date;
  let { error } = await supabase.from("schedule_blocks").update(patch).eq("id", blockId).eq("owner_id", guard.userId);
  if (isUnknownColumnError(error)) {
    ({ error } = await supabase.from("schedule_blocks").update(withoutLink(patch)).eq("id", blockId).eq("owner_id", guard.userId));
  }

  if (error) return dbErrorResult(error, "agenda");

  revalidateAgendaPaths();
  return {};
}

export async function deleteScheduleBlock(blockId: string): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("schedule_blocks")
    .delete()
    .eq("id", blockId)
    .eq("owner_id", guard.userId);

  if (error) return dbErrorResult(error, "agenda");

  revalidateAgendaPaths();
  return {};
}

// Tâches à cocher dans un bloc d'agenda (voir supabase/migrations/
// 20260815e_schedule_block_task_logs.sql) — le client envoie l'ensemble des
// clés cochées pour la journée (même mécanique que logSteps/completed_items
// dans components/steps/StepsClient.tsx), pas une clé à la fois : un seul
// upsert simple plutôt qu'une opération de tableau côté base.
export async function saveScheduleBlockTaskCompletion(
  date: string,
  completedKeys: string[]
): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("schedule_block_task_logs")
    .upsert(
      { owner_id: guard.userId, log_date: date, completed_keys: completedKeys, updated_at: new Date().toISOString() },
      { onConflict: "owner_id,log_date" }
    );

  if (error) {
    console.error("saveScheduleBlockTaskCompletion error:", error);
    return { error: "Erreur serveur, réessaie." };
  }

  revalidateAgendaPaths();
  return {};
}

// ── Bouger, copier, supprimer un ou plusieurs blocs (24/12) ─────────────────
// Le calcul (ce jour seulement ou chaque semaine) est dans lib/agenda-bulk.ts.
// Ici : une seule écriture pour toute la sélection, toujours limitée aux blocs
// de la personne connectée. Une étape ratée retire les copies déjà posées.
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:00)?$|^24:00(:00)?$/;
const MAX_OPS = 200;

export async function applyAgendaOps(ops: AgendaOps): Promise<{ error?: string; blocks?: ScheduleBlock[]; at?: number }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const { times, skip, add, remove, edit, hide } = ops;
  if (![times, skip, add, remove, edit, hide].every((x) => Array.isArray(x) && x.length <= MAX_OPS)) return { error: "Trop de blocs d'un coup." };
  const goodSpan = (x: { day_of_week: number; start_time: string; end_time: string }) =>
    x.day_of_week >= 1 && x.day_of_week <= 7 && TIME_RE.test(x.start_time) && TIME_RE.test(x.end_time) && !x.start_time.startsWith("24") && x.end_time.slice(0, 5) > x.start_time.slice(0, 5);
  if (![...times, ...add, ...edit.map((x) => x.data)].every(goodSpan) || !skip.every((x) => DATE_RE.test(x.date))) return { error: "Heure invalide." };

  const supabase = createAdminClient();
  const row = (d: BlockData) => ({
    day_of_week: d.day_of_week,
    start_time: `${d.start_time.slice(0, 5)}:00`,
    end_time: `${d.end_time.slice(0, 5)}:00`,
    label: String(d.label ?? "").trim().slice(0, 80) || "Bloc",
    color: String(d.color ?? "").slice(0, 60),
    icon: d.icon ?? null,
    notes: d.notes ? String(d.notes).slice(0, 4000) : null,
    tasks: (Array.isArray(d.tasks) ? d.tasks : []).map((x) => String(x).trim().slice(0, 300)).filter(Boolean).slice(0, 30),
    notify: !!d.notify,
    link_ref: cleanLinkRef(d.link_ref),
    specific_date: cleanDate(d.specific_date),
    last_notified_at: initialLastNotifiedAt(d.day_of_week, d.start_time),
  });
  const { data: created, error: insErr } = await insertRows(supabase, add.map((d) => ({ ...row(d), owner_id: guard.userId })));
  if (insErr || !created) return { error: insErr ?? "Erreur." };

  const skipIds = [...new Set(skip.map((x) => x.id))];
  const { data: rows, error: readErr } = skipIds.length
    ? await supabase.from("schedule_blocks").select("id, skipped_dates").in("id", skipIds).eq("owner_id", guard.userId)
    : { data: [], error: null };
  const current = new Map(((rows ?? []) as Pick<ScheduleBlock, "id" | "skipped_dates">[]).map((r) => [r.id, new Set(r.skipped_dates ?? [])]));
  for (const x of skip) {
    if (x.on) current.get(x.id)?.add(x.date);
    else current.get(x.id)?.delete(x.date);
  }
  const results = readErr
    ? [{ error: readErr }]
    : await Promise.all([
        ...[...current].map(([id, dates]) => supabase.from("schedule_blocks").update({ skipped_dates: [...dates] }).eq("id", id).eq("owner_id", guard.userId)),
        ...times.map((x) =>
          supabase
            .from("schedule_blocks")
            .update({ day_of_week: x.day_of_week, start_time: `${x.start_time.slice(0, 5)}:00`, end_time: `${x.end_time.slice(0, 5)}:00`, specific_date: cleanDate(x.specific_date), last_notified_at: initialLastNotifiedAt(x.day_of_week, x.start_time) })
            .eq("id", x.id)
            .eq("owner_id", guard.userId)
        ),
        ...edit.map((x) => supabase.from("schedule_blocks").update(row(x.data)).eq("id", x.id).eq("owner_id", guard.userId)),
        ...(remove.length ? [supabase.from("schedule_blocks").delete().in("id", remove).eq("owner_id", guard.userId)] : []),
        ...(hide.length ? [saveHidden(guard.userId, hide)] : []),
      ]);
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    if (created.length) await supabase.from("schedule_blocks").delete().in("id", created.map((c) => c.id)).eq("owner_id", guard.userId);
    return typeof failed.error === "string" ? { error: failed.error } : dbErrorResult(failed.error, "agenda");
  }
  revalidateAgendaPaths();
  return { blocks: created, at: Date.now() };
}

/** Repas et séances prévus que la personne a retirés d'un jour, gardés avec ses préférences d'agenda. */
async function saveHidden(userId: string, hide: AgendaOps["hide"]): Promise<{ error?: string }> {
  const { data, error } = await createAdminClient().from("user_settings").select("agenda_prefs").eq("user_id", userId).maybeSingle();
  if (error) return { error: "Enregistrement impossible, réessaie." };
  const prefs = sanitizePrefs((data as { agenda_prefs?: unknown } | null)?.agenda_prefs);
  return upsertSettings(userId, { agenda_prefs: sanitizePrefs({ ...prefs, hidden: applyHidden(prefs.hidden, { hide }, todayInParis()) }) });
}

// ── Imprévus du jour (2026-10-21) ──────────────────────────────────────────
// « Quand y a des switch, des rdv, des imprévus, que ce soit simple de
// modifier » : un bloc récurrent peut être retiré d'une date précise (« Pas
// aujourd'hui ») ou remplacé ce jour-là par un bloc ponctuel. La semaine type
// ne bouge jamais : seule la colonne skipped_dates du modèle change.

// ── Agenda productivité (2026-10-20) ────────────────────────────────────────
// Réglages (heures de la journée), journées types, « Construire ma semaine »,
// glisser/étirer un bloc, sous-tâches. Réglages et journées types vivent dans
// user_settings (migration 20261020_agenda_reglages_et_liens.sql).

const MIGRATION_MSG = "Réglages d'agenda pas encore disponibles : la mise à jour de la base (migration du 20/10) doit être passée.";

async function upsertSettings(userId: string, patch: Record<string, unknown>): Promise<{ error?: string }> {
  const { error } = await createAdminClient()
    .from("user_settings")
    .upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (isUnknownColumnError(error)) return { error: MIGRATION_MSG };
  if (error) {
    console.error("agenda settings upsert:", error);
    return { error: "Enregistrement impossible, réessaie." };
  }
  return {};
}

/** Heures de début et de fin de journée (minutes depuis minuit ; fin <= début = journée de nuit). */
export async function saveAgendaWindow(start: number, end: number): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const w = sanitizeWindow(start, end);
  const res = await upsertSettings(guard.userId, { agenda_day_start: w.start, agenda_day_end: w.end });
  if (!res.error) revalidateAgendaPaths();
  return res;
}

export async function saveAgendaPrefs(prefs: AgendaPrefs): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  // Ce qui a été retiré à la main se garde : l'écran des réglages n'y touche pas.
  const { data } = await createAdminClient().from("user_settings").select("agenda_prefs").eq("user_id", guard.userId).maybeSingle();
  const { hidden } = sanitizePrefs((data as { agenda_prefs?: unknown } | null)?.agenda_prefs);
  return upsertSettings(guard.userId, { agenda_prefs: sanitizePrefs({ ...prefs, hidden }) });
}

/** Liste complète des journées types (le client gère l'ajout/la suppression). */
export async function saveDayTemplates(templates: DayTemplate[]): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const res = await upsertSettings(guard.userId, { agenda_templates: sanitizeTemplates(templates) });
  if (!res.error) revalidateAgendaPaths();
  return res;
}

/** Sous-tâches d'un bloc (ajout / retrait depuis la fiche du bloc). */
export async function setScheduleBlockTasks(blockId: string, tasks: string[]): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const clean = (Array.isArray(tasks) ? tasks : []).map((t) => String(t).trim().slice(0, 300)).filter(Boolean).slice(0, 30);
  const { error } = await createAdminClient().from("schedule_blocks").update({ tasks: clean }).eq("id", blockId).eq("owner_id", guard.userId);
  if (error) return dbErrorResult(error, "agenda");
  revalidateAgendaPaths();
  return {};
}

const isAlarmLabel = (label: string) => /r[ée]veil/i.test(label);

/** Bloc à créer exprimé dans une colonne (journée de la personne) en minutes absolues. */
export interface ColumnBlockInput extends TemplateBlock {
  col: number;
}

/**
 * Pose une liste de blocs (journée type appliquée, semaine construite).
 *   mode "completer" : rien n'est supprimé, les blocs qui chevauchent un
 *                      bloc déjà là sont laissés de côté ;
 *   mode "remplacer" : la semaine type des colonnes concernées est d'abord
 *                      vidée (jamais les rendez-vous datés ni le réveil),
 *                      demandé uniquement après confirmation à l'écran.
 */
export async function placeColumnBlocks(
  input: ColumnBlockInput[],
  mode: "completer" | "remplacer"
): Promise<{ error?: string; blocks?: ScheduleBlock[]; removedIds?: string[]; skipped?: number }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  if (!Array.isArray(input) || input.length === 0) return { error: "Rien à ajouter." };
  if (input.length > 300) return { error: "Trop de blocs d'un coup." };

  const items = input
    .map((raw) => {
      const b = sanitizeTemplateBlock(raw);
      const col = Number((raw as { col?: unknown }).col);
      return b && col >= 1 && col <= 7 ? { ...b, col } : null;
    })
    .filter((b): b is ColumnBlockInput => !!b);
  if (items.length === 0) return { error: "Blocs invalides." };

  const supabase = createAdminClient();
  const settings = await getAgendaSettings(guard.userId);
  const w = settings.window;
  const { data: current, error: readErr } = await supabase.from("schedule_blocks").select("*").eq("owner_id", guard.userId);
  if (readErr) return { error: readErr.message };
  const recurring = ((current ?? []) as ScheduleBlock[]).filter((b) => !b.specific_date && !isAlarmLabel(b.label));
  const placed = placeAll(recurring, w);
  const cols = new Set(items.map((i) => i.col));

  let removedIds: string[] = [];
  let toPlace = items;
  let skipped = 0;
  if (mode === "remplacer") {
    removedIds = placed.filter((p) => cols.has(p.col)).map((p) => p.block.id);
    if (removedIds.length) {
      const { error } = await supabase.from("schedule_blocks").delete().eq("owner_id", guard.userId).in("id", removedIds);
      if (error) return dbErrorResult(error, "agenda");
    }
  } else {
    toPlace = items.filter((i) => isAlarmLabel(i.label) || !placed.some((p) => p.col === i.col && overlaps(p, i)));
    skipped = items.length - toPlace.length;
  }

  const rows = toPlace.flatMap((i) =>
    toCalendar(i.col, i.s, i.e).map((c) => ({
      owner_id: guard.userId,
      day_of_week: c.day_of_week,
      start_time: c.start_time,
      end_time: c.end_time,
      label: i.label,
      color: i.color,
      icon: i.icon,
      notes: i.notes,
      tasks: i.tasks,
      notify: i.notify,
      link_ref: i.link_ref,
      last_notified_at: initialLastNotifiedAt(c.day_of_week, c.start_time),
    }))
  );
  const { data, error } = await insertRows(supabase, rows);
  if (error || !data) return { error: error ?? "Erreur.", removedIds };

  revalidateAgendaPaths();
  return { blocks: data, removedIds, skipped };
}

/**
 * Heures des repas posées dans l'agenda tel jour (créneau de diète -> "HH:MM"),
 * pour que la nutrition affiche le même « quand » que l'agenda. Vide si
 * aucun bloc repas ce jour-là (la nutrition garde alors ses heures habituelles).
 */
export async function getAgendaMealTimes(date: string): Promise<Record<string, string>> {
  const guard = await requireAuth();
  if (!guard.ok || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return {};
  const w = new Date(`${date}T12:00:00Z`).getUTCDay();
  const dow = w === 0 ? 7 : w;
  try {
    const { data } = await createAdminClient().from("schedule_blocks").select("*").eq("owner_id", guard.userId).eq("day_of_week", dow);
    const out: Record<string, string> = {};
    for (const b of ((data ?? []) as ScheduleBlock[]).filter((x) => isBlockOnDate(x, date, dow)).sort((a, c) => a.start_time.localeCompare(c.start_time))) {
      if (blockKind(b) !== "repas") continue;
      const slot = mealSlotOf(b);
      if (!out[slot]) out[slot] = b.start_time.slice(0, 5);
    }
    return out;
  } catch {
    return {};
  }
}

/** Les heures choisies dans l'espace diète, posées dans l'agenda de la personne connectée. */
export async function saveMealTimes(times: MealTime[]): Promise<{ error?: string }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const wanted = cleanMealTimes(times);
  if (wanted.length === 0) return {};
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("schedule_blocks").select("*").eq("owner_id", guard.userId).is("specific_date", null);
  if (error) return dbErrorResult(error, "saveMealTimes", "Les heures n'ont pas pu être posées dans l'agenda.");
  const plan = planMealBlocks((data ?? []) as ScheduleBlock[], wanted);
  const results = await Promise.all([
    ...plan.move.map((m) =>
      supabase.from("schedule_blocks").update({ start_time: `${m.start}:00`, end_time: `${m.end}:00`, last_notified_at: initialLastNotifiedAt(m.day, m.start) }).eq("id", m.id).eq("owner_id", guard.userId).then((r) => r.error)
    ),
    insertRows(supabase, plan.add.map((a) => ({
      owner_id: guard.userId, day_of_week: a.day, start_time: `${a.start}:00`, end_time: `${a.end}:00`, label: a.label, color: a.color, icon: a.icon,
      notes: null, tasks: [], notify: a.notify, link_ref: a.link_ref, last_notified_at: initialLastNotifiedAt(a.day, a.start),
    }))).then((r) => r.error),
    plan.remove.length ? supabase.from("schedule_blocks").delete().in("id", plan.remove).eq("owner_id", guard.userId).then((r) => r.error) : null,
  ]);
  revalidateAgendaPaths();
  return results.some(Boolean) ? { error: "Les heures n'ont pas pu être posées dans l'agenda." } : {};
}
