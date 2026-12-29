"use server";

import { rulesFromAnswers } from "@/lib/studio-rules";
import { sameDmHandle } from "@/lib/dm-reply";
import { sanitizeBullets, type ScriptBullets } from "@/lib/script-bullets";
import { requireCoach, requirePlatformOwner } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { enforceRateLimit, PRESETS } from "@/lib/rate-limit";
import { revalidatePath } from "next/cache";
import { deriveTitle, insertNote } from "@/lib/notes";
import { markScriptPublished, reopenPublishedScript } from "@/lib/script-publish";
import { emptyBin, moveToBin, restoreFromBin, type BinItem } from "@/lib/script-bin";
import { STUDIO_GROUPS } from "@/lib/content-themes";
import { SCRIPT_FORMATS, type ScriptFormat, SCRIPT_STATUSES, type ScriptStatus, isMissingColumnError } from "@/lib/coach-ideation";
import { isContentFormatId } from "@/lib/content-formats";
import { cleanVideoPlan, type VideoPlan } from "@/lib/youtube-studio";
import { getAllGuidesWithContent, type GuideMagnet } from "@/lib/lead-magnets";

// Axe 2 (VISION.md) : espace de création de contenu du coach.

// Question d'un membre (Communauté) gardée en note, prête à devenir un script.
export async function saveQuestionAsNote(questionContent: string): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  const limited = await enforceRateLimit(`question-note:${guard.userId}`, PRESETS.write.limit, PRESETS.write.windowSeconds);
  if (limited) return { error: "Trop de notes créées d'un coup, réessaie dans un instant." };
  const question = questionContent.trim().slice(0, 4000);
  if (!question) return { error: "La question est vide." };
  const id = await insertNote(guard.userId, { text: `Question posée par un membre :\n« ${question} »`, title: deriveTitle(question), tags: ["question"] });
  if (!id) return { error: "Note impossible à enregistrer." };
  revalidatePath("/dashboard/coach/studio");
  revalidatePath("/dashboard/coach/notes");
  return { success: true };
}

// ── Notes libres (Idéation) ─────────────────────────────────────────────

// ── Swipe file (Idéation) ────────────────────────────────────────────────

// ── Scripts (Idéation) ───────────────────────────────────────────────────

export async function createScript(input: {
  title: string;
  format: ScriptFormat;
  content?: string;
  platform?: string;
  // Retour direct 2026-09-18 : LinkedIn/Threads sont du contenu écrit,
  // jamais tourné ("pars du principe que les posts que je poste, je les
  // poste direct") — permet de créer directement en statut "publié" au
  // lieu de forcer un passage par à_tourner/tourné qui n'a pas de sens
  // pour ce format.
  status?: ScriptStatus;
  /** Format de contenu (face_cam, clone, tier_list...), lib/content-formats.ts. */
  contentFormat?: string;
}): Promise<{ error?: string; success?: boolean; id?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const limited = await enforceRateLimit(`script-create:${guard.userId}`, PRESETS.write.limit, PRESETS.write.windowSeconds);
  if (limited) return { error: "Trop de scripts créés d'un coup, réessaie dans un instant." };

  const title = input.title.trim();
  if (!title) return { error: "Titre requis." };
  if (title.length > 200) return { error: "Titre trop long (200 caractères max)." };
  if (!(SCRIPT_FORMATS as readonly string[]).includes(input.format)) return { error: "Format invalide." };
  const platform = input.platform?.trim();
  if (platform !== undefined && platform.length > 40) return { error: "Plateforme invalide." };
  if (input.status !== undefined && !(SCRIPT_STATUSES as readonly string[]).includes(input.status)) {
    return { error: "Statut invalide." };
  }
  if (input.contentFormat !== undefined && !isContentFormatId(input.contentFormat)) return { error: "Format invalide." };

  const admin = createAdminClient();
  const [{ count }, { data: setup }] = await Promise.all([
    admin.from("coach_scripts").select("id", { count: "exact", head: true }).eq("coach_id", guard.userId).neq("status", "publie"),
    admin.from("user_app_setup").select("answers").eq("user_id", guard.userId).maybeSingle(),
  ]);
  if (input.status !== "publie" && (count ?? 0) >= rulesFromAnswers(setup?.answers).max) {
    return { error: "Ton Studio est plein. Le maximum se change dans les réglages du Studio." };
  }
  const row = {
    coach_id: guard.userId,
    title,
    format: input.format,
    content: input.content?.trim() || null,
    ...(platform ? { platform } : {}),
    ...(input.status ? { status: input.status } : {}),
  };
  const insert = (r: Record<string, unknown>) => admin.from("coach_scripts").insert(r).select("id").single();
  let { data, error } = await insert(input.contentFormat ? { ...row, content_format: input.contentFormat } : row);
  // Migration 20261021 pas encore passée : le script s'enregistre quand même.
  if (input.contentFormat && isMissingColumnError(error)) ({ data, error } = await insert(row));
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true, id: data?.id };
}

