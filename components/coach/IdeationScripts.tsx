"use client";

import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import Fab from "@/components/ui/Fab";
import Pic from "@/components/ui/Pic";
import type { PicName } from "@/lib/pics";
import { reelSeriesOf } from "@/lib/reel-series";
import { AnimatePresence, motion } from "framer-motion";
import ScriptTrash from "@/components/coach/ScriptTrash";
import { STUDIO_GROUPS, groupLabel, groupOf } from "@/lib/content-themes";
import { SCRIPT_STALE_DAYS } from "@/lib/script-staleness";
import { bulletsToText } from "@/lib/script-bullets";
import { BulletsPanel, DraftPanel, type ScriptVersionMode } from "@/components/coach/ScriptVersions";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlignLeft, Camera, Check, ChevronDown, Copy, ListChecks, StickyNote, Pencil, Plus, Search, SlidersHorizontal, Sparkles, Wand2, X } from "lucide-react";
import { createScript, updateScript, deleteScript, publishScript, reopenScript, type ScriptDeletionReason } from "@/app/dashboard/coach/studio/actions";
import { saveMontageProcessAction } from "@/app/actions/app-setup";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { CONTENT_PROMPTS, HOOK_BANK, CTA_EXAMPLES, TECHNICAL_SHEETS } from "@/lib/content-library";
import { VOCABULARY_PROMPT_BLOCK } from "@/lib/content-vocabulary";
import type { CoachScript, ScriptFormat, ScriptStatus } from "@/lib/coach-ideation";
import type { BusinessCanvas } from "@/lib/coach-business-canvas";
import type { LeadTracking, SlugLeadCounts } from "@/lib/content-leads-tracking";
import Link from "next/link";
import { safeAction } from "@/lib/safe-action";
import YoutubeStudio from "@/components/coach/YoutubeStudio";
import { CONTENT_FORMATS, DEFAULT_CONTENT_FORMAT, buildFormatScriptPrompt, getContentFormat } from "@/lib/content-formats";
import { ContentFormatPicker, FormatGuide, ScriptBody, ShootingMode } from "@/components/coach/ScriptFormatView";
import { isFilmableScript, shootingOrder } from "@/lib/shooting-session";
import { daysLeftToFilm, seasonFirst, seasonLabel } from "@/lib/reel-season";
import { defaultFormatFor, formatsForPlatform, isWrittenPlatform, writtenPromptRules } from "@/lib/written-content";

const STATUS_LABELS: Record<ScriptStatus, { label: string; color: string }> = {
  a_tourner: { label: "À tourner", color: "var(--ep-yellow)" },
  tourne: { label: "Tourné", color: "var(--ep-info)" },
  publie: { label: "Publié", color: "var(--ep-ok)" },
};
// Cycle : à tourner, tourné, posté. Posté, le script part à la corbeille.
const STATUS_CYCLE: Record<ScriptStatus, ScriptStatus> = { a_tourner: "tourne", tourne: "publie", publie: "tourne" };
const STATUS_ACTIONS: Record<ScriptStatus, string> = { a_tourner: "J'ai tourné", tourne: "J'ai posté", publie: "Récupérer" };

function formatDuration(seconds: number | null): string | null {
  if (!seconds) return null;
  if (seconds < 60) return `${seconds}s`;
  const min = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? `${min}min${rest}` : `${min}min`;
}

// Plateformes affichables — objet plutôt qu'un simple texte brut, pour que
// "youtube" (et tout futur "linkedin"/"tiktok") ait son propre badge visible
// au lieu de se fondre dans le badge "format" (voir Axe BJ, MASTERCLASS.md :
// les scripts YouTube produits par la routine quotidienne étaient jusque-là
// visuellement identiques à des scripts Instagram dans cette liste).
// Élargi le 2026-09-16 (retour direct : "je veux être une référence pour
// tout sujet dans ma niche... met en place mon contenu pour X, Reddit,
// WhatsApp, Discord, Telegram, YouTube en format texte, les carrousels et
// stories Insta") : `platform` reste du texte libre en base (pas de CHECK
// sur coach_scripts, voir migration 20260901d), ces nouvelles valeurs sont
// juste reconnues ici pour un badge propre au lieu de retomber sur aucun
// badge (voir `platformInfo ?? null` plus bas).
// Retour direct 2026-09-18 : "enlève Telegram, Pinterest, Reddit, Twitch,
// Discord, WhatsApp, TikTok, Facebook, YouTube Communauté et X, c'est
// Reel Insta ça englobe tout" — revient sur l'élargissement du 2026-09-16.
// Carrousel/Story Insta retirés aussi, mais pour une autre raison : ce ne
// sont pas des scripts parlés (la création de carrousel vit ailleurs dans
// l'appli), les garder ici pousserait à leur écrire un "mot pour mot" qui
// n'a pas de sens pour ce format.
// Facebook réintroduit le 2026-09-22 (retour direct : "on s'est encore
// fait bannir le Insta donc on a encore Facebook, donc travaille sur ça
// les scripts") — pas un caprice de plus sur la liste, une vraie
// nécessité opérationnelle : le compte Instagram est inaccessible (jeton
// Windsor.ai invalide, confirmé côté API au moment de ce retour), Facebook
// reste la chaîne de diffusion disponible. Traité comme Instagram/YouTube
// (filmé, pas écrit) : un Reel Facebook se tourne pareil qu'un Reel Insta.
// Instagram de retour le 2026-09-29 (nouveau compte @santamariasanchezep),
// Threads aussi : toutes ces plateformes restent disponibles.
// « Reel » (2026-10-08, retour direct : « un reel ça englobe TikTok,
// Facebook, YouTube Shorts, tous les réseaux au format court, donc plus
// simple tu mets reels ») : un seul format court, tourné une fois et posté
// partout. Les anciennes plateformes restent pour l'affichage des vieux
// scripts mais ne se proposent plus à la création. Instagram et Threads de
// retour le 2026-10-13 (nouveau compte @santamariasanchezep_) : Instagram
// est couvert par « Reel », Threads redevient un format écrit à part.
export const PLATFORM_LABELS: Record<string, { label: string; color: string }> = {
  reel: { label: "Reel", color: "var(--ep-accent)" },
  instagram: { label: "Instagram Reel", color: "#E1306C" },
  facebook: { label: "Facebook Reel", color: "#1877F2" },
  threads: { label: "Threads", color: "var(--ep-ink)" },
  youtube: { label: "YouTube", color: "#FF0000" },
  tiktok: { label: "TikTok", color: "#25F4EE" },
  linkedin: { label: "LinkedIn", color: "#0A66C2" },
  post_insta: { label: "Post Insta", color: "#E1306C" },
  story_insta: { label: "Story Insta", color: "#F77737" },
};

