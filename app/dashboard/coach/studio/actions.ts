"use server";

import { sameDmHandle } from "@/lib/dm-reply";
import { sanitizeBullets, type ScriptBullets } from "@/lib/script-bullets";
import { requireCoach, requirePlatformOwner } from "@/lib/auth-guards";
import { createAdminClient } from "@/lib/supabase-admin";
import { enforceRateLimit, PRESETS } from "@/lib/rate-limit";
import { revalidatePath } from "next/cache";
import { CONTENT_PLATFORMS, CONTENT_STATUSES, type ContentPlatform, type ContentStatus } from "@/lib/content-ideas";
import { INSPIRATION_PLATFORMS, type InspirationPlatform, SCRIPT_FORMATS, type ScriptFormat, SCRIPT_STATUSES, type ScriptStatus, isMissingColumnError } from "@/lib/coach-ideation";
import { isContentFormatId } from "@/lib/content-formats";
import { cleanVideoPlan, type VideoPlan } from "@/lib/youtube-studio";
import { safeExternalUrl } from "@/lib/sanitize";
import { getAllGuidesWithContent, type GuideMagnet } from "@/lib/lead-magnets";

// Axe 2 (VISION.md) : espace de création de contenu du coach.

export async function createContentIdea(input: {
  title: string;
  platform: ContentPlatform;
  notes?: string;
  sourceQuestionId?: string;
  /** Format de contenu suggéré (lib/content-formats.ts), optionnel. */
  contentFormat?: string | null;
}): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const title = input.title.trim();
  if (!title) return { error: "Titre requis." };
  if (title.length > 200) return { error: "Titre trop long (200 caractères max)." };
  if (!(CONTENT_PLATFORMS as readonly string[]).includes(input.platform)) {
    return { error: "Plateforme invalide." };
  }

  if (input.contentFormat && !isContentFormatId(input.contentFormat)) return { error: "Format invalide." };

  const admin = createAdminClient();
  const row: Record<string, unknown> = {
    coach_id: guard.userId,
    title,
    platform: input.platform,
    notes: input.notes?.trim() || null,
    source: input.sourceQuestionId ? "question" : "manuel",
    source_question_id: input.sourceQuestionId ?? null,
  };
  let { error } = await admin.from("content_ideas").insert(input.contentFormat ? { ...row, content_format: input.contentFormat } : row);
  // Migration 20261021 pas encore passée : l'idée s'enregistre sans son format.
  if (input.contentFormat && isMissingColumnError(error)) ({ error } = await admin.from("content_ideas").insert(row));
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

