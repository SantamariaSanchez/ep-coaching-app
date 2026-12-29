import { digitsIn } from "@/lib/digits";
import { createAdminClient } from "@/lib/supabase-admin";
import { POSTED_SHOWN } from "@/lib/script-trash";
import { WRITTEN_PLATFORMS } from "@/lib/written-content";
import { withYoutubeAppLink } from "@/lib/youtube-studio";

// Studio — deux ajouts du 2026-08-15 : prise
// de notes libre et swipe file de références externes. Tables distinctes
// de coach_notes (notes de suivi hebdo PAR CLIENT, sans rapport).

export interface IdeationNote {
  id: string;
  coach_id: string;
  title: string;
  body: string | null;
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

export const INSPIRATION_PLATFORMS = ["instagram", "youtube", "linkedin", "general"] as const;
export type InspirationPlatform = (typeof INSPIRATION_PLATFORMS)[number];

export interface Inspiration {
  id: string;
  coach_id: string;
  url: string;
  platform: InspirationPlatform;
  note: string | null;
  created_at: string;
}

export const SCRIPT_FORMATS = ["court", "long"] as const;
export type ScriptFormat = (typeof SCRIPT_FORMATS)[number];

// Cycle de vie d'un script (retour direct 2026-09-01, remplace le suivi
// manuel "mis en à tourner" qui vivait jusque-là dans Notion) : Notion reste
// le cerveau/la source de matière première, l'app est l'espace de travail
// où un script se produit puis se suit jusqu'au tournage.
export const SCRIPT_STATUSES = ["a_tourner", "tourne", "publie"] as const;
export type ScriptStatus = (typeof SCRIPT_STATUSES)[number];

export interface CoachScript {
  id: string;
  coach_id: string;
  title: string;
  format: ScriptFormat;
  content: string | null;
  created_at: string;
  updated_at: string;
  // Données enrichies (2026-09-01) : au-delà du seul texte parlé, ce qui
  // rend un script réellement utilisable pour tourner et publier.
  duration_seconds: number | null;
  hook: string | null;
  // Variantes d'accroche pour les reels d'essai : une idée, plusieurs façons
  // de l'ouvrir (playbook création de contenu). Colonne ajoutée par
  // 20261104_hook_variants.sql, absente tant qu'elle n'est pas exécutée.
  hook_variants?: string[] | null;
  // Version « Points clés » et brouillon (25/11, migration
  // 20261125_script_bullets_draft) : voir lib/script-bullets.ts.
  bullets?: import("@/lib/script-bullets").ScriptBullets | null;
  draft?: string | null;
  pillar: string | null;
  source_reference: string | null;
  // CTA PARLÉ à la caméra (distinct de instagram_caption ci-dessous), doit
  // citer le même numéro de leadmagnet que source_reference.
  cta: string | null;
  // Description à poster avec le contenu. Depuis le 2026-09-30 : plus de
  // « commente [numéro] », la dernière ligne donne le lien direct (guide
  // gratuit ou appli) à mettre en bio ou en description.
  instagram_caption: string | null;
  platform: string;
  status: ScriptStatus;
  // Tracking de performance (2026-09-10, retour direct : "quasi 0
  // tracking de data pour savoir réitérer") — loggé à la main par le
  // coach une fois le script publié, jamais rempli automatiquement (pas
  // d'accès direct aux stats Instagram/YouTube depuis l'app). `views`
  // seul suffit à calculer "au-dessus de la moyenne" ; likes/commentaires
  // restent optionnels, pour ne pas transformer un log en corvée.
  views: number | null;
  likes: number | null;
  comments_count: number | null;
  // Ajoutés le 2026-09-17 (retour direct : "like et comment et partage et
  // save") — les partages et enregistrements comptent souvent plus que les
  // likes pour l'algorithme (signal d'intérêt réel), migration
  // 20260917d_coach_scripts_shares_saves. Optionnels comme likes/comments,
  // même logique de friction minimale au logging.
  shares: number | null;
  saves: number | null;
  // Format de contenu (2026-10-21, voir lib/content-formats.ts) : face
  // caméra, B-roll + voix off, clone, tier list... Distinct de `platform`
  // et de `format` (court/long). Absent tant que la migration
  // 20261021_coach_scripts_content_format n'est pas passée : face caméra.
  content_format?: string | null;
  // Plan de la vidéo YouTube (2026-10-28, lib/youtube-studio.ts) : structure,
  // type de hook, titres candidats, miniatures A/B, checklist. Absent tant que
  // la migration 20261028_coach_scripts_video_plan n'est pas passée.
  video_plan?: unknown;
  /** Posté le (journal des publications) : updated_at bouge à chaque retouche. */
  posted_at?: string | null;
}

/** Colonne absente (migration pas encore passée) : on relit sans elle. */
export function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === "PGRST204" || error.code === "42703" || /column .* does not exist|could not find the .* column/i.test(error.message ?? "");
}

export async function getCoachScripts(coachId: string): Promise<CoachScript[]> {
  try {
    const admin = createAdminClient();
    const base = "id, coach_id, title, format, content, created_at, updated_at, duration_seconds, hook, pillar, source_reference, cta, instagram_caption, platform, status, views, likes, comments_count, shares, saves";
    // Tout ce qui est à produire, plus les derniers postés de chaque sorte
    // (lib/script-trash.ts) : 20 posts LinkedIn par jour cacheraient les vidéos.
    const written = `(${WRITTEN_PLATFORMS.map((w) => w.id).join(",")})`;
    const query = async (cols: string) => {
      const base = () => admin.from("coach_scripts").select(cols).eq("coach_id", coachId).order("updated_at", { ascending: false });
      const posted = () => base().eq("status", "publie").limit(POSTED_SHOWN);
      const [active, videos, posts] = await Promise.all([base().neq("status", "publie"), posted().not("platform", "in", written), posted().filter("platform", "in", written)]);
      return { data: [...(active.data ?? []), ...(videos.data ?? []), ...(posts.data ?? [])], error: active.error ?? videos.error ?? posts.error };
    };
    let { data, error } = await query(`${base}, content_format, video_plan, hook_variants, bullets, draft`);
    if (isMissingColumnError(error)) ({ data, error } = await query(`${base}, content_format, video_plan, hook_variants`));
    if (isMissingColumnError(error)) ({ data, error } = await query(`${base}, content_format, video_plan`));
    if (isMissingColumnError(error)) ({ data, error } = await query(`${base}, content_format`));
    if (isMissingColumnError(error)) ({ data, error } = await query(base));
    const rows = (data as unknown as CoachScript[]) ?? [];
    const { data: log } = await admin.from("content_published_log").select("title, platform, published_at").eq("coach_id", coachId).order("published_at", { ascending: false }).limit(500);
    const postedAt = new Map(((log ?? []) as { title: string; platform: string | null; published_at: string }[]).reverse().map((l) => [`${l.platform}|${l.title}`, l.published_at]));
    // Les nombres s'affichent en chiffres, même dans un script enregistré avant la règle.
    return rows.map((r) => ({ ...r, posted_at: r.status === "publie" ? postedAt.get(`${r.platform}|${r.title}`) ?? r.updated_at : null, ...digitsIn({ title: r.title, content: r.content, hook: r.hook, cta: r.cta, instagram_caption: r.platform === "youtube" ? withYoutubeAppLink(r.instagram_caption) : r.instagram_caption, hook_variants: r.hook_variants, bullets: r.bullets }) }));
  } catch {
    return [];
  }
}