// Retour direct 2026-09-18 : LinkedIn et Threads sont du contenu ÉCRIT
// (reçu par mail, décidé et posté direct), jamais filmé — contrairement à
// Instagram Reel/YouTube. Pas de description distincte du texte du post,
// pas de bouton Prompteur (rien à filmer), et un nouveau script sur ces
// plateformes se crée directement en statut "publié" (voir submitNew),
// jamais à_tourner/tourné qui n'a pas de sens ici.
// 2026-11-15 : posts Instagram et stories Instagram rejoignent les formats
// écrits (lib/written-content.ts, source unique). Un post écrit se crée
// « à publier » (statut a_tourner) et part dans l'onglet Posts à publier :
// le créer en « publié » faussait le compte des contenus publiés.
const WRITTEN_PLATFORMS = { has: (p: string) => isWrittenPlatform(p) };
// Ce qu'on peut créer : le reel (format court, tous réseaux, Instagram
// compris), la vidéo YouTube longue, et les posts écrits.
const CREATABLE = ["reel", "youtube", "post_insta", "story_insta", "linkedin", "threads"];
// Posts et stories Insta : proposés dès que le coach publie sur Instagram.
const PLATFORM_SETTING: Record<string, string> = { post_insta: "instagram", story_insta: "instagram" };

// Rien à filmer : post écrit (LinkedIn, Threads) ou format sans vidéo
// (carrousel, voir lib/content-formats.ts). Une seule étape, « J'ai posté ».
function isNotFilmed(script: Pick<CoachScript, "platform" | "content_format">): boolean {
  return WRITTEN_PLATFORMS.has(script.platform) || !getContentFormat(script.content_format).filmed;
}


// ── Copie presse-papier générique ──────────────────────────────────────

const TRACKED_LINK_BASE = process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app";

// L'image d'un script dit son format d'un coup d'œil.
const SERIES_PIC: Record<string, PicName> = { sous_tes_yeux: "loupe", on_te_le_vend: "portefeuille", histoire_vraie: "livre", ca_t_est_arrive: "question", on_fait_le_point: "cible" };
const scriptPic = (s: Pick<CoachScript, "pillar" | "platform">): PicName =>
  SERIES_PIC[reelSeriesOf(s.pillar)?.id ?? ""] ?? (s.platform === "youtube" ? "video" : s.platform === "reel" ? "clap" : "telephone");

/** La première phrase dite, pour reconnaître le script sans l'ouvrir. */
const firstLine = (s: CoachScript) => (s.content ?? "").trim().split(/(?<=[.!?])\s|\n/)[0] ?? "";

// Copier est le geste principal : l'icône devient une coche, le tél vibre.
function CopyButton({ text, variant = "pill", label = "Copier", onCopied }: { text: string; variant?: "pill" | "round" | "main"; label?: string; onCopied?: () => void }) {
  const tr = useT();
  const [copied, setCopied] = useState(false);
  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      data-copied={copied || undefined}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          return; // Presse-papier refusé : le texte reste sélectionnable à la main.
        }
        navigator.vibrate?.(8);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
        onCopied?.();
      }}
      aria-label={tr(label)}
      className={`ep-copy ${variant === "main" ? "ep-btn-primary" : variant === "round" ? "ep-copy-round" : "ep-pill-btn"}`}
    >
      <Icon key={copied ? "ok" : "copy"} size={variant === "pill" ? 16 : 20} strokeWidth={copied ? 2.8 : 2} aria-hidden />
      {variant !== "round" && (copied ? tr("Copié") : tr(label))}
    </button>
  );
}

// ── Mes scripts (workspace) ──────────────────────────────────────────────

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "rgba(var(--ep-shade-rgb),0.4)",
  border: "1px solid rgba(var(--ep-accent-rgb),0.2)",
  borderRadius: "var(--radius-lg)",
  color: "var(--ep-ink)",
  padding: "12px 16px",
  fontSize: 13,
  outline: "none",
};

const selectStyle: React.CSSProperties = {
  background: "rgba(var(--ep-shade-rgb),0.4)",
  border: "1px solid rgba(var(--ep-accent-rgb),0.2)",
  borderRadius: 999,
  color: "var(--ep-ink)",
  minHeight: 40,
  padding: "0 14px",
  fontSize: 13,
  fontWeight: 600,
  outline: "none",
  cursor: "pointer",
};