export async function updateScript(
  id: string,
  updates: {
    title?: string;
    format?: ScriptFormat;
    content?: string;
    // Retour direct 2026-09-11 ("on peut copier mais je veux pouvoir
    // modifier") : la description (colonne instagram_caption, réutilisée
    // pour la description YouTube aussi) n'était modifiable pour aucune
    // plateforme, seulement copiable — même correctif que `content`.
    caption?: string;
    status?: ScriptStatus;
    // Tracking de performance (2026-09-10) — un entier positif ou null
    // pour effacer une valeur saisie par erreur.
    views?: number | null;
    likes?: number | null;
    commentsCount?: number | null;
    // Ajoutés le 2026-09-17 (retour direct : "like et comment et partage
    // et save"), même logique que les 3 champs ci-dessus.
    shares?: number | null;
    saves?: number | null;
    // Retour direct 2026-09-16 : élargi à toutes les plateformes de contenu
    // (voir PLATFORM_LABELS côté client) — texte libre, pas de liste fermée
    // ici pour rester tolérant si une nouvelle plateforme apparaît avant
    // d'y penser côté serveur (même choix que `pillar`/`source_reference`).
    platform?: string;
    /** Format de contenu (2026-10-21), voir lib/content-formats.ts. */
    contentFormat?: string;
    /** Version « Points clés » (25/11) ; null efface. */
    bullets?: unknown;
    /** Brouillon libre (25/11). */
    draft?: string;
    /** Format du compte ou thème (lib/content-themes.ts), choisi dans « Ranger dans ». */
    group?: string;
  }
): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const patch: Record<string, string | number | null | ScriptBullets> = { updated_at: new Date().toISOString() };
  if (updates.title !== undefined) {
    const title = updates.title.trim();
    if (!title) return { error: "Titre requis." };
    if (title.length > 200) return { error: "Titre trop long (200 caractères max)." };
    patch.title = title;
  }
  if (updates.bullets !== undefined) patch.bullets = updates.bullets === null ? null : sanitizeBullets(updates.bullets);
  if (updates.draft !== undefined) {
    if (updates.draft.length > 20_000) return { error: "Brouillon trop long (20 000 caractères max)." };
    patch.draft = updates.draft.trim() || null;
  }
  if (updates.group !== undefined) {
    const group = STUDIO_GROUPS.find((g) => g.id === updates.group);
    if (!group) return { error: "Format invalide." };
    patch.pillar = group.label;
  }
  if (updates.format !== undefined) {
    if (!(SCRIPT_FORMATS as readonly string[]).includes(updates.format)) return { error: "Format invalide." };
    patch.format = updates.format;
  }
  if (updates.content !== undefined) patch.content = updates.content.trim() || null;
  if (updates.caption !== undefined) patch.instagram_caption = updates.caption.trim() || null;
  if (updates.platform !== undefined) {
    const platform = updates.platform.trim();
    if (!platform) return { error: "Plateforme requise." };
    if (platform.length > 40) return { error: "Plateforme invalide." };
    patch.platform = platform;
  }
  if (updates.status !== undefined) {
    if (!(SCRIPT_STATUSES as readonly string[]).includes(updates.status)) return { error: "Statut invalide." };
    patch.status = updates.status;
  }
  if (updates.contentFormat !== undefined) {
    if (!isContentFormatId(updates.contentFormat)) return { error: "Format invalide." };
    patch.content_format = updates.contentFormat;
  }
  for (const [key, col] of [["views", "views"], ["likes", "likes"], ["commentsCount", "comments_count"], ["shares", "shares"], ["saves", "saves"]] as const) {
    const val = updates[key];
    if (val === undefined) continue;
    if (val !== null && (!Number.isFinite(val) || val < 0)) return { error: "Chiffre invalide." };
    patch[col] = val;
  }

  const admin = createAdminClient();
  const { error } = await admin.from("coach_scripts").update(patch).eq("id", id).eq("coach_id", guard.userId);
  if (error && ("bullets" in patch || "draft" in patch) && isMissingColumnError(error)) {
    return { error: "La version Points clés arrive bientôt : la mise à jour de la base n'est pas encore faite." };
  }
  if (error && "content_format" in patch && isMissingColumnError(error)) {
    return { error: "Les formats de contenu arrivent bientôt : la mise à jour de la base n'est pas encore faite." };
  }
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

