"use client";

import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import Pic from "@/components/ui/Pic";
import type { PicName } from "@/lib/pics";
import { REEL_SERIES, reelSeriesOf } from "@/lib/reel-series";
import { AnimatePresence, motion } from "framer-motion";
import CopyButton from "@/components/ui/CopyButton";
import { CONTENT_THEMES, groupLabel, groupOf } from "@/lib/content-themes";
import { CatChips, FileSheet, PickBar } from "@/components/coach/StudioCats";
import { dayLabel } from "@/components/coach/StudioBin";
import type { BinItem } from "@/lib/script-bin";
import { inCat, isAutoCat, type StudioChange, type StudioPrefs } from "@/lib/studio-cats";
import { BulletsPanel, DraftPanel, type ScriptVersionMode } from "@/components/coach/ScriptVersions";
import { useT } from "@/components/i18n/I18nProvider";
import { frenchSpaces } from "@/lib/i18n";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useEffect, useMemo, useState, useTransition } from "react";
import { AlignLeft, ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, MoreHorizontal, ListChecks, StickyNote, Pencil, Search, Send, FolderPlus, CircleCheck, Sparkles, Wand2, RotateCcw, Trash2 } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import SwipeRow from "@/components/ui/SwipeRow";
import LiveText from "@/components/coach/LiveText";
import { networkName, sendToNetwork } from "@/lib/post-to";
import { createScript, updateScript, deleteScripts, publishScript, reopenScript, restoreScripts, type ScriptDeletionReason } from "@/app/dashboard/coach/studio/actions";
import { saveMontageProcessAction } from "@/app/actions/app-setup";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { CONTENT_PROMPTS, HOOK_BANK, CTA_EXAMPLES, TECHNICAL_SHEETS } from "@/lib/content-library";
import { VOCABULARY_PROMPT_BLOCK } from "@/lib/content-vocabulary";
import type { CoachScript, ScriptFormat, ScriptStatus } from "@/lib/coach-ideation";
import type { BusinessCanvas } from "@/lib/coach-business-canvas";
import type { LeadTracking, SlugLeadCounts } from "@/lib/content-leads-tracking";
import Link from "next/link";
import { safeAction } from "@/lib/safe-action";
import { spokenSeconds, spokenWordCount } from "@/lib/claude-writing-policy";
import YoutubeStudio from "@/components/coach/YoutubeStudio";
import { CONTENT_FORMATS, DEFAULT_CONTENT_FORMAT, buildFormatScriptPrompt, getContentFormat } from "@/lib/content-formats";
import { ContentFormatPicker, FormatGuide, ScriptBody } from "@/components/coach/ScriptFormatView";
import { daysLeftToFilm, daysLeftToPost, seasonLabel } from "@/lib/reel-season";
import { studioOrder } from "@/lib/shooting-session";
import { filmedAtGym } from "@/lib/shoot-place";
import { COMMENT_SENT_REPLY, commentFollowUp, postedReelCaption } from "@/lib/reel-caption";
import { defaultFormatFor, formatsForPlatform, isWrittenPlatform, writtenPromptRules } from "@/lib/written-content";

// Cycle : à tourner, tourné, posté.
const STATUS_CYCLE: Record<ScriptStatus, ScriptStatus> = { a_tourner: "tourne", tourne: "publie", publie: "tourne" };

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
// tout sujet dans ma niche... met en place mon contenu pour Reddit,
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

// Rien à filmer : post écrit (LinkedIn, Threads) ou format sans vidéo
// (carrousel, voir lib/content-formats.ts). Une seule étape, « J'ai posté ».
function isNotFilmed(script: Pick<CoachScript, "platform" | "content_format">): boolean {
  return WRITTEN_PLATFORMS.has(script.platform) || !getContentFormat(script.content_format).filmed;
}


// ── Copie presse-papier générique ──────────────────────────────────────


// L'image d'un script dit son format d'un coup d'œil.
const SERIES_PIC: Record<string, PicName> = { sous_tes_yeux: "loupe", on_te_le_vend: "portefeuille", histoire_vraie: "livre", ca_t_est_arrive: "question", on_fait_le_point: "cible" };
/** Durée dite, comme sur une vidéo : 1:20. */
const spokenTime = (content: string | null): string | null => {
  const sec = spokenSeconds(spokenWordCount(content ?? ""));
  return sec < 5 ? null : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
};
const scriptPic = (s: Pick<CoachScript, "pillar" | "platform">): PicName =>
  SERIES_PIC[reelSeriesOf(s.pillar)?.id ?? ""] ?? (s.platform === "youtube" ? "video" : s.platform === "reel" ? "clap" : "telephone");