// Une étape à la fois (24/12/2026) : « À tourner » ou « À poster ». Une ligne
// par script, le script s'ouvre en grand dans une fiche.
export default function MyScripts({
  stage,
  onCounts,
  initialScripts,
  focusScriptId,
  realLeadsByScriptId,
  leadTracking,
  platforms,
}: {
  stage: "a_tourner" | "tourne";
  onCounts?: (n: { a_tourner: number; tourne: number }) => void;
  initialScripts: CoachScript[];
  focusScriptId?: string;
  realLeadsByScriptId: Record<string, SlugLeadCounts>;
  leadTracking?: LeadTracking;
  platforms?: string[];
}) {
  const tr = useT();
  // Seules les plateformes où le coach publie (réglage "Mon appli").
  const platformOptions = Object.entries(PLATFORM_LABELS).filter(([id]) => CREATABLE.includes(id) && (id === "reel" || !platforms?.length || platforms.includes(PLATFORM_SETTING[id] ?? id)));
  const toast = useToast();
  const [allScripts, setScripts] = useState(initialScripts);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const scripts = useMemo(() => allScripts.filter((s) => !hidden.has(s.id)), [allScripts, hidden]);
  const [seenInitial, setSeenInitial] = useState(initialScripts);
  if (initialScripts !== seenInitial) {
    setSeenInitial(initialScripts);
    setScripts(initialScripts);
  }


  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<ScriptFormat>("court");
  // Plateforme par défaut à la création. Facebook pendant le ban Instagram
  // (2026-09-22), Instagram de nouveau depuis le 2026-09-29 : nouveau compte
  // @santamariasanchezep_ (2026-10-13). Elle ne se change plus après la création.
  const [newPlatform, setNewPlatform] = useState("reel");
  // Format de contenu (2026-10-21) : face caméra, B-roll, clone, tier list...
  const [newContentFormat, setNewContentFormat] = useState(DEFAULT_CONTENT_FORMAT);
  // Mode tournage (texte en grand, plans B-roll à cocher) et prompteur lancé
  // pour un seul script, en plus du tournage automatique en file.
  const [shootingId, setShootingId] = useState<string | null>(null);
  // Session de tournage (18/11) : « Tourner » enchaîne tous les scripts prêts,
  // du plus ancien au plus récent. « Tourné » ou « Passer » ouvre le suivant.
  const [session, setSession] = useState<{ ids: string[]; index: number; shot: number } | null>(null);
  const [sessionDone, setSessionDone] = useState<{ ids: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [openId, setOpenId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(focusScriptId ?? null);
  const [showFilters, setShowFilters] = useState(false);
  const [shown, setShown] = useState(30);
  // Version affichée par script (Script ou Points clés) et brouillon ouvert.
  const [versionMode, setVersionMode] = useState<Record<string, ScriptVersionMode>>({});
  const [draftOpenId, setDraftOpenId] = useState<string | null>(null);
  function closeSheet() {
    setExpandedId(null);
    setOpenId(null);
    setCaptionOpenId(null);
    setDraftOpenId(null);
    setDeleteTarget(null);
  }
  const [draft, setDraft] = useState("");
  // Retour direct 2026-09-11 ("on peut copier mais je veux pouvoir
  // modifier") : même schéma openId/draft que pour le script, appliqué à
  // la description (instagram_caption) — jusque-là copiable seulement.
  const [captionOpenId, setCaptionOpenId] = useState<string | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");
  // Recherche multi-mots, tolérante aux accents et aux fautes de frappe.
  const [searchQuery, setSearchQuery] = useState("");
  function matchesSearch(script: CoachScript): boolean {
    return fuzzyMatchAny([script.title, script.content, script.hook, script.pillar], searchQuery);
  }

  const [platformFilter, setPlatformFilter] = useState<string | "all">("all");
  const [themeFilter, setThemeFilter] = useState<string | "all">("all");
  // Lien depuis la recherche globale (?script=) : le script visé doit être
  // visible, donc on lève recherche et filtres en cours, puis on fait
  // défiler jusqu'à lui.
  const [seenFocusId, setSeenFocusId] = useState(focusScriptId);
  if (focusScriptId !== seenFocusId) {
    setSeenFocusId(focusScriptId);
    if (focusScriptId) {
      setSearchQuery("");
      setPlatformFilter("all");
      setThemeFilter("all");
      setExpandedId(focusScriptId);
    }
  }
  const toMake = useMemo(() => scripts.filter((s) => s.status !== "publie"), [scripts]);
  const nShoot = toMake.filter((x) => x.status === "a_tourner").length;
  const nPost = toMake.length - nShoot;
  useEffect(() => { onCounts?.({ a_tourner: nShoot, tourne: nPost }); }, [nShoot, nPost, onCounts]);
  const trashed = useMemo(() => scripts.filter((s) => s.status === "publie"), [scripts]);
  const themes = useMemo(() => STUDIO_GROUPS.filter((th) => toMake.some((s) => groupOf(s.pillar) === th.id)), [toMake]);
  const usedPlatforms = useMemo(() => Object.entries(PLATFORM_LABELS).filter(([id]) => toMake.some((s) => s.platform === id)), [toMake]);
  function matchesFilters(script: CoachScript): boolean {
    if (script.status !== stage) return false;
    if (platformFilter !== "all" && script.platform !== platformFilter) return false;
    if (themeFilter !== "all" && groupOf(script.pillar) !== themeFilter) return false;
    return true;
  }

  // Retour direct 2026-09-11 ("si un script est là depuis trop longtemps
  // faut le faire remonter pour que je le tourne et post, ou si un
  // tournage est toujours pas posté") : un script qui traîne dans une
  // étape est un vrai problème de production (le pipeline s'engorge), pas
  // juste une info secondaire — donc remonté en premier dans la liste, pas
  // seulement signalé par une couleur. `updated_at` avance à chaque
  // changement de statut (cycleStatus), donc c'est bien "depuis combien de
  // temps dans CETTE étape", pas depuis la création du script.
  // À tourner : règle d'Emmanuel (15/12/2026), pas tourné en 4 jours = à corriger.
  const STALE_DAYS: Record<ScriptStatus, number> = { a_tourner: SCRIPT_STALE_DAYS, tourne: 2, publie: Infinity };
  // Initialiseur paresseux (calculé une seule fois, au montage) plutôt que
  // Date.now() directement pendant le rendu : appel impur, fait échouer
  // react-hooks/purity (même correctif déjà utilisé ailleurs dans ce
  // projet, voir CoachMailingComposer.tsx) — une photo figée au chargement
  // suffit très largement ici, une dérive de quelques minutes sur un
  // décompte en jours ne change rien.
  const [now] = useState(() => Date.now());
  function daysInStage(script: CoachScript): number {
    return (now - new Date(script.updated_at).getTime()) / 86400000;
  }
  const filtered = toMake.filter(matchesSearch).filter(matchesFilters);
  // Les reels liés à une date passent devant tant qu'il est temps (lib/reel-season.ts).
  const activeScripts = seasonFirst(filtered.slice().sort((a, b) => daysInStage(b) - daysInStage(a)), new Date(now));

  // File du tournage automatique : uniquement du contenu filmé (jamais
  // LinkedIn/Threads, voir WRITTEN_PLATFORMS), pas encore tourné, avec un
  // vrai script à lire — du plus ancien au plus récent (l'inverse du tri
  // "le plus en retard d'abord" utilisé pour activeScripts, ici on veut
  // vraiment vider le plus vieux stock en premier).
  const filmableScripts = useMemo(
    () =>
      scripts
        .filter((s) => isFilmableScript(s))
        .slice()
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [scripts]
  );

  // Prompteur caméra supprimé (audit 2026-11-13) : « Tourner » ouvre le mode
  // tournage (texte en grand) sur le plus ancien script prêt.
  function startFilmingQueue() {
    if (filmableScripts.length === 0) return;
    setSessionDone(null);
    const ordered = shootingOrder(filmableScripts);
    setSession({ ids: ordered.map((s) => s.id), index: 0, shot: 0 });
    setShootingId(ordered[0].id);
  }

  function nextInSession(markedShot: boolean) {
    if (!session) {
      setShootingId(null);
      return;
    }
    const shot = session.shot + (markedShot ? 1 : 0);
    const index = session.index + 1;
    if (index >= session.ids.length) {
      setSession(null);
      setShootingId(null);
      setSessionDone({ ids: session.ids });
      return;
    }
    setSession({ ...session, index, shot });
    setShootingId(session.ids[index]);
  }

  function closeShooting() {
    if (session && session.shot > 0) setSessionDone({ ids: session.ids });
    setSession(null);
    setShootingId(null);
  }

  function submitNew() {
    setError(null);
    const t = title.trim();
    if (!t) {
      setError("Titre requis.");
      return;
    }
    startTransition(async () => {
      // Écrit ou filmé : « à tourner » (pour un post écrit, « à publier »).
      const initialStatus: ScriptStatus = "a_tourner";
      const result = await safeAction(() => createScript({ title: t, format, platform: newPlatform, status: initialStatus, contentFormat: newContentFormat }));
      if (result.error) {
        setError(result.error);
        return;
      }
      const newScript: CoachScript = {
        id: result.id ?? `tmp-${Date.now()}`,
        coach_id: "",
        title: t,
        format,
        platform: newPlatform,
        content: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        duration_seconds: null,
        hook: null,
        pillar: null,
        source_reference: null,
        cta: null,
        instagram_caption: null,
        status: initialStatus,
        views: null,
        likes: null,
        comments_count: null,
        shares: null,
        saves: null,
        content_format: newContentFormat,
      };
      setScripts((prev) => [newScript, ...prev]);
      setTitle("");
      setShowForm(false);
      setExpandedId(newScript.id);
      setOpenId(newScript.id);
      // Le modèle du format est déjà posé dans l'éditeur : la bonne forme
      // (répliques A/B, plans B-roll, tiers S/A/B/C...) sans la deviner.
      setDraft(getContentFormat(newContentFormat).template);
    });
  }

  // MASTERCLASS.md Axe B (rattrapé le 2026-08-19) : résultat jamais
  // vérifié — un échec serveur laissait l'écran afficher un état faux
  // sans retour en arrière, jusqu'au prochain rechargement complet.
  function saveContent(id: string) {
    const backup = allScripts;
    setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, content: draft || null } : s)));
    setOpenId(null);
    startTransition(async () => {
      const result = await safeAction(() => updateScript(id, { content: draft }));
      if (result.error) {
        setScripts(backup);
        setError(result.error);
      }
    });
  }

  function saveCaption(id: string) {
    const backup = allScripts;
    setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, instagram_caption: captionDraft || null } : s)));
    setCaptionOpenId(null);
    startTransition(async () => {
      const result = await safeAction(() => updateScript(id, { caption: captionDraft }));
      if (result.error) {
        setScripts(backup);
        setError(result.error);
      }
    });
  }

  function changeContentFormat(id: string, contentFormat: string) {
    const backup = allScripts;
    setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, content_format: contentFormat } : s)));
    startTransition(async () => {
      const result = await safeAction(() => updateScript(id, { contentFormat }));
      if (result.error) {
        setScripts(backup);
        setError(result.error);
      }
    });
  }

  function reopen(id: string, to?: "a_tourner" | "tourne") {
    startTransition(async () => {
      const result = await safeAction(() => reopenScript(id, to));
      if (result.error || !result.status) {
        toast(tr(result.error ?? "Impossible de le rouvrir, réessaie."), { error: true });
        return;
      }
      const back = result.status;
      setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, status: back, updated_at: new Date().toISOString() } : s)));
      toast(back === "tourne" ? tr("De retour dans « Tourné ».") : tr("De retour dans ta liste."));
    });
  }

  function cycleStatus(id: string, current: ScriptStatus) {
    if (expandedId === id) closeSheet();
    const next = STATUS_CYCLE[current];
    const backup = allScripts;
    // Posté : le script quitte la liste et part à la corbeille, d'où il se
    // récupère cinq jours (lib/script-trash.ts). Le message permet d'annuler.
    if (next === "publie") {
      const before = backup.find((s) => s.id === id)?.status === "a_tourner" ? "a_tourner" : "tourne";
      setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, status: "publie", updated_at: new Date().toISOString() } : s)));
      startTransition(async () => {
        const result = await safeAction(() => publishScript(id));
        if (result.error) {
          setScripts(backup);
          toast(tr(result.error), { error: true });
          return;
        }
        toast(tr("Publié. Récupérable 5 jours dans la corbeille."), { onAction: () => reopen(id, before) });
      });
      return;
    }
    setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, status: next } : s)));
    startTransition(async () => {
      const result = await safeAction(() => updateScript(id, { status: next }));
      if (result.error) {
        setScripts(backup);
        setError(result.error);
      }
    });
  }

  // Ce qu'on copie dépend de l'étape : le script pour filmer, la description
  // pour poster (un post écrit se poste avec son texte).
  function copyText(script: CoachScript): string {
    return (script.status === "tourne" && !isNotFilmed(script) ? script.instagram_caption : script.content) ?? "";
  }
  /** Copié : l'étape d'après est à un toucher, sans jamais l'imposer. */
  function offerDone(script: CoachScript) {
    const written = isNotFilmed(script) && script.status === "a_tourner";
    toast(tr("Copié"), { actionLabel: tr(written ? STATUS_ACTIONS.tourne : STATUS_ACTIONS[script.status]), onAction: () => cycleStatus(script.id, written ? "tourne" : script.status) });
  }

  // Supprimé à l'écran tout de suite, en base quand « Annuler » a disparu.
  const pendingDeletes = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => void }>());
  useEffect(() => {
    const waiting = pendingDeletes.current;
    return () => {
      for (const { timer, run } of waiting.values()) {
        clearTimeout(timer);
        run();
      }
      waiting.clear();
    };
  }, []);

  function remove(id: string, reason: ScriptDeletionReason, detail?: string) {
    setHidden((h) => new Set(h).add(id));
    const show = () => setHidden((h) => new Set([...h].filter((x) => x !== id)));
    closeSheet();
    const run = () => {
      pendingDeletes.current.delete(id);
      void safeAction(() => deleteScript(id, reason, detail)).then((result) => {
        if (!result.error) return;
        show();
        toast(tr(result.error), { error: true });
      });
    };
    pendingDeletes.current.set(id, { timer: setTimeout(run, 8000), run });
    toast(tr("Script supprimé."), {
      onAction: () => {
        clearTimeout(pendingDeletes.current.get(id)?.timer);
        pendingDeletes.current.delete(id);
        show();
      },
    });
  }

  // Retour direct 2026-09-16 : "demande avant de juste cliquer sur la
  // poubelle, pourquoi supprimer, car faux ou car sujet nul etc" — un clic
  // sur la corbeille n'efface plus rien directement, il ouvre ce petit choix
  // de raison. La raison choisie est journalisée côté serveur (voir
  // deleteScript) pour repérer plus tard les piliers/angles les plus
  // souvent rejetés, un vrai signal pour la stratégie de contenu.
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const activeFilters = (platformFilter !== "all" ? 1 : 0) + (themeFilter !== "all" ? 1 : 0);
  const openScript = expandedId ? scripts.find((s) => s.id === expandedId) ?? null : null;

  return (
    <div>
      <div className="ep-search-line">
        <label className="ep-searchbar">
          <Search size={20} aria-hidden />
          <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={tr("Rechercher")} aria-label={tr("Rechercher un script")} enterKeyHint="search" />
        </label>
        {(usedPlatforms.length > 1 || themes.length > 1) && (
          <button type="button" className="ep-round-btn" data-on={activeFilters > 0 || undefined} onClick={() => setShowFilters(true)} aria-label={tr("Filtres")}><SlidersHorizontal size={20} aria-hidden /></button>
        )}
        <button type="button" className="ep-round-btn" onClick={() => setShowForm(true)} aria-label={tr("Nouveau script")}><Plus size={22} aria-hidden /></button>
      </div>

      {sessionDone && (() => {
        // Compté sur l'état réel des scripts : un enregistrement qui échoue
        // remet le script « à tourner », le récap ne doit pas le compter.
        const shot = scripts.filter((x) => sessionDone.ids.includes(x.id) && x.status === "tourne").length;
        return (
          <div role="status" className="ep-group" style={{ marginTop: 16 }}>
            <div className="ep-group-row">
              <Pic name="clap" size={52} />
              <span className="ep-group-text"><strong>{shot} {shot > 1 ? tr("tournés") : tr("tourné")}</strong><small>{tr("Ils sont dans « À poster »")}</small></span>
              <button type="button" onClick={() => setSessionDone(null)} aria-label={tr("Fermer")} className="ep-round-btn"><X size={18} aria-hidden /></button>
            </div>
          </div>
        );
      })()}

      {activeScripts.length === 0 ? (
        <div className="ep-empty" style={{ marginTop: 16 }}>
          <Pic name="clap" size={120} />
          <strong>{searchQuery.trim() || activeFilters ? tr("Aucun résultat") : stage === "tourne" ? tr("Rien à poster") : tr("Rien à tourner")}</strong>
        </div>
      ) : (
        <ul className="ep-group ep-script-list">
          <AnimatePresence initial={false}>
            {activeScripts.slice(0, shown).map((script) => {
              const urgency = script.status === "a_tourner" && script.platform === "reel" ? seasonLabel(daysLeftToFilm(script.title, new Date(now), script.content)) : null;
              return (
                <motion.li key={script.id} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }} className="ep-group-row">
                  <button type="button" onClick={() => setExpandedId(script.id)} className="ep-script-open">
                    <Pic name={scriptPic(script)} size={50} />
                    <span className="ep-group-text">
                      <strong>{script.title}</strong>
                      <small>{urgency ? <em>{tr(urgency)}</em> : firstLine(script) || PLATFORM_LABELS[script.platform]?.label}</small>
                    </span>
                  </button>
                  {copyText(script) && <CopyButton key={script.status} text={copyText(script)} variant="round" label={script.status === "tourne" ? "Copier la description" : "Copier le script"} onCopied={() => offerDone(script)} />}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
      {activeScripts.length > shown && <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 14 }} onClick={() => setShown((n) => n + 40)}>{tr("Voir la suite")}</button>}
      {stage === "tourne" && <ScriptTrash items={trashed} onRestore={(s) => reopen(s.id)} />}

      {stage === "a_tourner" && filmableScripts.length > 0 && !openScript && (
        <Fab onClick={startFilmingQueue}><Camera size={20} aria-hidden /> {tr("Tourner")}</Fab>
      )}

      {showFilters && (
        <Sheet label={tr("Filtres")} onClose={() => setShowFilters(false)} footer={<button type="button" className="ep-btn-primary w-full" onClick={() => setShowFilters(false)}>{tr("Voir")} {activeScripts.length}</button>}>
          <h2 className="ep-sheet-title" style={{ margin: "8px 0 22px" }}>{tr("Filtres")}</h2>
          <div className="ep-form">
            {usedPlatforms.length > 1 && (
              <fieldset className="ep-field">
                <legend>{tr("Réseau")}</legend>
                <div className="flex flex-wrap gap-2">
                  {usedPlatforms.map(([id, { label }]) => <button key={id} type="button" className="ep-chip ep-chip-field" aria-pressed={platformFilter === id} onClick={() => setPlatformFilter(platformFilter === id ? "all" : id)}>{label}</button>)}
                </div>
              </fieldset>
            )}
            {themes.length > 1 && (
              <fieldset className="ep-field">
                <legend>{tr("Format")}</legend>
                <div className="flex flex-wrap gap-2">
                  {themes.map((th) => <button key={th.id} type="button" className="ep-chip ep-chip-field" aria-pressed={themeFilter === th.id} onClick={() => setThemeFilter(themeFilter === th.id ? "all" : th.id)}>{tr(th.label)}</button>)}
                </div>
              </fieldset>
            )}
          </div>
        </Sheet>
      )}

      {showForm && (
        <Sheet label={tr("Nouveau script")} onClose={() => setShowForm(false)} footer={<button type="button" onClick={submitNew} disabled={isPending || !title.trim()} className="ep-btn-primary w-full">{tr("Créer")}</button>}>
          <h2 className="ep-sheet-title" style={{ margin: "8px 0 22px" }}>{tr("Nouveau script")}</h2>
          <div className="ep-form">
            <label className="ep-field"><span>{tr("Titre")}</span><input value={title} onChange={(e) => setTitle(e.target.value)} className="ep-input" autoFocus enterKeyHint="done" /></label>
            <fieldset className="ep-field">
              <legend>{tr("Réseau")}</legend>
              <div className="flex flex-wrap gap-2">
                {(platformOptions.length ? platformOptions : Object.entries(PLATFORM_LABELS)).map(([id, { label }]) => (
                  <button key={id} type="button" className="ep-chip ep-chip-field" aria-pressed={newPlatform === id} onClick={() => { setNewPlatform(id); setFormat(id === "youtube" ? "long" : "court"); setNewContentFormat((cur) => defaultFormatFor(id, cur)); }}>{label}</button>
                ))}
              </div>
            </fieldset>
            <label className="ep-field">
              <span>{tr("Format")}</span>
              <Select value={newContentFormat} onChange={(e) => setNewContentFormat(e.target.value)} aria-label={tr("Format")} className="ep-input">
                {formatsForPlatform(newPlatform).map((f) => <option key={f.id} value={f.id}>{tr(f.label)}</option>)}
              </Select>
            </label>
            {error && <p role="alert" className="m-0 text-[14px] text-(--ep-bad)">{tr(error)}</p>}
          </div>
        </Sheet>
      )}

      {openScript && renderSheet(openScript)}

      {(() => {
        const shooting = shootingId ? scripts.find((s) => s.id === shootingId) : null;
        if (!shooting) return null;
        return (
          <ShootingMode
            key={shooting.id}
            scriptId={shooting.id}
            title={shooting.title}
            platform={shooting.platform}
            // En version Points clés, le prompteur montre les points (texte simple).
            formatId={(versionMode[shooting.id] ?? "script") === "points" && shooting.bullets ? "face_cam" : shooting.content_format}
            content={(versionMode[shooting.id] ?? "script") === "points" && shooting.bullets ? bulletsToText(shooting.bullets) : shooting.content ?? ""}
            onClose={closeShooting}
            onShot={shooting.status === "a_tourner" ? () => { cycleStatus(shooting.id, "a_tourner"); nextInSession(true); } : undefined}
            session={session ? { index: session.index, total: session.ids.length, shot: session.shot } : undefined}
            onSkip={session ? () => nextInSession(false) : undefined}
          />
        );
      })()}
    </div>
  );

  function renderSheet(script: CoachScript) {
    const written = isNotFilmed(script) && script.status === "a_tourner";
    const theme = groupLabel(groupOf(script.pillar));
    const duration = formatDuration(script.duration_seconds);
    const mode = versionMode[script.id] ?? "script";
    const view = draftOpenId === script.id ? "brouillon" : mode;
    const setView = (v: "script" | "points" | "brouillon") => {
      setDraftOpenId(v === "brouillon" ? script.id : null);
      if (v !== "brouillon") setVersionMode((cur) => ({ ...cur, [script.id]: v }));
    };
    const slug = leadTracking?.slugByScriptId[script.id];
    const link = slug ? `${TRACKED_LINK_BASE}/ressources/${encodeURIComponent(slug)}` : null;
    const leads = (slug ? leadTracking?.trackedByScriptId[script.id]?.total : 0) || realLeadsByScriptId[script.id]?.total || 0;
    return (
      <Sheet
        key={script.id}
        label={script.title}
        onClose={closeSheet}
        footer={
          deleteTarget ? undefined : openId === script.id ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpenId(null)} className="ep-btn-secondary flex-1">{tr("Annuler")}</button>
              <button type="button" onClick={() => saveContent(script.id)} className="ep-btn-primary flex-1">{tr("Enregistrer")}</button>
            </div>
          ) : (
            <div className="ep-script-bar">
              {copyText(script) && <CopyButton key={script.status} text={copyText(script)} variant="main" label={script.status === "tourne" && !isNotFilmed(script) ? "Copier la description" : "Copier"} />}
              {!isNotFilmed(script) && script.status === "a_tourner" && !!script.content && (
                <button type="button" onClick={() => { setSession(null); setShootingId(script.id); }} className="ep-round-btn" aria-label={tr("Mode tournage")} title={tr("Mode tournage")}><Camera size={21} aria-hidden /></button>
              )}
              <button type="button" onClick={() => cycleStatus(script.id, written ? "tourne" : script.status)} className="ep-btn-secondary">{tr(written || script.status === "tourne" ? "Posté" : script.status === "a_tourner" ? "Tourné" : "Récupérer")}</button>
            </div>
          )
        }
      >
        {deleteTarget ? (
          <>
            <h2 className="ep-sheet-title" style={{ margin: "8px 0 20px" }}>{tr("Pourquoi tu le supprimes ?")}</h2>
            <div className="ep-group">
              {([["info_fausse", "L'info est fausse"], ["sujet_nul", "Le sujet n'intéresse pas"], ["autre", "Autre raison"]] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => remove(script.id, id)} className="ep-group-row w-full text-left"><span className="ep-group-text"><strong>{tr(label)}</strong></span></button>
              ))}
            </div>
            <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 18 }} onClick={() => setDeleteTarget(null)}>{tr("Annuler")}</button>
          </>
        ) : (
          <>
            <header className="ep-script-head">
              <Pic name={scriptPic(script)} size={46} />
              <span>
                <h2>{script.title}</h2>
                <small>{[theme ? tr(theme) : PLATFORM_LABELS[script.platform]?.label ?? script.platform, duration, leads ? `${leads} lead${leads > 1 ? "s" : ""}` : null].filter(Boolean).join(", ")}</small>
              </span>
            </header>
            <div className="ep-script-tools">
              <div className="ep-seg" role="tablist">
                {([["script", "Script", AlignLeft], ["points", "Points", ListChecks], ["brouillon", "Brouillon", StickyNote]] as const).map(([id, label, Icon]) => (
                  <button key={id} type="button" role="tab" aria-selected={view === id} aria-label={tr(label)} title={tr(label)} onClick={() => setView(id)}><Icon size={19} aria-hidden /></button>
                ))}
              </div>
              {view === "script" && openId !== script.id && <button type="button" className="ep-round-btn" onClick={() => { setOpenId(script.id); setDraft(script.content ?? ""); }} aria-label={tr("Modifier")} title={tr("Modifier")}><Pencil size={18} aria-hidden /></button>}
            </div>

            {view === "brouillon" ? (
              <DraftPanel scriptId={script.id} draft={script.draft ?? null} onSaved={(d) => setScripts((list) => list.map((x) => (x.id === script.id ? { ...x, draft: d } : x)))} />
            ) : view === "points" ? (
              <BulletsPanel scriptId={script.id} bullets={script.bullets ?? null} onSaved={(b) => setScripts((list) => list.map((x) => (x.id === script.id ? { ...x, bullets: b } : x)))} />
            ) : openId === script.id ? (
              <>
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={14} aria-label={tr("Contenu du script")} className="ep-input" style={{ width: "100%", resize: "vertical", fontSize: 16, lineHeight: 1.55 }} autoFocus />
                {(() => {
                  const f = getContentFormat(script.content_format);
                  if (f.shape === "texte" || draft.includes(f.template.split("\n")[0])) return null;
                  return <button type="button" onClick={() => setDraft((d) => (d.trim() ? `${d.trimEnd()}\n\n${f.template}` : f.template))} className="ep-pill-btn" style={{ marginTop: 10 }}>{tr("Insérer le modèle")}</button>;
                })()}
              </>
            ) : (
              <>
                <div className="ep-script-text" onClick={() => { setOpenId(script.id); setDraft(script.content ?? ""); }}>
                  {script.content ? <ScriptBody formatId={script.content_format} content={script.content} /> : <p style={{ color: "var(--ep-muted)" }}>{tr("Touche pour écrire")}</p>}
                </div>
              </>
            )}

            {!WRITTEN_PLATFORMS.has(script.platform) && (
              <section className="ep-sec">
                <div className="ep-sec-head"><h2>{tr("Description")}</h2>{script.instagram_caption && captionOpenId !== script.id && <CopyButton text={script.instagram_caption} />}</div>
                {captionOpenId === script.id ? (
                  <>
                    <textarea value={captionDraft} onChange={(e) => setCaptionDraft(e.target.value)} rows={8} aria-label={tr("Description")} className="ep-input" style={{ width: "100%", resize: "vertical", fontSize: 16, lineHeight: 1.5 }} autoFocus />
                    <div className="flex gap-2" style={{ marginTop: 10 }}>
                      <button type="button" onClick={() => setCaptionOpenId(null)} className="ep-btn-secondary flex-1">{tr("Annuler")}</button>
                      <button type="button" onClick={() => saveCaption(script.id)} className="ep-btn-primary flex-1">{tr("Enregistrer")}</button>
                    </div>
                  </>
                ) : (
                  <button type="button" onClick={() => { setCaptionOpenId(script.id); setCaptionDraft(script.instagram_caption ?? ""); }} className="ep-clamp">{script.instagram_caption || tr("Touche pour écrire")}</button>
                )}
              </section>
            )}

            {!!script.hook_variants?.length && (
              <section className="ep-sec">
                <div className="ep-sec-head"><h2>{tr("Autres débuts")}</h2></div>
                <ul className="ep-group">
                  {script.hook_variants.map((h, i) => <li key={i} className="ep-group-row"><span className="ep-group-text"><strong style={{ fontWeight: 450 }}>{h}</strong></span><CopyButton text={h} variant="round" /></li>)}
                </ul>
              </section>
            )}

            {script.platform === "youtube" && <YoutubeStudio script={script} onPatch={(patch) => setScripts((prev) => prev.map((x) => (x.id === script.id ? { ...x, ...patch } : x)))} />}

            <div className="ep-group" style={{ marginTop: 28 }}>
              {link && <div className="ep-group-row"><span className="ep-group-text"><strong>{tr("Lien du guide")}</strong></span><CopyButton text={link} /></div>}
              <div className="ep-group-row">
                <span className="ep-group-text"><strong>{tr("Format")}</strong></span>
                <Select value={getContentFormat(script.content_format).id} onChange={(e) => changeContentFormat(script.id, e.target.value)} aria-label={tr("Format du contenu")} className="ep-pill-btn">
                  {(() => {
                    // Formats permis pour la plateforme du script, plus son format actuel s'il n'y est plus.
                    const list = formatsForPlatform(script.platform);
                    const cur = getContentFormat(script.content_format);
                    return (list.some((f) => f.id === cur.id) ? list : [cur, ...list]).map((f) => <option key={f.id} value={f.id}>{tr(f.label)}</option>);
                  })()}
                </Select>
              </div>
              <button type="button" onClick={() => setDeleteTarget({ id: script.id, title: script.title })} className="ep-group-row w-full text-left"><span className="ep-group-text"><strong style={{ color: "var(--ep-bad)" }}>{tr("Supprimer")}</strong></span></button>
            </div>
          </>
        )}
      </Sheet>
    );
  }
}