/** Enregistre le plan de la vidéo YouTube (structure, hook, titres, miniatures, checklist). */
export async function saveVideoPlan(id: string, plan: unknown): Promise<{ error?: string; success?: boolean; plan?: VideoPlan }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  const clean = cleanVideoPlan(plan);
  const admin = createAdminClient();
  const { error } = await admin
    .from("coach_scripts")
    .update({ video_plan: clean, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("coach_id", guard.userId);
  if (error && isMissingColumnError(error)) {
    return { error: "Le plan de vidéo arrive bientôt : la mise à jour de la base n'est pas encore faite." };
  }
  if (error) return { error: error.message };
  revalidatePath("/dashboard/coach/studio");
  return { success: true, plan: clean };
}

const SCRIPT_DELETION_REASONS = ["info_fausse", "sujet_nul", "autre"] as const;
export type ScriptDeletionReason = (typeof SCRIPT_DELETION_REASONS)[number];

const cleanIds = (ids: unknown): string[] => (Array.isArray(ids) ? ids : []).filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)).slice(0, 300);

// À la corbeille, avec la raison gardée au journal (lib/script-bin.ts) : elle
// dit quels sujets finissent le plus souvent refusés.
export async function deleteScripts(ids: string[], reason: ScriptDeletionReason): Promise<{ error?: string; bin?: BinItem[] }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  if (!SCRIPT_DELETION_REASONS.includes(reason)) return { error: "Raison invalide." };
  return moveToBin(createAdminClient(), guard.userId, cleanIds(ids), reason);
}

export async function restoreScripts(binIds: string[]): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  const res = await restoreFromBin(createAdminClient(), guard.userId, cleanIds(binIds));
  revalidatePath("/dashboard/coach/studio");
  return res;
}

/** Pour de bon. Sans liste : toute la corbeille. */
export async function emptyScriptBin(binIds?: string[]): Promise<{ error?: string }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  return emptyBin(createAdminClient(), guard.userId, binIds ? cleanIds(binIds) : undefined);
}

// Perf (retour direct 2026-09-18 : "j'ai mis 30s pour aller sur le
// prompteur") : app/dashboard/coach/studio/page.tsx chargeait le texte
// intégral des 482 guides publiés (≈1,6 Mo de JSON, vérifié en base) à
// CHAQUE visite de la page, alors que ce texte ne sert qu'au Générateur
// (SocialGenerator), un seul onglet parmi cinq et pas forcément ouvert.
// Déplacé ici : appelé par SocialGenerator.tsx à la demande, uniquement
// la première fois que son onglet est ouvert, au lieu de faire transiter
// ce poids sur TOUTE visite de Studio (scripts, notes...).
export async function fetchGuidesForGenerator(): Promise<GuideMagnet[]> {
  const guard = await requireCoach();
  if (!guard.ok) return [];
  return getAllGuidesWithContent();
}