/** Ajouté depuis moins de 3 jours : « Nouveaux ». Une retouche ne le rend pas nouveau. */
const NEW_DAYS = 3;

const toggled = (set: Set<string>, id: string) => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next; };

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

export type VideoKind = "reel" | "youtube";
export type VideoStage = "a_tourner" | "tourne" | "publie";
export type VideoCounts = Record<VideoKind, Record<VideoStage, number>>;
/** Une vidéo longue ou un format court : toutes les plateformes courtes sont des reels. */
export const videoKind = (s: Pick<CoachScript, "platform">): VideoKind => (s.platform === "youtube" ? "youtube" : "reel");
export function countVideos(list: CoachScript[]): VideoCounts {
  const out: VideoCounts = { reel: { a_tourner: 0, tourne: 0, publie: 0 }, youtube: { a_tourner: 0, tourne: 0, publie: 0 } };
  for (const s of list) out[videoKind(s)][s.status]++;
  return out;
}

// Une sorte de vidéo et une étape à la fois (29/12/2026) : à tourner, tournés,
// postés. Une ligne par script, le script s'ouvre en grand dans une fiche.
export default function MyScripts({
  kind,
  stage,
  studio,
  onStudio,
  onManageCats,
  onBin,
  searching = false,
  creating = false,
  onCreateClose,
  onCounts,
  initialScripts,
  focusScriptId,
  realLeadsByScriptId,
  leadTracking,
  captionIntro,
}: {
  kind: VideoKind;
  stage: VideoStage;
  /** Les catégories du coach (lib/studio-cats.ts). */
  studio: StudioPrefs;
  onStudio: (c: StudioChange) => void;
  onManageCats: () => void;
  /** Un script part à la corbeille, ou en revient (« Annuler »). */
  onBin: (added: BinItem[], back?: boolean) => void;
  /** La loupe est dans la rangée du haut (IdeationHub). */
  searching?: boolean;
  /** Le bouton flottant du Studio crée un script de la sorte ouverte. */
  creating?: boolean;
  onCreateClose?: () => void;
  onCounts?: (n: VideoCounts) => void;
  initialScripts: CoachScript[];
  focusScriptId?: string;
  realLeadsByScriptId: Record<string, SlugLeadCounts>;
  leadTracking?: LeadTracking;
  /** Qui parle, ajouté en bas de la description d'un reel (lib/reel-caption.ts). */
  captionIntro?: string | null;
}) {
  const tr = useT();
  const toast = useToast();
  const [allScripts, setScripts] = useState(initialScripts);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const scripts = useMemo(() => allScripts.filter((s) => !hidden.has(s.id)), [allScripts, hidden]);
  const [seenInitial, setSeenInitial] = useState(initialScripts);
  if (initialScripts !== seenInitial) {
    setSeenInitial(initialScripts);
    setScripts(initialScripts);
  }


  const [title, setTitle] = useState("");
  // On crée ce qu'on regarde : un reel dans « Reels », une vidéo dans « YouTube ».
  const newPlatform: string = kind;
  const format: ScriptFormat = kind === "youtube" ? "long" : "court";
  // Format de contenu (2026-10-21) : face caméra, B-roll, clone, tier list...
  const [newContentFormat, setNewContentFormat] = useState(DEFAULT_CONTENT_FORMAT);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [openId, setOpenId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(focusScriptId ?? null);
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
  // Retour direct 2026-09-11 ("on peut copier mais je veux pouvoir
  // modifier") : même schéma openId/draft que pour le script, appliqué à
  // la description (instagram_caption) — jusque-là copiable seulement.
  const [captionOpenId, setCaptionOpenId] = useState<string | null>(null);
  // Recherche multi-mots, tolérante aux accents et aux fautes de frappe.
  const [searchQuery, setSearchQuery] = useState("");
  if (!searching && searchQuery) setSearchQuery("");
  function matchesSearch(script: CoachScript): boolean {
    return fuzzyMatchAny([script.title, script.content, script.hook, script.pillar], searchQuery);
  }

  // Une catégorie ouverte à la fois, comme un dossier. « Tous » revient à la liste.
  const [cat, setCat] = useState<string | null>(null);
  /** Les scripts qu'on range (un seul, ou la sélection). */
  const [filing, setFiling] = useState<string[] | null>(null);
  /** Plusieurs à la fois, comme dans Photos. */
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const place = `${kind}/${stage}`;
  const [seenPlace, setSeenPlace] = useState(place);
  if (place !== seenPlace) {
    setSeenPlace(place);
    setPicked(null);
  }
  const [seenKind, setSeenKind] = useState(kind);
  if (kind !== seenKind) {
    setSeenKind(kind);
    setCat(null);
    setShown(30);
  }
  // Lien depuis la recherche globale (?script=) : le script visé doit être
  // visible, donc on lève recherche et filtres en cours, puis on fait
  // défiler jusqu'à lui.
  const [seenFocusId, setSeenFocusId] = useState(focusScriptId);
  if (focusScriptId !== seenFocusId) {
    setSeenFocusId(focusScriptId);
    if (focusScriptId) {
      setSearchQuery("");
      setCat(null);
      setExpandedId(focusScriptId);
    }
  }
  useEffect(() => { onCounts?.(countVideos(scripts)); }, [scripts, onCounts]);
  // Initialiseur paresseux (calculé une seule fois, au montage) plutôt que
  // Date.now() directement pendant le rendu : appel impur, fait échouer
  // react-hooks/purity (même correctif déjà utilisé ailleurs dans ce
  // projet, voir CoachMailingComposer.tsx) — une photo figée au chargement
  // suffit très largement ici, une dérive de quelques minutes sur un
  // décompte en jours ne change rien.
  const [now] = useState(() => Date.now());
  const inStage = scripts.filter((s) => videoKind(s) === kind && s.status === stage);
  const daysLeft = (s: CoachScript) => (s.platform !== "reel" || s.status === "publie" ? null : (s.status === "tourne" ? daysLeftToPost : daysLeftToFilm)(s.title, new Date(now), s.content));
  // Ce que l'appli range toute seule ; la main du coach gagne (lib/studio-cats.ts).
  function autoIn(s: CoachScript, id: string): boolean {
    if (id === "new") return s.status !== "publie" && now - new Date(s.created_at).getTime() < NEW_DAYS * 86400000;
    if (id === "soon") { const left = daysLeft(s); return left !== null && left >= 0; }
    if (id === "gym") return s.status === "a_tourner" && filmedAtGym(s.bullets); // lib/shoot-place.ts
    return isAutoCat(id) && groupOf(s.pillar) === id;
  }
  const isIn = (s: CoachScript, id: string) => inCat(studio, s.id, id, autoIn(s, id));
  // Une automatique ne se montre que si elle change la liste, les siennes toujours.
  const chips = studio.cats
    .filter((c) => !c.off)
    .map((c) => ({ id: c.id, label: c.label, n: inStage.filter((s) => isIn(s, c.id)).length }))
    .filter((c) => !isAutoCat(c.id) || c.id === cat || (c.n > 0 && c.n < inStage.length));
  const openCat = chips.some((c) => c.id === cat) ? cat : null;
  // L'ordre du Studio (lib/shooting-session.ts), calculé une fois : cocher un
  // script ne fait pas bouger les autres. Un script arrivé depuis passe en haut.
  // Postés : le dernier posté en premier.
  const [rank] = useState(() => new Map((["a_tourner", "tourne"] as const).flatMap((st) => studioOrder(scripts.filter((s) => s.status === st), new Date(now))).map((s, i) => [s.id, i])));
  // La recherche regarde les 3 étapes : on cherche un script, pas l'endroit où il est.
  const looking = !!searchQuery.trim();
  const postedOn = (s: CoachScript) => s.posted_at ?? s.updated_at;
  const activeScripts = (looking ? scripts.filter((s) => videoKind(s) === kind && matchesSearch(s)) : inStage.filter((s) => !openCat || isIn(s, openCat)))
    .sort((a, b) => (stage === "publie" && !looking ? postedOn(b).localeCompare(postedOn(a)) : (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1)));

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
        // La bonne forme du format (répliques A/B, plans, tiers) est déjà posée.
        content: getContentFormat(newContentFormat).template,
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
      onCreateClose?.();
      setExpandedId(newScript.id);
      setOpenId(newScript.id);
    });
  }

  // Enregistré pendant qu'on écrit (LiveText) : l'écran suit tout de suite,
  // l'erreur revient sous le texte et rien de ce qui est tapé ne se perd.
  async function saveText(id: string, field: "content" | "caption", text: string): Promise<string | null> {
    setScripts((prev) => prev.map((x) => (x.id === id ? { ...x, [field === "content" ? "content" : "instagram_caption"]: text || null } : x)));
    const result = await safeAction(() => updateScript(id, field === "content" ? { content: text } : { caption: text }));
    return result.error ?? null;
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
      toast(back === "tourne" ? tr("De retour dans « Tournés ».") : tr("De retour dans « À tourner »."));
    });
  }

  /** Copie, ouvre le réseau, range : un seul geste (lib/post-to.ts). */
  function publish(script: CoachScript) {
    sendToNetwork(script.platform, copyText(script));
    cycleStatus(script.id, "tourne", `${tr("Copié")}. ${networkName(script.platform)}`);
  }

  function cycleStatus(id: string, current: ScriptStatus, said?: string) {
    // Fiche ouverte : le script suivant prend sa place, sans repasser par la liste.
    if (expandedId === id) {
      const at = activeScripts.findIndex((x) => x.id === id);
      const following = activeScripts[at + 1] ?? activeScripts[at - 1];
      closeSheet();
      if (at >= 0 && following) setExpandedId(following.id);
    }
    const next = STATUS_CYCLE[current];
    const backup = allScripts;
    // Posté : le script passe dans « Postés ». Le message permet d'annuler.
    if (next === "publie") {
      const before = backup.find((s) => s.id === id)?.status === "a_tourner" ? "a_tourner" : "tourne";
      setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, status: "publie", updated_at: new Date().toISOString(), posted_at: new Date().toISOString() } : s)));
      startTransition(async () => {
        const result = await safeAction(() => publishScript(id));
        if (result.error) {
          setScripts(backup);
          toast(tr(result.error), { error: true });
          return;
        }
        toast(said ?? tr("Rangé dans « Postés »."), { onAction: () => reopen(id, before) });
      });
      return;
    }
    setScripts((prev) => prev.map((s) => (s.id === id ? { ...s, status: next } : s)));
    startTransition(async () => {
      const result = await safeAction(() => updateScript(id, { status: next }));
      if (result.error) {
        setScripts(backup);
        setError(result.error);
        return;
      }
      if (current === "a_tourner" && next === "tourne") toast(tr("Rangé dans « Tournés »."), { onAction: () => reopen(id, "a_tourner") });
    });
  }

  // Ce qu'on copie dépend de l'étape : le script pour filmer, la description
  // pour poster (un post écrit se poste avec son texte).
  function copyText(script: CoachScript): string {
    return (script.status !== "a_tourner" && !isNotFilmed(script) ? postedReelCaption(script, captionIntro) : script.content) ?? "";
  }
  // Supprimé : à la corbeille du Studio, d'où tout se remet (lib/script-bin.ts).
  function remove(ids: string[], reason: ScriptDeletionReason) {
    setHidden((h) => new Set([...h, ...ids]));
    const show = () => setHidden((h) => new Set([...h].filter((x) => !ids.includes(x))));
    closeSheet();
    setPicked(null);
    void safeAction(() => deleteScripts(ids, reason)).then((result) => {
      const bin = result.bin;
      if (result.error || !bin) {
        show();
        toast(tr(result.error ?? "Suppression impossible, réessaie."), { error: true });
        return;
      }
      onBin(bin);
      toast(tr("À la corbeille."), {
        onAction: () => void safeAction(() => restoreScripts(bin.map((x) => x.id))).then((res) => {
          if (res.error) { toast(tr(res.error), { error: true }); return; }
          show();
          onBin(bin, true);
        }),
      });
    });
  }

  /** « Ranger dans » un format du compte : c'est le format du script qui change. */
  function setGroup(ids: string[], group: string) {
    const label = groupLabel(group);
    const backup = allScripts;
    setScripts((prev) => prev.map((s) => (ids.includes(s.id) ? { ...s, pillar: label } : s)));
    startTransition(async () => {
      for (const id of ids) {
        const result = await safeAction(() => updateScript(id, { group }));
        if (result.error) { setScripts(backup); toast(tr(result.error), { error: true }); return; }
      }
    });
  }

  /** La sélection avance d'une étape : tournés, ou postés. */
  function pickedOn() {
    const ids = [...(picked ?? [])];
    const next: ScriptStatus = stage === "a_tourner" ? "tourne" : "publie";
    const at = new Date().toISOString();
    setPicked(null);
    const backup = allScripts;
    setScripts((prev) => prev.map((s) => (ids.includes(s.id) ? { ...s, status: next, updated_at: at, posted_at: at } : s)));
    startTransition(async () => {
      for (const id of ids) {
        const result = await safeAction(async (): Promise<{ error?: string }> => (next === "publie" ? publishScript(id) : updateScript(id, { status: next })));
        if (result.error) { setScripts(backup); toast(tr(result.error), { error: true }); return; }
      }
      toast(tr(next === "publie" ? "Rangé dans « Postés »." : "Rangé dans « Tournés »."));
    });
  }

  // Retour direct 2026-09-16 : "demande avant de juste cliquer sur la
  // poubelle, pourquoi supprimer, car faux ou car sujet nul etc" — un clic
  // sur la corbeille n'efface plus rien directement, il ouvre ce petit choix
  // de raison. La raison choisie est journalisée côté serveur (voir
  // deleteScript) pour repérer plus tard les piliers/angles les plus
  // souvent rejetés, un vrai signal pour la stratégie de contenu.
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [hold, holdMenu, openMenu] = useHoldMenu<CoachScript>((s) => {
    const written = isNotFilmed(s) && s.status === "a_tourner";
    const text = copyText(s);
    return {
      title: s.title,
      actions: [
        { label: "Ranger dans…", icon: FolderPlus, run: () => setFiling([s.id]) },
        s.status === "a_tourner" && !written && { label: "Tourné", icon: Check, run: () => cycleStatus(s.id, s.status) },
        s.status !== "publie" && { label: "Posté", icon: Send, run: () => cycleStatus(s.id, "tourne") },
        s.status === "tourne" && !isNotFilmed(s) && { label: "Remettre à tourner", icon: RotateCcw, run: () => reopen(s.id, "a_tourner") },
        s.status === "publie" && { label: "Pas encore posté", icon: RotateCcw, run: () => reopen(s.id) },
        !!text && { label: s.status !== "a_tourner" && !isNotFilmed(s) ? "Copier la description" : "Copier le script", icon: Copy, run: () => void navigator.clipboard.writeText(text).then(() => toast(tr("Copié"))).catch(() => toast(tr("Impossible de copier."), { error: true })) },
        { label: "Modifier", icon: Pencil, run: () => { setExpandedId(s.id); setOpenId(s.id); } },
        { label: "Sélectionner", icon: CircleCheck, run: () => setPicked(new Set([s.id])) },
        { label: "Supprimer", icon: Trash2, danger: true, run: () => { setExpandedId(s.id); setDeleteTarget({ id: s.id, title: s.title }); } },
      ],
    };
  });
  const toFile = filing ? scripts.filter((s) => filing.includes(s.id)) : [];
  const groups = kind === "youtube" ? CONTENT_THEMES.map(({ id, label }) => ({ id, label })) : REEL_SERIES.map(({ id, label }) => ({ id, label }));
  const STAGE_NAME: Record<ScriptStatus, string> = { a_tourner: "À tourner", tourne: "Tourné", publie: "Posté" };
  const openScript = expandedId ? scripts.find((s) => s.id === expandedId) ?? null : null;

  return (
    <div>
      {searching && (
        <label className="ep-searchbar" style={{ marginBottom: 14 }}>
          <Search size={20} aria-hidden />
          <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={tr("Rechercher")} aria-label={tr("Rechercher un script")} enterKeyHint="search" autoFocus />
        </label>
      )}

      {!searching && <CatChips chips={chips} open={openCat} onOpen={setCat} onManage={onManageCats} />}

      {activeScripts.length === 0 ? (
        <div className="ep-empty" style={{ marginTop: 16 }}>
          <Pic name="clap" size={88} />
          <strong>{looking ? tr("Aucun résultat") : openCat ? tr("Rien dans cette catégorie") : stage === "tourne" ? tr("Rien de tourné") : stage === "publie" ? tr("Rien de posté") : tr("Rien à tourner")}</strong>
          {!looking && <p>{openCat ? tr("Reste appuyé sur un script, puis « Ranger dans ».") : stage === "tourne" ? tr("Quand t'as filmé, glisse le script vers la droite. Il arrive ici, prêt à poster.") : stage === "publie" ? tr("Tout ce que tu postes se range ici.") : tr("Touche + pour en écrire un.")}</p>}
        </div>
      ) : (
        <ul className="ep-shots" data-pick={picked ? "" : undefined}>
          <AnimatePresence initial={false}>
            {activeScripts.slice(0, shown).map((script) => {
              const soon = seasonLabel(daysLeft(script));
              const series = reelSeriesOf(script.pillar);
              const mine = studio.cats.filter((c) => !isAutoCat(c.id) && c.id !== openCat && isIn(script, c.id));
              const on = !!picked?.has(script.id);
              const line = (
                <button type="button" className="ep-shot" {...(picked ? { "aria-pressed": on, onClick: () => setPicked(toggled(picked, script.id)) } : { ...hold(script), onClick: () => setExpandedId(script.id) })}>
                  {picked && <i className="ep-pick" data-on={on || undefined} aria-hidden>{on && <Check size={14} strokeWidth={3} />}</i>}
                  <strong>{frenchSpaces(script.title)}</strong>
                  <small>{looking ? <b>{tr(STAGE_NAME[script.status])}</b> : stage === "publie" && <b>{dayLabel(tr, postedOn(script), now)}</b>}{series && series.id !== openCat && <em>{tr(studio.cats.find((c) => c.id === series.id)?.label ?? series.label)}</em>}{mine.map((c) => <u key={c.id}>{c.label}</u>)}{soon && <i>{tr(soon)}</i>}</small>
                </button>
              );
              return (
                <motion.li key={script.id} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}>
                  {picked || script.status === "publie" ? <div className="ep-swipe-row">{line}</div> : (
                    <SwipeRow icon={script.status === "tourne" ? ArrowUpRight : Check} label={tr(script.status === "tourne" ? "Publier" : "Tourné")} onDone={() => (script.status === "tourne" ? publish(script) : cycleStatus(script.id, script.status))}>
                      {line}
                    </SwipeRow>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
      {activeScripts.length > shown && <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 14 }} onClick={() => setShown((n) => n + 40)}>{tr("Voir la suite")}</button>}

      {creating && (
        <Sheet label={tr(kind === "youtube" ? "Nouvelle vidéo YouTube" : "Nouveau reel")} onClose={() => onCreateClose?.()} footer={<button type="button" onClick={submitNew} disabled={isPending || !title.trim()} className="ep-btn-primary w-full">{tr("Créer")}</button>}>
          <h2 className="ep-sheet-title" style={{ margin: "8px 0 22px" }}>{tr(kind === "youtube" ? "Nouvelle vidéo YouTube" : "Nouveau reel")}</h2>
          <div className="ep-form">
            <label className="ep-field"><span>{tr("Titre")}</span><input value={title} onChange={(e) => setTitle(e.target.value)} className="ep-input" autoFocus enterKeyHint="done" /></label>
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
      {holdMenu}
      {toFile.length > 0 && (
        <FileSheet
          scripts={toFile.map((s) => s.id)}
          title={toFile.length === 1 ? toFile[0].title : tr("{n} scripts", { n: toFile.length })}
          prefs={studio}
          groups={groups}
          group={toFile.every((s) => groupOf(s.pillar) === groupOf(toFile[0].pillar)) ? groupOf(toFile[0].pillar) : null}
          onGroup={(id) => setGroup(toFile.map((s) => s.id), id)}
          isIn={(id) => toFile.every((s) => isIn(s, id))}
          onChange={onStudio}
          onClose={() => { setFiling(null); setPicked(null); }}
        />
      )}
      {picked && !filing && <PickBar n={picked.size} onFile={() => setFiling([...picked])} onDone={stage === "publie" ? undefined : pickedOn} doneLabel={stage === "a_tourner" ? "Tournés" : "Postés"} onDelete={() => remove([...picked], "autre")} onClose={() => setPicked(null)} />}
    </div>
  );

  function renderSheet(script: CoachScript) {
    const written = isNotFilmed(script) && script.status === "a_tourner";
    const posting = script.status === "tourne";
    const theme = groupLabel(groupOf(script.pillar));
    const duration = spokenTime(script.content) ?? formatDuration(script.duration_seconds);
    const mode = versionMode[script.id] ?? "script";
    const view = draftOpenId === script.id ? "brouillon" : mode;
    const setView = (v: "script" | "points" | "brouillon") => {
      setDraftOpenId(v === "brouillon" ? script.id : null);
      if (v !== "brouillon") setVersionMode((cur) => ({ ...cur, [script.id]: v }));
    };
    const slug = leadTracking?.slugByScriptId[script.id];
    const link = leadTracking?.dmLinkByScriptId[script.id] ?? null;
    const at = activeScripts.findIndex((x) => x.id === script.id);
    const goTo = (i: number) => { const to = activeScripts[i]; if (!to) return; closeSheet(); setExpandedId(to.id); };
    const leads = (slug ? leadTracking?.trackedByScriptId[script.id]?.total : 0) || realLeadsByScriptId[script.id]?.total || 0;
    return (
      <Sheet
        key={script.id}
        label={script.title}
        onClose={closeSheet}
        footer={
          deleteTarget ? undefined : (
            <div className="ep-script-bar">
              <button type="button" className="ep-round-btn" disabled={at <= 0} onClick={() => goTo(at - 1)} aria-label={tr("Précédent")}><ChevronLeft size={22} aria-hidden /></button>
              {at >= 0 && <small>{at + 1}<i>/{activeScripts.length}</i></small>}
              <button type="button" className="ep-round-btn" disabled={at < 0 || at >= activeScripts.length - 1} onClick={() => goTo(at + 1)} aria-label={tr("Suivant")}><ChevronRight size={22} aria-hidden /></button>
              <button type="button" className="ep-round-btn" data-push onClick={() => openMenu(script)} aria-label={tr("Plus")}><MoreHorizontal size={22} aria-hidden /></button>
              {script.status === "tourne" || written
                ? <button type="button" className="ep-script-do" onClick={() => publish(script)}>{tr("Publier")}<ArrowUpRight size={18} aria-hidden /></button>
                : script.status === "a_tourner" && <button type="button" className="ep-script-do" onClick={() => cycleStatus(script.id, script.status)}><Check size={17} strokeWidth={2.4} aria-hidden />{tr("Tourné")}</button>}
            </div>
          )
        }
      >
        {deleteTarget ? (
          <>
            <h2 className="ep-sheet-title" style={{ margin: "8px 0 20px" }}>{tr("Pourquoi tu le supprimes ?")}</h2>
            <div className="ep-group">
              {([["info_fausse", "L'info est fausse"], ["sujet_nul", "Le sujet n'intéresse pas"], ["autre", "Autre raison"]] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => remove([script.id], id)} className="ep-group-row w-full text-left"><span className="ep-group-text"><strong>{tr(label)}</strong></span></button>
              ))}
            </div>
            <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 18 }} onClick={() => setDeleteTarget(null)}>{tr("Annuler")}</button>
          </>
        ) : (
          <>
            <header className="ep-script-head">
              <Pic name={scriptPic(script)} size={46} />
              <span>
                <h2>{frenchSpaces(script.title)}</h2>
                <small>{[theme ? tr(theme) : PLATFORM_LABELS[script.platform]?.label ?? script.platform, duration, leads ? `${leads} lead${leads > 1 ? "s" : ""}` : null].filter(Boolean).join(", ")}</small>
              </span>
            </header>
            <div className="ep-script-tools">
              <div className="ep-seg" role="tablist">
                {([["script", "Script", AlignLeft], ["points", "Points", ListChecks], ["brouillon", "Brouillon", StickyNote]] as const).map(([id, label, Icon]) => (
                  <button key={id} type="button" role="tab" aria-selected={view === id} aria-label={tr(label)} title={tr(label)} onClick={() => setView(id)}><Icon size={19} aria-hidden /></button>
                ))}
              </div>
            </div>

            {view === "brouillon" ? (
              <DraftPanel scriptId={script.id} draft={script.draft ?? null} onSaved={(d) => setScripts((list) => list.map((x) => (x.id === script.id ? { ...x, draft: d } : x)))} />
            ) : view === "points" ? (
              <BulletsPanel scriptId={script.id} bullets={script.bullets ?? null} onSaved={(b) => setScripts((list) => list.map((x) => (x.id === script.id ? { ...x, bullets: b } : x)))} />
            ) : openId === script.id ? (
              <LiveText key="script" value={script.content ?? ""} label={tr("Contenu du script")} autoFocus onSave={(v) => saveText(script.id, "content", v)} onDone={() => setOpenId(null)} />
            ) : (
              <div className="ep-script-text" role="button" tabIndex={0} aria-label={tr("Modifier")} onClick={() => setOpenId(script.id)} onKeyDown={(e) => { if (e.key === "Enter") setOpenId(script.id); }}>
                {script.content ? <ScriptBody formatId={script.content_format} content={script.content} /> : <p style={{ color: "var(--ep-muted)" }}>{tr("Touche pour écrire")}</p>}
              </div>
            )}

            {!WRITTEN_PLATFORMS.has(script.platform) && (
              <section className="ep-sec">
                <div className="ep-sec-head"><h2>{tr("Description")}</h2>{script.instagram_caption && captionOpenId !== script.id && <CopyButton text={postedReelCaption(script, captionIntro)} variant="round" label="Copier la description" />}</div>
                {captionOpenId === script.id
                  ? <LiveText key="description" className="petit" value={script.instagram_caption ?? ""} label={tr("Description")} autoFocus onSave={(v) => saveText(script.id, "caption", v)} onDone={() => setCaptionOpenId(null)} />
                  : <button type="button" onClick={() => setCaptionOpenId(script.id)} className="ep-clamp">{postedReelCaption(script, captionIntro) || tr("Touche pour écrire")}</button>}
              </section>
            )}

            {!!script.hook_variants?.length && (
              <section className="ep-sec">
                <div className="ep-sec-head"><h2>{tr("Autres débuts")}</h2></div>
                <ul className="ep-group">
                  {script.hook_variants.map((h, i) => <li key={i} className="ep-group-row"><span className="ep-group-text"><strong style={{ fontWeight: 450 }}>{frenchSpaces(h)}</strong></span><CopyButton text={h} variant="round" /></li>)}
                </ul>
              </section>
            )}

            {script.platform === "youtube" && <YoutubeStudio script={script} onPatch={(patch) => setScripts((prev) => prev.map((x) => (x.id === script.id ? { ...x, ...patch } : x)))} />}

            <div className="ep-group" style={{ marginTop: 28 }}>
              {posting && link && <div className="ep-group-row"><span className="ep-group-text"><strong>{tr(link.includes("/g/") ? "Lien du guide, à envoyer en DM" : "Lien de l'appli, à envoyer en DM")}</strong></span><CopyButton text={link} /></div>}
              {posting && link && <div className="ep-group-row"><span className="ep-group-text"><strong>{tr("Réponse sous son commentaire")}</strong></span><CopyButton text={COMMENT_SENT_REPLY} /></div>}
              {posting && script.platform === "reel" && <div className="ep-group-row"><span className="ep-group-text"><strong>{tr("Relancer un commentaire")}</strong><small>{commentFollowUp(script.pillar)}</small></span><CopyButton text={commentFollowUp(script.pillar)} /></div>}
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
          <p style={{ margin: 0, fontSize: 11.5, color: "var(--ep-muted)", lineHeight: 1.5 }}>
            {tr("Ton modèle économique est ajouté tout seul quand tu copies un prompt.")}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(var(--ep-ink-rgb),0.06)", border: "1px solid rgba(var(--ep-accent-rgb),0.18)", borderRadius: 10, padding: "10px 12px", marginBottom: 14 }}>
          <Sparkles size={13} style={{ color: "var(--ep-accent)", flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: 11.5, color: "var(--ep-muted)", lineHeight: 1.5, flex: 1 }}>
            {tr("Remplis ton")}{" "}
            <Link href="/dashboard/coach/business" style={{ color: "var(--ep-accent)", fontWeight: 600, textDecoration: "underline" }}>
              {tr("modèle économique")}
            </Link>{" "}
            {tr("et ces prompts parleront de ton activité.")}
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
              <ol style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 12, color: "var(--ep-muted)", lineHeight: 1.6 }}>
                {sheet.steps.map((x) => <li key={x}>{x}</li>)}
              </ol>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