// ── Recherche générique pour les bibliothèques ──────────────────────────

function LibrarySearch({ query, onChange, placeholder }: { query: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div style={{ position: "relative", marginBottom: 14 }}>
      <Search size={13} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--ep-muted)" }} />
      <input
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        style={{ ...inputStyle, paddingLeft: 32 }}
      />
    </div>
  );
}

// ── Bibliothèque de prompts ───────────────────────────────────────────────

// Personnalisation automatique (retour direct 2026-09-10 : "hyper
// personnalisé à eux, leur business, leur niche, leur client") — plutôt que
// de dupliquer les infos du Business Model Canvas dans chacun des ~25
// prompts (impossible à tenir à jour), un seul paragraphe de contexte est
// composé ici à partir du canvas déjà rempli par le coach (lib/coach-
// business-canvas.ts) et préfixé devant CHAQUE prompt au moment de la
// copie. Le prompt copié colle dans Claude/ChatGPT avec le contexte déjà
// dedans, sans que le coach ait à le retaper à chaque fois.
function buildCoachContext(canvas: BusinessCanvas | null): string | null {
  if (!canvas) return null;
  const parts: string[] = [];
  if (canvas.customer_segments) parts.push(`Mon client cible : ${canvas.customer_segments}`);
  if (canvas.value_proposition) parts.push(`Ma proposition de valeur, ce qui me différencie : ${canvas.value_proposition}`);
  if (canvas.customer_relationships) parts.push(`Comment je suis mes clients : ${canvas.customer_relationships}`);
  if (parts.length === 0) return null;
  return `Contexte sur mon activité de coach (garde-le en tête pour toute la suite de cette conversation) :\n${parts.join("\n")}\n\n---\n\n`;
}