export async function updateContentIdea(
  id: string,
  updates: { title?: string; notes?: string; platform?: ContentPlatform; status?: ContentStatus; contentFormat?: string | null }
): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const patch: Record<string, string | null> = { updated_at: new Date().toISOString() };
  if (updates.title !== undefined) {
    const title = updates.title.trim();
    if (!title) return { error: "Titre requis." };
    if (title.length > 200) return { error: "Titre trop long (200 caractères max)." };
    patch.title = title;
  }
  if (updates.notes !== undefined) patch.notes = updates.notes.trim() || null;
  if (updates.platform !== undefined) {
    if (!(CONTENT_PLATFORMS as readonly string[]).includes(updates.platform)) return { error: "Plateforme invalide." };
    patch.platform = updates.platform;
  }
  if (updates.status !== undefined) {
    if (!(CONTENT_STATUSES as readonly string[]).includes(updates.status)) return { error: "Statut invalide." };
    patch.status = updates.status;
  }
  if (updates.contentFormat !== undefined) {
    if (updates.contentFormat !== null && !isContentFormatId(updates.contentFormat)) return { error: "Format invalide." };
    patch.content_format = updates.contentFormat;
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("content_ideas")
    .update(patch)
    .eq("id", id)
    .eq("coach_id", guard.userId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

export async function deleteContentIdea(id: string): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();
  const { error } = await admin
    .from("content_ideas")
    .delete()
    .eq("id", id)
    .eq("coach_id", guard.userId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

// Point d'entrée depuis l'onglet Questions (CommunityFeed) : transforme une
// question de client en idée de contenu prête à travailler, sans ressaisie.
export async function createIdeaFromQuestion(questionId: string, questionContent: string): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const title = questionContent.trim().slice(0, 200) || "Question d'un membre";

  const admin = createAdminClient();
  const { error } = await admin.from("content_ideas").insert({
    coach_id: guard.userId,
    title,
    platform: "general",
    notes: `Question posée par un membre :\n« ${questionContent.trim()} »`,
    source: "question",
    source_question_id: questionId,
  });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

// Point d'entrée depuis la page "Développer mon business" (funnel
// TOF/MOF/BOF, voir lib/coach-business.ts) : jusqu'ici le funnel n'était que
// des idées à lire, il fallait les recopier à la main dans le Studio pour
// les travailler réellement. platformLabel arrive tel qu'affiché ("Instagram",
// "YouTube"...), traduit ici vers la valeur attendue par content_ideas.
export async function createContentIdeaFromFunnel(input: {
  stage: "TOF" | "MOF" | "BOF";
  platformLabel: string;
  format: string;
  idea: string;
}): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const platformMap: Record<string, ContentPlatform> = {
    Instagram: "instagram",
    YouTube: "youtube",
    LinkedIn: "linkedin",
  };
  const platform = platformMap[input.platformLabel] ?? "general";

  const admin = createAdminClient();
  const { error } = await admin.from("content_ideas").insert({
    coach_id: guard.userId,
    title: `${input.stage} · ${input.format} · ${input.idea.slice(0, 140)}`,
    platform,
    notes: input.idea,
    source: "funnel",
  });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

// ── Notes libres (Idéation) ─────────────────────────────────────────────

export async function createIdeationNote(input: {
  title: string;
  body?: string;
}): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const limited = await enforceRateLimit(`ideation-note-create:${guard.userId}`, PRESETS.write.limit, PRESETS.write.windowSeconds);
  if (limited) return { error: "Trop de notes créées d'un coup, réessaie dans un instant." };

  const title = input.title.trim();
  if (!title) return { error: "Titre requis." };
  if (title.length > 200) return { error: "Titre trop long (200 caractères max)." };

  const admin = createAdminClient();
  const { error } = await admin.from("coach_ideation_notes").insert({
    coach_id: guard.userId,
    title,
    body: input.body?.trim() || null,
  });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

export async function updateIdeationNote(
  id: string,
  updates: { title?: string; body?: string; pinned?: boolean }
): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const patch: Record<string, string | boolean | null> = { updated_at: new Date().toISOString() };
  if (updates.title !== undefined) {
    const title = updates.title.trim();
    if (!title) return { error: "Titre requis." };
    if (title.length > 200) return { error: "Titre trop long (200 caractères max)." };
    patch.title = title;
  }
  if (updates.body !== undefined) patch.body = updates.body.trim() || null;
  if (updates.pinned !== undefined) patch.pinned = updates.pinned;

  const admin = createAdminClient();
  const { error } = await admin
    .from("coach_ideation_notes")
    .update(patch)
    .eq("id", id)
    .eq("coach_id", guard.userId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

export async function deleteIdeationNote(id: string): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();
  const { error } = await admin.from("coach_ideation_notes").delete().eq("id", id).eq("coach_id", guard.userId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

// ── Swipe file (Idéation) ────────────────────────────────────────────────

export async function createInspiration(input: {
  url: string;
  platform: InspirationPlatform;
  note?: string;
}): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const limited = await enforceRateLimit(`inspiration-create:${guard.userId}`, PRESETS.write.limit, PRESETS.write.windowSeconds);
  if (limited) return { error: "Trop de liens ajoutés d'un coup, réessaie dans un instant." };

  const safeUrl = safeExternalUrl(input.url);
  if (!safeUrl) return { error: "Lien invalide." };
  if (!(INSPIRATION_PLATFORMS as readonly string[]).includes(input.platform)) return { error: "Plateforme invalide." };

  const admin = createAdminClient();
  const { error } = await admin.from("coach_inspirations").insert({
    coach_id: guard.userId,
    url: safeUrl,
    platform: input.platform,
    note: input.note?.trim() || null,
  });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

export async function deleteInspiration(id: string): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };

  const admin = createAdminClient();
  const { error } = await admin.from("coach_inspirations").delete().eq("id", id).eq("coach_id", guard.userId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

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

// Retour direct 2026-09-16 : demander pourquoi avant de supprimer, plutôt
// que de laisser la poubelle agir en un clic. La raison est journalisée
// (best effort, ne bloque jamais la suppression si l'écriture échoue) pour
// repérer plus tard quels piliers/angles finissent le plus souvent rejetés.
export async function deleteScript(
  id: string,
  reason: ScriptDeletionReason,
  detail?: string
): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  if (!SCRIPT_DELETION_REASONS.includes(reason)) return { error: "Raison invalide." };

  const admin = createAdminClient();

  const { data: script } = await admin
    .from("coach_scripts")
    .select("title, pillar, platform, format")
    .eq("id", id)
    .eq("coach_id", guard.userId)
    .maybeSingle();

  const { error } = await admin.from("coach_scripts").delete().eq("id", id).eq("coach_id", guard.userId);
  if (error) return { error: error.message };

  if (script) {
    await admin.from("coach_script_deletion_reasons").insert({
      coach_id: guard.userId,
      script_title: script.title,
      pillar: script.pillar,
      platform: script.platform,
      format: script.format,
      reason,
      detail: detail?.trim() || null,
    });
    // Best effort : une erreur d'écriture ici n'annule jamais la
    // suppression déjà effectuée, ce journal n'est qu'un signal secondaire.
  }

  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

// Perf (retour direct 2026-09-18 : "j'ai mis 30s pour aller sur le
// prompteur") : app/dashboard/coach/studio/page.tsx chargeait le texte
// intégral des 482 guides publiés (≈1,6 Mo de JSON, vérifié en base) à
// CHAQUE visite de la page, alors que ce texte ne sert qu'au Générateur
// (SocialGenerator), un seul onglet parmi cinq et pas forcément ouvert.
// Déplacé ici : appelé par SocialGenerator.tsx à la demande, uniquement
// la première fois que son onglet est ouvert, au lieu de faire transiter
// ce poids sur TOUTE visite de Studio créatif (idées, scripts, notes...).
export async function fetchGuidesForGenerator(): Promise<GuideMagnet[]> {
  const guard = await requireCoach();
  if (!guard.ok) return [];
  return getAllGuidesWithContent();
}

// Publié = retiré du Studio (2026-10-08, retour direct : « quand c'est
// posté, enlève le script, sinon on en aura à l'infini »). On garde juste
// l'essentiel dans content_published_log (pour ne jamais répéter un sujet)
// et sur les publications déjà reliées dans les stats réseaux.
export async function publishScript(id: string): Promise<{ error?: string; success?: boolean }> {
  const guard = await requireCoach();
  if (!guard.ok) return { error: guard.error };
  const admin = createAdminClient();
  const { data: script } = await admin
    .from("coach_scripts")
    .select("id, title, hook, pillar, platform, source_reference")
    .eq("id", id)
    .eq("coach_id", guard.userId)
    .maybeSingle();
  if (!script) return { error: "Script introuvable." };

  const { data: linked } = await admin.from("social_posts").select("id, extra").eq("script_id", id);
  for (const p of (linked ?? []) as { id: string; extra: Record<string, unknown> | null }[]) {
    await admin.from("social_posts").update({ extra: { ...(p.extra ?? {}), script: { title: script.title, hook: script.hook, pillar: script.pillar } } }).eq("id", p.id);
  }
  await admin.from("content_published_log").insert({
    coach_id: guard.userId,
    title: script.title,
    hook: script.hook,
    pillar: script.pillar,
    platform: script.platform,
    source_reference: script.source_reference,
  });
  const { error } = await admin.from("coach_scripts").delete().eq("id", id).eq("coach_id", guard.userId);
  if (error) return { error: "Publication impossible, réessaie." };
  revalidatePath("/dashboard/coach/studio");
  return { success: true };
}

// ── Brouillon d'un script (25/11) : dernières idées et notes à côté ─────

export interface WritingInspiration {
  ideas: { id: string; title: string; notes: string | null }[];
  notes: { id: string; title: string; body: string | null; pinned: boolean }[];
}

/** Les idées de contenu et notes d'idéation les plus récentes, pour écrire sans changer d'onglet. */
export async function fetchWritingInspiration(): Promise<WritingInspiration> {
  const guard = await requireCoach();
  if (!guard.ok) return { ideas: [], notes: [] };
  const admin = createAdminClient();
  const [ideas, notes] = await Promise.all([
    admin.from("content_ideas").select("id, title, notes, status").eq("coach_id", guard.userId).order("created_at", { ascending: false }).limit(15),
    // Les notes unifiées (onglet Notes), épinglées d'abord.
    admin.from("notes").select("id, title, body, pinned").eq("owner_id", guard.userId).order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(10),
  ]);
  return {
    ideas: ((ideas.data ?? []) as { id: string; title: string; notes: string | null; status: string | null }[])
      .filter((i) => i.status !== "done" && i.status !== "utilisee")
      .slice(0, 10)
      .map(({ id, title, notes }) => ({ id, title, notes })),
    notes: ((notes.data ?? []) as { id: string; title: string; body: string | null; pinned: boolean | null }[]).map((n) => ({ ...n, pinned: !!n.pinned })),
  };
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