// Posté : le script sort de la liste et part à la corbeille, d'où il se remet
// (lib/script-publish.ts, lib/script-bin.ts).
export async function publishScript(id: string): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  const res = await markScriptPublished(createAdminClient(), guard.userId, id);
  if (res.error) return { error: res.error };
  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

/** Revient en arrière : pas encore posté, ou à retourner ; `to` = le statut d'avant quand on le connaît. */
export async function reopenScript(id: string, to?: "a_tourner" | "tourne"): Promise<{ error?: string; status?: "a_tourner" | "tourne" }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  const res = await reopenPublishedScript(createAdminClient(), guard.userId, id, to === "a_tourner" || to === "tourne" ? to : undefined);
  if (!res.error) revalidatePath("/dashboard/coach/studio");
  return res;
}

// ── Brouillon d'un script (25/11) : dernières notes à côté ─────

export interface WritingInspiration {
  notes: { id: string; title: string; body: string | null; pinned: boolean }[];
}

/** Les notes les plus récentes (épinglées d'abord), pour écrire sans changer d'onglet. */
export async function fetchWritingInspiration(): Promise<WritingInspiration> {
  const guard = await requireCoach();
  if (!guard.ok) return { notes: [] };
  const { data } = await createAdminClient()
    .from("notes")
    .select("id, title, body, pinned")
    .eq("owner_id", guard.userId)
    .neq("body", "")
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(20);
  return { notes: ((data ?? []) as { id: string; title: string; body: string | null; pinned: boolean | null }[]).map((n) => ({ ...n, pinned: !!n.pinned })) };
}

// Prospect venu d'un commentaire « NNN » puis d'un DM (26/11, process de
// suivi des prospects des pages Notion d'acquisition) : pseudo, objectif et
// difficulté, rangés dans la page Leads avec le guide et le script d'origine.
// Aucune relance automatique : le suivi se fait à la main, par statut.
export async function addDmProspect(input: {
  scriptId: string;
  guideSlug: string;
  handle: string;
  objective?: string;
  difficulty?: string;
}): Promise<{ error?: string; success?: boolean }> {
  const guard = await requirePlatformOwner();
  if (!guard.ok) return { error: guard.error };
  const handle = input.handle.trim().replace(/^@?/, "@").slice(0, 60);
  if (handle.length < 2) return { error: "Indique son pseudo Instagram." };
  const clean = (v?: string) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  const objective = clean(input.objective);
  const difficulty = clean(input.difficulty);
  const note = [handle, objective && `Objectif : ${objective}`, difficulty && `Difficulté : ${difficulty}`].filter(Boolean).join("\n");
  const admin = createAdminClient();
  // Même pseudo déjà suivi : on ne crée pas une deuxième fiche.
  const { data: known } = await admin.from("leads").select("coach_note").eq("source", "instagram_dm").limit(1000);
  if ((known ?? []).some((l) => sameDmHandle(l.coach_note as string | null, handle))) {
    return { error: "Ce pseudo est déjà dans tes leads. Complète sa note dans la page Leads." };
  }
  const { error } = await admin.from("leads").insert({
    lead_magnet_slug: input.guideSlug.slice(0, 100),
    email: null,
    phone: null,
    source: "instagram_dm",
    status: "contacte",
    coach_note: note,
    status_updated_at: new Date().toISOString(),
    origin_platform: "instagram",
    origin_script_id: /^[0-9a-f-]{36}$/i.test(input.scriptId) ? input.scriptId : null,
  });
  if (error) {
    console.error("addDmProspect:", error.message);
    // 23514 : la base refuse encore un lead sans email ni téléphone.
    if (error.code === "23514") return { error: "La base refuse encore les prospects sans email : lance la migration 20261222_leads_dm_et_etapes.sql dans Supabase." };
    return { error: "Enregistrement impossible, réessaie." };
  }
  revalidatePath("/dashboard/coach/admin/leads");
  return { success: true };
}