export function PromptLibrary({ canvas }: { canvas: BusinessCanvas | null }) {
  const tr = useT();
  const [query, setQuery] = useState("");
  const context = useMemo(() => buildCoachContext(canvas), [canvas]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CONTENT_PROMPTS;
    return CONTENT_PROMPTS.filter((p) => fuzzyMatchAny([p.title, p.category], q));
  }, [query]);

  return (
    <div>
      {context ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(var(--ep-ok-rgb),0.06)", border: "1px solid rgba(var(--ep-ok-rgb),0.2)", borderRadius: 10, padding: "10px 12px", marginBottom: 14 }}>
          <Sparkles size={13} style={{ color: "var(--ep-ok)", flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: 11.5, color: "rgba(var(--ep-ink-rgb),0.6)", lineHeight: 1.5 }}>
            {tr("Ces prompts sont personnalisés avec ton Business Model Canvas : le contexte sur ton activité est automatiquement ajouté quand tu cliques Copier.")}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(var(--ep-ink-rgb),0.06)", border: "1px solid rgba(var(--ep-accent-rgb),0.18)", borderRadius: 10, padding: "10px 12px", marginBottom: 14 }}>
          <Sparkles size={13} style={{ color: "var(--ep-accent)", flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: 11.5, color: "var(--ep-muted)", lineHeight: 1.5, flex: 1 }}>
            {tr("Remplis ton")}{" "}
            <Link href="/dashboard/coach/business" style={{ color: "var(--ep-accent)", fontWeight: 600, textDecoration: "underline" }}>
              {tr("Business Model Canvas")}
            </Link>{" "}
            {tr("(au moins ta clientèle cible et ta proposition de valeur) pour que ces prompts se personnalisent automatiquement à ta situation au lieu de rester génériques.")}
          </p>
        </div>
      )}
      <FormatScriptGenerator context={context} />
      <p style={{ margin: "0 0 12px", fontSize: 11.5, color: "var(--ep-muted)", lineHeight: 1.5 }}>
        {tr("Chaque prompt copié emporte aussi les règles d'écriture du dictionnaire (mots à utiliser, mots interdits, appel à l'action selon la plateforme) : Claude écrit avec le vocabulaire des créateurs de ta niche, pas avec le sien.")}
      </p>
      <LibrarySearch query={query} onChange={setQuery} placeholder={tr("Chercher un prompt...")} />
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {filtered.map((p, i) => (
          <div key={i} className="ep-card" style={{ padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", padding: "3px 8px", borderRadius: 999, background: "rgba(var(--ep-accent-rgb),0.15)", color: "var(--ep-accent)" }}>
                {p.category}
              </span>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--ep-ink)", flex: 1 }}>{p.title}</p>
              <CopyButton text={(context ?? "") + VOCABULARY_PROMPT_BLOCK + "\n\n---\n\n" + p.prompt} />
            </div>
            <p style={{ margin: 0, fontSize: 12, color: "var(--ep-muted)", lineHeight: 1.6 }}>{p.prompt}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Générateur de script par format ─────────────────────────────────────

// Générateur du Studio (2026-10-21) : même paradigme que le reste de
// l'onglet (zéro appel IA, un prompt bien construit à coller dans Claude),
// mais qui prend un FORMAT en entrée et exige la forme exacte du script
// pour ce format (répliques A/B, plans B-roll, tiers S/A/B/C...), lue
// ensuite par le Studio pour l'afficher et le tourner.
const GENERATOR_DURATIONS = ["30 s", "45 s", "60 s", "90 s", "8 à 12 min"];
const GENERATOR_PLATFORMS: { id: string; label: string }[] = [
  { id: "reel", label: "Reel" },
  { id: "youtube", label: "YouTube" },
  { id: "post_insta", label: "Post Insta" },
  { id: "story_insta", label: "Story Insta" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "threads", label: "Threads" },
];

function FormatScriptGenerator({ context }: { context: string | null }) {
  const tr = useT();
  const [formatId, setFormatId] = useState(DEFAULT_CONTENT_FORMAT);
  const [sujet, setSujet] = useState("");
  const [plateforme, setPlateforme] = useState("reel");
  const [duree, setDuree] = useState("45 s");
  const [showPrompt, setShowPrompt] = useState(false);
  const f = getContentFormat(formatId);
  const prompt = useMemo(
    () => buildFormatScriptPrompt({ formatId, sujet, plateforme, duree: f.filmed ? duree : undefined, contexte: context, regles: writtenPromptRules(plateforme) }),
    [formatId, sujet, plateforme, duree, context, f.filmed]
  );
  return (
    <div className="ep-card" style={{ padding: 16, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <Wand2 size={14} style={{ color: "var(--ep-accent)" }} />
        <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: "var(--ep-ink)", flex: 1 }}>{tr("Script par format")}</p>
        <CopyButton text={prompt} />
      </div>
      <p style={{ margin: "0 0 10px", fontSize: 11.5, color: "var(--ep-muted)", lineHeight: 1.5 }}>
        {tr("Choisis le format, le sujet, copie : Claude écrit le script dans la bonne forme, et le Studio l'affiche et le prépare au tournage tout seul.")}
      </p>
      <ContentFormatPicker value={formatId} onChange={setFormatId} formats={formatsForPlatform(plateforme)} />
      <div style={{ marginTop: 10 }}>
        <FormatGuide formatId={formatId} platform={plateforme} />
      </div>
      <input
        value={sujet}
        onChange={(e) => setSujet(e.target.value)}
        placeholder={tr("Sujet (ex : les compléments qui servent vraiment en déficit)")}
        aria-label={tr("Sujet du script")}
        style={{ ...inputStyle, marginTop: 10 }}
      />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10, alignItems: "center" }}>
        <Select value={plateforme} onChange={(e) => { setPlateforme(e.target.value); setFormatId((cur) => defaultFormatFor(e.target.value, cur)); }} aria-label={tr("Plateforme")} style={selectStyle}>
          {GENERATOR_PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </Select>
        {f.filmed && GENERATOR_DURATIONS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDuree(d)}
            aria-pressed={duree === d}
            style={{
              fontSize: 11, fontWeight: 600, padding: "6px 10px", borderRadius: 999, cursor: "pointer",
              border: duree === d ? "1px solid var(--ep-accent)" : "1px solid rgba(var(--ep-ink-rgb),0.15)",
              background: duree === d ? "rgba(var(--ep-accent-rgb),0.16)" : "rgba(var(--ep-shade-rgb),0.25)",
              color: duree === d ? "var(--ep-ink)" : "var(--ep-muted)",
            }}
          >
            {d}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setShowPrompt((v) => !v)}
        aria-expanded={showPrompt}
        style={{ marginTop: 10, display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 11, fontWeight: 600, color: "var(--ep-muted)" }}
      >
        {showPrompt ? tr("Masquer le prompt") : tr("Voir le prompt")}
        <ChevronDown size={12} style={{ transform: showPrompt ? "rotate(180deg)" : "none", transition: "transform 160ms ease" }} />
      </button>
      {showPrompt && (
        <p style={{ margin: "8px 0 0", fontSize: 11.5, color: "var(--ep-muted)", lineHeight: 1.55, whiteSpace: "pre-wrap", maxHeight: "40vh", overflowY: "auto" }}>{prompt}</p>
      )}
    </div>
  );
}

// ── Banque de hooks ────────────────────────────────────────────────────────

// Hooks et CTA (audit 2026-11-13) : une catégorie à la fois, un tap copie.
function ChipGroups({ groups }: { groups: { name: string; items: string[] }[] }) {
  const [active, setActive] = useState(groups[0]?.name ?? "");
  const [copied, setCopied] = useState<string | null>(null);
  const current = groups.find((g) => g.name === active) ?? groups[0];
  async function copy(t: string) {
    try { await navigator.clipboard.writeText(t); setCopied(t); setTimeout(() => setCopied(null), 1500); } catch { /* refusé */ }
  }
  return (
    <div>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: 12 }}>
        {groups.map((g) => (
          <button
            key={g.name}
            type="button"
            onClick={() => setActive(g.name)}
            style={{
              flexShrink: 0, fontSize: 12, fontWeight: 600, padding: "7px 12px", borderRadius: 999, cursor: "pointer", whiteSpace: "nowrap",
              border: g.name === current?.name ? "1px solid var(--ep-accent)" : "1px solid rgba(var(--ep-ink-rgb),0.12)",
              background: g.name === current?.name ? "rgba(var(--ep-accent-rgb),0.16)" : "transparent",
              color: g.name === current?.name ? "var(--ep-ink)" : "var(--ep-muted)",
            }}
          >
            {g.name}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {current?.items.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => copy(t)}
            style={{
              display: "flex", alignItems: "center", gap: 10, textAlign: "left", cursor: "pointer", width: "100%",
              padding: "11px 12px", borderRadius: 12, border: "1px solid rgba(var(--ep-line-rgb),0.15)",
              background: copied === t ? "rgba(var(--ep-ok-rgb),0.1)" : "rgba(var(--ep-shade-rgb),0.25)", color: "var(--ep-ink)",
            }}
          >
            <span style={{ flex: 1, fontSize: 13, lineHeight: 1.45, whiteSpace: "pre-line" }}>{t}</span>
            {copied === t ? <Check size={14} style={{ color: "var(--ep-ok)", flexShrink: 0 }} /> : <Copy size={13} style={{ color: "var(--ep-muted)", flexShrink: 0 }} />}
          </button>
        ))}
      </div>
    </div>
  );
}

function groupBy<T>(items: T[], key: (x: T) => string, text: (x: T) => string) {
  const m = new Map<string, string[]>();
  for (const x of items) m.set(key(x), [...(m.get(key(x)) ?? []), text(x)]);
  return [...m.entries()].map(([name, list]) => ({ name, items: list }));
}

export function HookLibrary() {
  const groups = useMemo(() => groupBy(HOOK_BANK, (h) => h.category, (h) => h.text), []);
  return <ChipGroups groups={groups} />;
}

export function CTALibrary() {
  const groups = useMemo(() => groupBy(CTA_EXAMPLES, (c) => c.goal.split(" · ")[0], (c) => c.text), []);
  return <ChipGroups groups={groups} />;
}

// ── Fiches techniques de montage ───────────────────────────────────────────

// Montage (audit 2026-11-13) : chaque coach écrit son propre process, un par
// format de contenu. Les fiches de référence restent en exemples repliés.
export function TechnicalLibrary({ initial }: { initial: Record<string, string> }) {
  const tr = useT();
  const [formatId, setFormatId] = useState(CONTENT_FORMATS[0].id);
  // Montage : seulement ce qui se filme (et le carrousel, déjà proposé avant).
  const montageFormats = CONTENT_FORMATS.filter((f) => f.filmed || f.id === "carrousel");
  const [texts, setTexts] = useState<Record<string, string>>(initial);
  const [saved, setSaved] = useState<Record<string, string>>(initial);
  const [pending, startSave] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const value = texts[formatId] ?? "";
  const dirty = value !== (saved[formatId] ?? "");
  function save() {
    setErr(null);
    startSave(async () => {
      const res = await saveMontageProcessAction(formatId, value);
      if (res.error) setErr(res.error);
      else setSaved((p) => ({ ...p, [formatId]: value }));
    });
  }
  return (
    <div>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: 10 }}>
        {montageFormats.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFormatId(f.id)}
            style={{
              flexShrink: 0, fontSize: 12, fontWeight: 600, padding: "7px 12px", borderRadius: 999, cursor: "pointer", whiteSpace: "nowrap",
              border: f.id === formatId ? "1px solid var(--ep-accent)" : "1px solid rgba(var(--ep-ink-rgb),0.12)",
              background: f.id === formatId ? "rgba(var(--ep-accent-rgb),0.16)" : "transparent",
              color: f.id === formatId ? "var(--ep-ink)" : "var(--ep-muted)",
            }}
          >
            {tr(f.label)}{saved[f.id] ? " ✓" : ""}
          </button>
        ))}
      </div>
      <textarea
        value={value}
        onChange={(e) => setTexts((p) => ({ ...p, [formatId]: e.target.value }))}
        rows={10}
        placeholder={"1. \n2. \n3. "}
        aria-label={tr("Mon process de montage")}
        style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", lineHeight: 1.6 }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
        <button
          type="button"
          onClick={save}
          disabled={!dirty || pending}
          style={{ padding: "9px 18px", borderRadius: "var(--radius-lg)", border: "none", fontWeight: 600, fontSize: 12.5, cursor: dirty ? "pointer" : "default", background: dirty ? "var(--ep-accent)" : "rgba(var(--ep-ink-rgb),0.07)", color: dirty ? "var(--ep-on-accent)" : "var(--ep-muted)" }}
        >
          {pending ? tr("Enregistrement...") : tr("Enregistrer")}
        </button>
        {err && <span style={{ fontSize: 12, color: "var(--ep-bad)" }}>{err}</span>}
      </div>
      <details style={{ marginTop: 18 }}>
        <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 600, color: "var(--ep-muted)" }}>{tr("Exemples")}</summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
          {TECHNICAL_SHEETS.map((sheet) => (
            <div key={sheet.title} className="ep-card" style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600 }}>{sheet.title}</p>
                <button
                  type="button"
                  onClick={() => setTexts((p) => ({ ...p, [formatId]: [p[formatId]?.trimEnd(), sheet.steps.map((x, j) => `${j + 1}. ${x}`).join("\n")].filter(Boolean).join("\n\n") }))}
                  style={{ fontSize: 11, fontWeight: 600, color: "var(--ep-accent)", background: "none", border: "1px dashed rgba(var(--ep-accent-rgb),0.4)", borderRadius: 8, padding: "5px 9px", cursor: "pointer", flexShrink: 0 }}
                >
                  {tr("Ajouter")}
                </button>
              </div>
              <ol style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 12, color: "rgba(var(--ep-ink-rgb),0.6)", lineHeight: 1.6 }}>
                {sheet.steps.map((x) => <li key={x}>{x}</li>)}
              </ol>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
