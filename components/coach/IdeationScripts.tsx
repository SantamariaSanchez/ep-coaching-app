"use client";

import Select from "@/components/ui/Select";
import ScriptTrash from "@/components/coach/ScriptTrash";
import { CONTENT_THEMES, themeLabel, themeOf } from "@/lib/content-themes";
import { SCRIPT_STALE_DAYS, staleDaysFor } from "@/lib/script-staleness";
import { bulletsToText } from "@/lib/script-bullets";
import { BulletsPanel, DraftPanel, ScriptVersionToggle, type ScriptVersionMode } from "@/components/coach/ScriptVersions";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Plus, Trash2, Copy, Check, FileText, Lightbulb, Sparkles, Megaphone, Clapperboard, Search, ChevronDown, Camera, Send, Wand2 } from "lucide-react";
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
import { checkRotation } from "@/lib/studio-rotation";
import { cleanVideoPlan } from "@/lib/youtube-studio";
import YoutubeStudio from "@/components/coach/YoutubeStudio";
import { CONTENT_FORMATS, DEFAULT_CONTENT_FORMAT, buildFormatScriptPrompt, getContentFormat, parseScript } from "@/lib/content-formats";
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


type Tab = "mes-scripts" | "prompts" | "hooks" | "cta" | "technique";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "mes-scripts", label: "Mes scripts", icon: FileText },
  { id: "prompts", label: "Prompts", icon: Sparkles },
  { id: "hooks", label: "Hooks", icon: Lightbulb },
  { id: "cta", label: "CTA", icon: Megaphone },
  { id: "technique", label: "Montage", icon: Clapperboard },
];

// Espace Scripts (Idéation) — demande explicite du 2026-08-15 : un vrai
// espace de production de contenu, pas juste une liste d'idées. Deux
// natures de contenu bien distinctes ici : "Mes scripts" est un espace de
// travail (CRUD, propre à chaque coach), le reste (Prompts/Hooks/CTA/
// Montage) est une bibliothèque de référence statique (lib/content-library.ts)
// partagée par tous, à copier-coller plutôt qu'à modifier.
export default function IdeationScripts({
  initialScripts,
  focusScriptId,
  canvas,
  realLeadsByScriptId,
  leadTracking,
  platforms,
  montageProcesses,
}: {
  /** Process de montage écrits par le coach, par format. */
  montageProcesses?: Record<string, string>;
  initialScripts: CoachScript[];
  /** Script à mettre en avant (lien depuis la recherche globale). */
  focusScriptId?: string;
  canvas: BusinessCanvas | null;
  realLeadsByScriptId: Record<string, SlugLeadCounts>;
  leadTracking?: LeadTracking;
  /** Plateformes choisies dans "Mon appli" (toutes si non renseigné). */
  platforms?: string[];
}) {
  const [subTab, setSubTab] = useState<Tab>("mes-scripts");
  const [seenFocus, setSeenFocus] = useState(focusScriptId);
  if (focusScriptId !== seenFocus) {
    setSeenFocus(focusScriptId);
    if (focusScriptId) setSubTab("mes-scripts");
  }

  return (
    <div>
      <div className="no-scrollbar" style={{ display: "flex", gap: 6, marginBottom: 16, overflowX: "auto" }}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            style={{
              display: "flex", alignItems: "center", gap: 5,
              flexShrink: 0, minHeight: 40, padding: "0 14px", borderRadius: 999,
              fontSize: 13, fontWeight: 700,
              border: subTab === id ? "1px solid var(--ep-accent)" : "1px solid rgba(var(--ep-ink-rgb),0.15)",
              background: subTab === id ? "rgba(var(--ep-accent-rgb),0.16)" : "rgba(var(--ep-shade-rgb),0.25)",
              color: subTab === id ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.55)",
              cursor: "pointer",
            }}
          >
            <Icon size={12} /> {label}
          </button>
        ))}
      </div>

      {/*
        Repasse 2026-09-15 (retour à froid sur le code livré en rafale les
        jours précédents) : rendu conditionnel avant ce correctif — exactement
        le même piège déjà trouvé et corrigé sur CoachMoiNutritionTabs.tsx
        (MASTERCLASS.md Axe BW, "ça reste seulement si je reste sur la page").
        Changer d'onglet ici (ex. aller voir un Hook) puis revenir sur "Mes
        scripts" DÉMONTAIT MyScripts, perdant la recherche tapée, les filtres
        choisis, et surtout un brouillon de script/description ouvert en
        édition mais pas encore enregistré. Les bibliothèques (Prompts/Hooks/
        CTA/Montage) sont de simples vues de lib/content-library.ts (aucun
        fetch réseau, filtrage local) : les garder montées en permanence ne
        coûte rien. Seule la visibilité change désormais.
      */}
      <div hidden={subTab !== "mes-scripts"}>
        <MyScripts initialScripts={initialScripts} focusScriptId={focusScriptId} realLeadsByScriptId={realLeadsByScriptId} leadTracking={leadTracking} platforms={platforms} />
      </div>
      <div hidden={subTab !== "prompts"}>
        <PromptLibrary canvas={canvas} />
      </div>
      <div hidden={subTab !== "hooks"}>
        <HookLibrary />
      </div>
      <div hidden={subTab !== "cta"}>
        <CTALibrary />
      </div>
      <div hidden={subTab !== "technique"}>
        <TechnicalLibrary initial={montageProcesses ?? {}} />
      </div>
    </div>
  );
}

// ── Copie presse-papier générique ──────────────────────────────────────

const TRACKED_LINK_BASE = process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app";

function CopyButton({ text }: { text: string }) {
  const tr = useT();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // Presse-papier indisponible (permission refusée, contexte non
          // sécurisé) — pas grave, le texte reste sélectionnable/copiable
          // à la main juste en dessous.
        }
      }}
      aria-label={tr("Copier")}
      style={{
        display: "flex", alignItems: "center", gap: 5, flexShrink: 0,
        background: copied ? "rgba(var(--ep-ok-rgb),0.15)" : "rgba(var(--ep-shade-rgb),0.3)",
        border: `1px solid ${copied ? "rgba(var(--ep-ok-rgb),0.4)" : "rgba(var(--ep-ink-rgb),0.15)"}`,
        borderRadius: 8, padding: "6px 10px", fontSize: 10.5, fontWeight: 700,
        color: copied ? "var(--ep-ok)" : "rgba(var(--ep-ink-rgb),0.5)", cursor: "pointer",
      }}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? tr("Copié") : tr("Copier")}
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
  fontWeight: 700,
  outline: "none",
  cursor: "pointer",
};

function MyScripts({
  initialScripts,
  focusScriptId,
  realLeadsByScriptId,
  leadTracking,
  platforms,
}: {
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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Version affichée par script (Script ou Points clés) et brouillon ouvert.
  const [versionMode, setVersionMode] = useState<Record<string, ScriptVersionMode>>({});
  const [draftOpenId, setDraftOpenId] = useState<string | null>(null);
  function toggleExpanded(id: string) {
    setExpandedId((cur) => {
      const next = cur === id ? null : id;
      if (next) {
        // La carte ouverte remonte en haut de l'écran, au lieu de laisser le
        // texte s'étaler loin sous le doigt.
        requestAnimationFrame(() => document.getElementById(`script-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }
      return next;
    });
  }
  const [draft, setDraft] = useState("");
  // Retour direct 2026-09-11 ("on peut copier mais je veux pouvoir
  // modifier") : même schéma openId/draft que pour le script, appliqué à
  // la description (instagram_caption) — jusque-là copiable seulement.
  const [captionOpenId, setCaptionOpenId] = useState<string | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");
  // Variété du Studio (règle anti-stagnation, lib/studio-rotation.ts) : pas
  // toujours le même format ni le même pilier.
  const rotation = useMemo(
    () => checkRotation(scripts.map((s) => {
      const plan = s.platform === "youtube" ? cleanVideoPlan(s.video_plan) : null;
      return { ...s, structure: plan?.structure ?? null, hook_type: plan?.hookType ?? null };
    })),
    [scripts],
  );
  // Recherche multi-mots, tolérante aux accents et aux fautes de frappe.
  const [searchQuery, setSearchQuery] = useState("");
  function matchesSearch(script: CoachScript): boolean {
    return fuzzyMatchAny([script.title, script.content, script.hook, script.pillar], searchQuery);
  }

  // Trois filtres combinables avec la recherche : étape, plateforme, thème.
  const [statusFilter, setStatusFilter] = useState<ScriptStatus | "all">("all");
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
      setStatusFilter("all");
      setPlatformFilter("all");
      setThemeFilter("all");
    }
  }
  useEffect(() => {
    if (!focusScriptId) return;
    const t = setTimeout(() => {
      document.getElementById(`script-${focusScriptId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    return () => clearTimeout(t);
  }, [focusScriptId]);
  const toMake = useMemo(() => scripts.filter((s) => s.status !== "publie"), [scripts]);
  const trashed = useMemo(() => scripts.filter((s) => s.status === "publie"), [scripts]);
  const themes = useMemo(() => CONTENT_THEMES.filter((th) => toMake.some((s) => themeOf(s.pillar) === th.id)), [toMake]);
  const usedPlatforms = useMemo(() => Object.entries(PLATFORM_LABELS).filter(([id]) => toMake.some((s) => s.platform === id)), [toMake]);
  function matchesFilters(script: CoachScript): boolean {
    if (statusFilter !== "all" && script.status !== statusFilter) return false;
    if (platformFilter !== "all" && script.platform !== platformFilter) return false;
    if (themeFilter !== "all" && themeOf(script.pillar) !== themeFilter) return false;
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
    if (openId === id) setOpenId(null);
    setDeleteTarget(null);
    setDeleteDetail("");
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
  const [deleteDetail, setDeleteDetail] = useState("");
  const [showDeleteDetailInput, setShowDeleteDetailInput] = useState(false);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 14 }}>
        <button
          type="button"
          onClick={startFilmingQueue}
          disabled={filmableScripts.length === 0}
          style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            background: "rgba(var(--ep-accent-rgb),0.15)", color: "var(--ep-accent)", padding: "8px 14px",
            borderRadius: 999, fontWeight: 800, fontSize: 12,
            border: "1px solid rgba(var(--ep-accent-rgb),0.4)", cursor: filmableScripts.length === 0 ? "default" : "pointer",
            opacity: filmableScripts.length === 0 ? 0.4 : 1,
          }}
        >
          <Camera size={14} />{" "}{tr("Tourner")}{filmableScripts.length > 0 ? ` (${filmableScripts.length})` : ""}
        </button>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            background: "var(--ep-accent)", color: "var(--ep-on-accent)", padding: "8px 14px",
            borderRadius: 999, fontWeight: 800, fontSize: 12, border: "none", cursor: "pointer",
          }}
        >
          <Plus size={14} />{" "}{tr("Nouveau script")}
        </button>
      </div>

      {sessionDone && (() => {
        // Compté sur l'état réel des scripts : un enregistrement qui échoue
        // remet le script « à tourner », le récap ne doit pas le compter.
        const shot = scripts.filter((x) => sessionDone.ids.includes(x.id) && x.status === "tourne").length;
        return (
        <div role="status" className="ep-card" style={{ padding: "12px 14px", marginBottom: 12, display: "flex", alignItems: "center", gap: 10, border: "1px solid rgba(var(--ep-ok-rgb),0.4)" }}>
          <Clapperboard size={16} style={{ color: "var(--ep-ok)", flexShrink: 0 }} />
          <p style={{ margin: 0, flex: 1, fontSize: 13, fontWeight: 800 }}>
            {tr("Session terminée")} : {shot} / {sessionDone.ids.length} {tr("script(s) tourné(s)")}.
            {shot > 0 && <span style={{ fontWeight: 600, color: "rgba(var(--ep-ink-rgb),0.6)" }}> {tr("Ils t'attendent dans « Tourné » pour le montage.")}</span>}
          </p>
          <button type="button" onClick={() => setSessionDone(null)} aria-label={tr("Fermer")} style={{ background: "none", border: "none", color: "rgba(var(--ep-ink-rgb),0.5)", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>×</button>
        </div>
        );
      })()}

      {showForm && (
        <div className="ep-card" style={{ padding: 16, marginBottom: 16 }}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={tr("Titre du script")}
            aria-label={tr("Titre du script")}
            style={inputStyle}
            autoFocus
          />
          <p style={{ margin: "14px 0 6px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "rgba(var(--ep-ink-rgb),0.4)" }}>
            {tr("Format du contenu")}
          </p>
          <ContentFormatPicker value={newContentFormat} onChange={setNewContentFormat} formats={formatsForPlatform(newPlatform)} />
          <div style={{ marginTop: 10 }}>
            <FormatGuide formatId={newContentFormat} platform={newPlatform} reelTitle={title} />
          </div>
          <p style={{ margin: "14px 0 6px", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "rgba(var(--ep-ink-rgb),0.4)" }}>
            {tr("Durée et plateforme")}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(["court", "long"] as ScriptFormat[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormat(f)}
                style={{
                  fontSize: 11.5, fontWeight: 700, padding: "7px 14px", borderRadius: 999, cursor: "pointer",
                  border: format === f ? "1px solid var(--ep-accent)" : "1px solid rgba(var(--ep-ink-rgb),0.15)",
                  background: format === f ? "rgba(var(--ep-accent-rgb),0.16)" : "rgba(var(--ep-shade-rgb),0.25)",
                  color: format === f ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.55)",
                }}
              >
                {f === "court" ? tr("Court") : tr("Long")}
              </button>
            ))}
            <Select
              value={newPlatform}
              onChange={(e) => {
                setNewPlatform(e.target.value);
                setNewContentFormat((cur) => defaultFormatFor(e.target.value, cur));
              }}
              aria-label={tr("Plateforme du script")}
              style={{ ...inputStyle, width: "auto", padding: "7px 10px" }}
            >
              {(platformOptions.length ? platformOptions : Object.entries(PLATFORM_LABELS)).map(([id, { label }]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </Select>
          </div>
          {error && <p style={{ color: "#fb7185", fontSize: 12, marginTop: 8 }}>{tr(error)}</p>}
          <button
            type="button"
            onClick={submitNew}
            disabled={isPending}
            style={{
              marginTop: 10, background: "var(--ep-accent)", color: "var(--ep-on-accent)", padding: "9px 18px",
              borderRadius: "var(--radius-lg)", fontWeight: 800, fontSize: 12.5, border: "none",
              cursor: "pointer", opacity: isPending ? 0.6 : 1,
            }}
          >
            {isPending ? "..." : tr("Créer")}
          </button>
        </div>
      )}

      {scripts.length === 0 ? (
        <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl py-16 text-center">
          <FileText size={22} className="text-(--ep-ink)/15 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-(--ep-ink)/35">{tr("Aucun script pour l'instant. Pioche un prompt ou un hook dans les onglets à côté pour démarrer.")}</p>
        </div>
      ) : (
        <>
          <div style={{ position: "relative", marginBottom: 10 }}>
            <Search size={14} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "rgba(var(--ep-ink-rgb),0.3)" }} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr("Rechercher un script")}
              aria-label={tr("Rechercher un script")}
              style={{ ...inputStyle, paddingLeft: 34 }}
            />
          </div>

          <div role="group" aria-label={tr("Étape")} style={{ display: "flex", gap: 2, padding: 3, borderRadius: 14, background: "rgba(var(--ep-ink-rgb),0.06)", marginBottom: 10 }}>
            {([["all", "Tout"], ["a_tourner", "À tourner"], ["tourne", "Tourné"]] as const).map(([id, label]) => {
              const on = statusFilter === id;
              const n = id === "all" ? toMake.length : toMake.filter((s) => s.status === id).length;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setStatusFilter(id)}
                  style={{
                    flex: 1, minHeight: 40, borderRadius: 11, border: "none", cursor: "pointer", fontSize: 13.5, fontWeight: on ? 800 : 600, whiteSpace: "nowrap",
                    background: on ? "var(--ep-s2)" : "transparent", color: on ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.55)",
                    boxShadow: on ? "0 1px 4px rgba(0,0,0,0.25)" : "none",
                  }}
                >
                  {tr(label)} <span style={{ fontWeight: 600, opacity: 0.6, fontVariantNumeric: "tabular-nums" }}>{n}</span>
                </button>
              );
            })}
          </div>
          {(usedPlatforms.length > 1 || themes.length > 1) && (
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              {usedPlatforms.length > 1 && (
                <Select value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)} title={tr("Plateforme")} aria-label={tr("Filtrer par plateforme")} style={selectStyle}>
                  <option value="all">{tr("Toutes plateformes")}</option>
                  {usedPlatforms.map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
                </Select>
              )}
              {themes.length > 1 && (
                <Select value={themeFilter} onChange={(e) => setThemeFilter(e.target.value)} title={tr("Thème")} aria-label={tr("Filtrer par thème")} style={selectStyle}>
                  <option value="all">{tr("Tous les thèmes")}</option>
                  {themes.map((th) => <option key={th.id} value={th.id}>{tr(th.label)}</option>)}
                </Select>
              )}
            </div>
          )}

          {activeScripts.length === 0 ? (
            <p style={{ margin: 0, padding: "36px 12px", textAlign: "center", fontSize: 14, color: "rgba(var(--ep-ink-rgb),0.5)" }}>
              {searchQuery.trim() || statusFilter !== "all" || platformFilter !== "all" || themeFilter !== "all" ? tr("Aucun script ne correspond.") : tr("Tout est posté, rien en attente.")}
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{activeScripts.map(renderScript)}</div>
          )}
          <ScriptTrash items={trashed} onRestore={(s) => reopen(s.id)} />
          {/* Variété sous la liste (2026-11-15, « trop de scroll
              pour l'essentiel ») : les scripts d'abord. */}
          <div style={{ marginTop: 16 }}>
          {rotation.length > 0 && (
            <FoldCard
              title={tr("Variété")}
              summary={rotation.some((c) => !c.ok)
                ? `${rotation.filter((c) => !c.ok).length} ${tr("point à corriger")}`
                : tr("Tout est varié")}
              warn={rotation.some((c) => !c.ok)}
              defaultOpen={false}
            >
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                {rotation.map((c) => (
                  <li key={c.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, lineHeight: 1.45, color: c.ok ? "rgba(var(--ep-ink-rgb),0.55)" : "var(--ep-ink)" }}>
                    <span aria-hidden style={{ color: c.ok ? "var(--ep-ok)" : "var(--ep-warn)", fontWeight: 900, flexShrink: 0 }}>{c.ok ? "✓" : "!"}</span>
                    <span>{tr(c.text)}</span>
                  </li>
                ))}
              </ul>
            </FoldCard>
          )}
          </div>
        </>
      )}
      {deleteTarget && (
        <div className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="absolute inset-0 bg-(--ep-shade)/75 backdrop-blur-sm"
            onClick={() => setDeleteTarget(null)}
          />
          <div className="relative w-full sm:max-w-sm bg-(--ep-s2) border border-(--ep-line)/40 rounded-t-2xl sm:rounded-2xl z-10 p-5">
            <p style={{ fontSize: 13.5, color: "var(--ep-strong)", lineHeight: 1.5, marginBottom: 4 }}>
              {tr("Supprimer «")}{" "}{deleteTarget.title} » ?
            </p>
            <p style={{ fontSize: 11.5, color: "rgba(var(--ep-ink-rgb),0.4)", marginBottom: 16 }}>
              {tr("Pourquoi ce script ne sert plus ? Ça aide à repérer les piliers/angles qui marchent le moins.")}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button
                type="button"
                onClick={() => remove(deleteTarget.id, "info_fausse")}
                style={{ textAlign: "left", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(var(--ep-ink-rgb),0.15)", background: "rgba(var(--ep-shade-rgb),0.25)", color: "var(--ep-ink)", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
              >
                {tr("Information fausse ou dépassée")}
              </button>
              <button
                type="button"
                onClick={() => remove(deleteTarget.id, "sujet_nul")}
                style={{ textAlign: "left", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(var(--ep-ink-rgb),0.15)", background: "rgba(var(--ep-shade-rgb),0.25)", color: "var(--ep-ink)", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
              >
                {tr("Sujet qui n'intéresse pas / angle raté")}
              </button>
              {!showDeleteDetailInput ? (
                <button
                  type="button"
                  onClick={() => setShowDeleteDetailInput(true)}
                  style={{ textAlign: "left", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(var(--ep-ink-rgb),0.15)", background: "rgba(var(--ep-shade-rgb),0.25)", color: "var(--ep-ink)", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
                >
                  {tr("Autre raison")}
                </button>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <textarea
                    value={deleteDetail}
                    onChange={(e) => setDeleteDetail(e.target.value)}
                    placeholder={tr("Précise en une phrase (optionnel)")}
                    aria-label={tr("Autre raison")}
                    rows={2}
                    style={{ ...inputStyle, resize: "none" }}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => remove(deleteTarget.id, "autre", deleteDetail)}
                    style={{ padding: "10px 12px", borderRadius: 10, border: "none", background: "var(--ep-accent)", color: "var(--ep-on-accent)", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}
                  >
                    {tr("Confirmer la suppression")}
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                style={{ textAlign: "center", padding: "8px 12px", background: "none", border: "none", color: "rgba(var(--ep-ink-rgb),0.4)", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
              >
                {tr("Annuler")}
              </button>
            </div>
          </div>
        </div>
      )}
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

  function renderScript(script: CoachScript) {
    const statusInfo = STATUS_LABELS[script.status] ?? STATUS_LABELS.a_tourner;
    const duration = formatDuration(script.duration_seconds);
    const platformInfo = PLATFORM_LABELS[script.platform] ?? null;
    // Retour direct 2026-09-11 : combien de jours dans l'étape actuelle,
    // affiché seulement passé le seuil de retard (STALE_DAYS) — sous ce
    // seuil c'est un délai normal, pas la peine de le signaler.
    const stageDays = daysInStage(script);
    const threshold = script.status === "a_tourner" ? staleDaysFor(script.platform) : STALE_DAYS[script.status];
    const isStale = stageDays >= threshold;
    const isVeryStale = stageDays >= threshold * 2;
    const urgency =
      script.status === "a_tourner" && script.platform === "reel"
        ? seasonLabel(daysLeftToFilm(script.title, new Date(now), script.content))
        : null;
    // Cartes compactes par défaut (retour direct 2026-10-07 : la liste était
    // interminable, chaque carte affichant le script entier). Ouverte : la
    // carte cliquée, celle en cours d'édition, ou celle ciblée par un lien.
    const theme = themeLabel(themeOf(script.pillar));
    const written = isNotFilmed(script) && script.status === "a_tourner";
    // Le titre est la première phrase dite : l'extrait reprend juste après.
    const spoken = (script.content ?? "").replace(/\s+/g, " ").trim();
    const excerpt = (spoken.toLowerCase().startsWith(script.title.toLowerCase()) ? spoken.slice(script.title.length).replace(/^[\s.!?…:,]+/, "") : spoken).slice(0, 180) || tr("Script vide");
    const isExpanded = expandedId === script.id || openId === script.id || script.id === focusScriptId;
    return (
            <div
              key={script.id}
              id={`script-${script.id}`}
              className="ep-card"
              style={{
                padding: 16,
                scrollMarginTop: 80,
                ...(script.id === focusScriptId
                  ? { borderColor: "rgba(var(--ep-accent-rgb),0.7)", boxShadow: "0 0 0 1px rgba(var(--ep-accent-rgb),0.45), 0 0 28px rgba(var(--ep-accent-rgb),0.22)" }
                  : null),
              }}
            >
              {/* Le titre d'abord, sur toute la largeur ; le reste en une ligne. */}
              <button
                type="button"
                onClick={() => toggleExpanded(script.id)}
                aria-expanded={isExpanded}
                style={{ display: "block", width: "100%", margin: 0, padding: 0, background: "none", border: "none", cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}
              >
                <span style={{ display: "block", fontSize: 16.5, lineHeight: 1.3, fontWeight: 800, letterSpacing: "-0.01em", color: "var(--ep-ink)" }}>{script.title}</span>
                <span style={{ display: "block", marginTop: 5, fontSize: 13, lineHeight: 1.45, color: "rgba(var(--ep-ink-rgb),0.55)" }}>
                  <span style={{ color: statusInfo.color, fontWeight: 700 }}>{isNotFilmed(script) && script.status === "a_tourner" ? tr("À poster") : tr(statusInfo.label)}</span>
                  {` · ${platformInfo?.label ?? script.platform}`}{duration ? ` · ${duration}` : ""}{theme ? ` · ${tr(theme)}` : ""}
                  {urgency && <span style={{ color: "var(--ep-accent-hi2)", fontWeight: 700 }}> · {tr(urgency)}</span>}
                  {isStale && <span style={{ color: isVeryStale ? "var(--ep-bad)" : "var(--ep-yellow)", fontWeight: 700 }}> · {script.status === "a_tourner" ? tr("À corriger") : tr("En attente")} {Math.floor(stageDays)} {tr("j")}</span>}
                </span>
                {!isExpanded && excerpt && (
                  <span style={{ marginTop: 8, fontSize: 14, lineHeight: 1.5, color: "rgba(var(--ep-ink-rgb),0.72)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{excerpt}</span>
                )}
              </button>

              {isExpanded ? (
                <>
              {/* Format de contenu modifiable, et mode tournage pour ce
                  script (texte en grand, plans B-roll à cocher, rôle A/B). */}
              <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <label style={{ display: "inline-flex", alignItems: "center" }}>
                  <Select
                    value={getContentFormat(script.content_format).id}
                    onChange={(e) => changeContentFormat(script.id, e.target.value)}
                    aria-label={tr("Format du contenu")}
                    style={{ ...selectStyle, width: "auto", maxWidth: 200 }}
                  >
                    {(() => {
                      // Formats permis pour la plateforme du script, plus
                      // son format actuel s'il n'y est plus (anciens scripts).
                      const list = formatsForPlatform(script.platform);
                      const cur = getContentFormat(script.content_format);
                      return (list.some((f) => f.id === cur.id) ? list : [cur, ...list]).map((f) => (
                        <option key={f.id} value={f.id}>{tr(f.label)}</option>
                      ));
                    })()}
                  </Select>
                </label>
                {!isNotFilmed(script) && script.status !== "publie" && !!script.content && (
                  <button
                    type="button"
                    onClick={() => { setSession(null); setShootingId(script.id); }}
                    style={{
                      marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 6,
                      padding: "7px 12px", borderRadius: 999, fontSize: 11.5, fontWeight: 800, cursor: "pointer",
                      border: "1px solid rgba(var(--ep-accent-rgb),0.45)", background: "rgba(var(--ep-accent-rgb),0.12)", color: "var(--ep-ink)",
                    }}
                  >
                    <Camera size={13} /> {tr("Mode tournage")}
                  </button>
                )}
              </div>
              {/* Deux versions (25/11) : Script mot pour mot ou Points clés,
                  plus un brouillon avec les dernières notes. */}
              <ScriptVersionToggle
                mode={versionMode[script.id] ?? "script"}
                onMode={(m) => setVersionMode((cur) => ({ ...cur, [script.id]: m }))}
                draftOpen={draftOpenId === script.id}
                onDraft={() => setDraftOpenId((cur) => (cur === script.id ? null : script.id))}
                hasBullets={!!script.bullets}
                hasDraft={!!script.draft}
              />
              {draftOpenId === script.id && (
                <DraftPanel
                  scriptId={script.id}
                  draft={script.draft ?? null}
                  onSaved={(d) => setScripts((list) => list.map((x) => (x.id === script.id ? { ...x, draft: d } : x)))}
                />
              )}
              {(versionMode[script.id] ?? "script") === "points" ? (
                <BulletsPanel
                  scriptId={script.id}
                  bullets={script.bullets ?? null}
                  onSaved={(b) => setScripts((list) => list.map((x) => (x.id === script.id ? { ...x, bullets: b } : x)))}
                />
              ) : (
              <>
              {/* Script mot pour mot — retour direct 2026-09-02 : "le script
                  que je dois lire mot pour mot y'a pas encore" — c'était déjà
                  là en base, mais noyé sous la description Instagram et
                  tronqué à 80px sans le moindre libellé. Maintenant en
                  premier, en entier, clairement identifié. */}
              <div style={{ marginTop: 10, background: "rgba(var(--ep-ink-rgb),0.06)", border: "1px solid rgba(var(--ep-accent-rgb),0.2)", borderRadius: 10, padding: "10px 12px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <span />
                  {script.content && (
                    <div style={{ display: "flex", gap: 6 }}>
                      <CopyButton text={script.content} />
                    </div>
                  )}
                </div>
                {openId === script.id ? (
                  <div>
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      rows={8}
                      aria-label={tr("Contenu du script")}
                      style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }}
                      autoFocus
                    />
                    {(() => {
                      const f = getContentFormat(script.content_format);
                      if (f.shape === "texte") return null;
                      const recognized = draft.trim() ? parseScript(f.id, draft).shape !== "texte" : false;
                      return (
                        <div style={{ marginTop: 6, display: "flex", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
                          <p style={{ margin: 0, flex: 1, minWidth: 180, fontSize: 11, lineHeight: 1.45, color: recognized ? "var(--ep-ok)" : "rgba(var(--ep-ink-rgb),0.5)" }}>
                            {recognized ? `${tr("Forme reconnue")} : ` : `${tr("Forme attendue")} : `}{tr(f.shapeHint)}
                          </p>
                          {!draft.includes(f.template.split("\n")[0]) && (
                            <button
                              type="button"
                              onClick={() => setDraft((d) => (d.trim() ? `${d.trimEnd()}\n\n${f.template}` : f.template))}
                              style={{ fontSize: 11, fontWeight: 800, color: "var(--ep-accent)", background: "none", border: "1px dashed rgba(var(--ep-accent-rgb),0.4)", borderRadius: 8, padding: "5px 9px", cursor: "pointer" }}
                            >
                              {tr("Insérer le modèle")}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                      <button
                        type="button"
                        onClick={() => saveContent(script.id)}
                        style={{
                          background: "var(--ep-accent)", color: "var(--ep-on-accent)", padding: "9px 18px", borderRadius: "var(--radius-lg)",
                          fontWeight: 800, fontSize: 12.5, border: "none", cursor: "pointer",
                        }}
                      >
                        {tr("Enregistrer")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenId(null)}
                        style={{
                          background: "transparent", color: "rgba(var(--ep-ink-rgb),0.5)", padding: "9px 18px",
                          borderRadius: "var(--radius-lg)", fontWeight: 700, fontSize: 12.5,
                          border: "1px solid rgba(var(--ep-ink-rgb),0.15)", cursor: "pointer",
                        }}
                      >
                        {tr("Annuler")}
                      </button>
                    </div>
                  </div>
                ) : (
                  // Retour direct 2026-09-18 : "un espace réduit, genre 1/3
                  // de l'écran pour ceux qui sont longs mais pas plus, et
                  // que ça défile dans le rectangle, pas tout l'onglet" —
                  // hauteur plafonnée avec défilement interne au lieu d'un
                  // bloc qui grandissait sans limite et allongeait toute la
                  // page pour un script long.
                  // Affichage adapté au format (2026-10-21) : bulles A/B,
                  // tableau B-roll, grille de tier list... texte brut si la
                  // forme n'est pas suivie. Un clic ouvre toujours l'édition.
                  <div
                    onClick={() => {
                      setOpenId(script.id);
                      setDraft(script.content ?? "");
                    }}
                    style={{ cursor: "text", maxHeight: "33vh", overflowY: "auto" }}
                  >
                    {script.content
                      ? <ScriptBody formatId={script.content_format} content={script.content} />
                      : <p style={{ margin: 0, fontSize: 13, color: "rgba(var(--ep-ink-rgb),0.25)" }}>{tr("Vide, clique pour écrire.")}</p>}
                  </div>
                )}
              </div>

              </>
              )}

              {script.hook_variants && script.hook_variants.length > 0 && (
                <details style={{ marginTop: 10 }}>
                  <summary style={{ cursor: "pointer", fontSize: 11.5, fontWeight: 800, color: "rgba(var(--ep-ink-rgb),0.5)" }}>
                    {tr("Variantes d'accroche (reels d'essai)")} ({script.hook_variants.length})
                  </summary>
                  <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 6 }}>
                    {script.hook_variants.map((h, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                        <p style={{ margin: 0, flex: 1, fontSize: 12.5, color: "rgba(var(--ep-ink-rgb),0.75)" }}>{h}</p>
                        <CopyButton text={h} />
                      </div>
                    ))}
                  </div>
                </details>
              )}


              {/* Signal réel (retour direct 2026-09-17, inspiré du SaaS
                  "Insider" cité par le coach) : contrairement aux vues/likes
                  au-dessus (saisis à la main, purement déclaratifs), ce
                  chiffre vient de vraies captures dans la table `leads`,
                  résolues depuis le numéro de leadmagnet cité en CTA. Jamais
                  "généré par CE script" dans le libellé : plusieurs scripts
                  différents peuvent citer le même numéro à des dates
                  différentes (voir lib/content-leads-tracking.ts). */}
              {realLeadsByScriptId[script.id] && (
                <p style={{ margin: "6px 0 0", fontSize: 11, fontWeight: 700, color: "var(--ep-yellow)" }}>
                  📩 {realLeadsByScriptId[script.id].total}{" "}{tr("lead")}{realLeadsByScriptId[script.id].total > 1 ? "s" : ""}{" "}{tr("captés sur ce numéro")}
                  {realLeadsByScriptId[script.id].last30Days > 0 && ` (${realLeadsByScriptId[script.id].last30Days} sur les 30 derniers jours)`}
                </p>
              )}

              {/* Lien du guide, nu et lisible (retour direct 2026-09-30 :
                  plus de paramètres « à rallonge »). La plateforme d'origine
                  reste détectée par le referrer (lib/lead-origin.ts) ; les
                  leads arrivés par d'anciens liens suivis restent comptés. */}
              {leadTracking?.slugByScriptId[script.id] && (() => {
                const link = `${TRACKED_LINK_BASE}/ressources/${encodeURIComponent(leadTracking.slugByScriptId[script.id])}`;
                const tracked = leadTracking.trackedByScriptId[script.id];
                return (
                  <div style={{ marginTop: 8, background: "rgba(var(--ep-shade-rgb),0.3)", border: "1px solid rgba(var(--ep-yellow-rgb),0.18)", borderRadius: 10, padding: "8px 10px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <span style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--ep-yellow)" }}>
                          {tr("Lien du guide")}
                        </span>
                        <p style={{ margin: "2px 0 0", fontSize: 11, color: "rgba(var(--ep-ink-rgb),0.6)" }}>
                          {tracked
                            ? `${tracked.total} lead${tracked.total > 1 ? "s" : ""} arrivé${tracked.total > 1 ? "s" : ""} par ce lien${tracked.last30Days > 0 ? ` (${tracked.last30Days} sur 30 jours)` : ""}`
                            : tr("À coller en description ou en bio. La plateforme d'origine de chaque lead est détectée toute seule.")}
                        </p>
                      </div>
                      <CopyButton text={link} />
                    </div>
                    <p style={{ margin: "4px 0 0", fontSize: 10, color: "rgba(var(--ep-ink-rgb),0.3)", overflowWrap: "anywhere" }}>{link}</p>
                  </div>
                );
              })()}

              {/* Description à poster avec la vidéo — distincte du script
                  parlé ci-dessus. Même colonne "instagram_caption" réutilisée
                  pour toute plateforme (YouTube inclus) : le libellé
                  s'adapte, la donnée reste une seule colonne texte libre.
                  Retour direct 2026-09-18 : sur LinkedIn/Threads (contenu
                  écrit), il n'y a rien à décrire en plus du texte du post
                  lui-même, ce bloc entier n'a pas de sens et n'apparaît
                  plus pour ces deux plateformes. */}
              {!WRITTEN_PLATFORMS.has(script.platform) && (script.instagram_caption || captionOpenId === script.id) && (
                <div style={{ marginTop: 10, background: "rgba(var(--ep-shade-rgb),0.3)", border: "1px solid rgba(var(--ep-info-rgb),0.15)", borderRadius: 10, padding: "10px 12px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--ep-info)" }}>
                      {tr("Description")}{" "}{platformInfo?.label ?? ""}
                    </span>
                    {script.instagram_caption && <CopyButton text={script.instagram_caption} />}
                  </div>
                  {captionOpenId === script.id ? (
                    <div>
                      <textarea
                        value={captionDraft}
                        onChange={(e) => setCaptionDraft(e.target.value)}
                        rows={8}
                        aria-label={tr("Description du script")}
                        style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }}
                        autoFocus
                      />
                      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                        <button
                          type="button"
                          onClick={() => saveCaption(script.id)}
                          style={{
                            background: "var(--ep-info)", color: "#000", padding: "9px 18px", borderRadius: "var(--radius-lg)",
                            fontWeight: 800, fontSize: 12.5, border: "none", cursor: "pointer",
                          }}
                        >
                          {tr("Enregistrer")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCaptionOpenId(null)}
                          style={{
                            background: "transparent", color: "rgba(var(--ep-ink-rgb),0.5)", padding: "9px 18px",
                            borderRadius: "var(--radius-lg)", fontWeight: 700, fontSize: 12.5,
                            border: "1px solid rgba(var(--ep-ink-rgb),0.15)", cursor: "pointer",
                          }}
                        >
                          {tr("Annuler")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    // Retour direct 2026-09-18 : "les description ça sert
                    // à rien que j'aie une vue dessus, fait apparaître
                    // seulement 1 ligne c'est suffisant" — juste de quoi
                    // confirmer qu'elle existe, pas la relire en entier ici
                    // (clique pour l'ouvrir en entier si besoin, inchangé).
                    <p
                      onClick={() => {
                        setCaptionOpenId(script.id);
                        setCaptionDraft(script.instagram_caption ?? "");
                      }}
                      style={{
                        margin: 0, fontSize: 11.5, color: "rgba(var(--ep-ink-rgb),0.6)", lineHeight: 1.5, cursor: "text",
                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                      }}
                    >
                      {script.instagram_caption}
                    </p>
                  )}
                </div>
              )}
              {!WRITTEN_PLATFORMS.has(script.platform) && !script.instagram_caption && captionOpenId !== script.id && (
                <button
                  type="button"
                  onClick={() => { setCaptionOpenId(script.id); setCaptionDraft(""); }}
                  style={{
                    marginTop: 10, fontSize: 11, fontWeight: 700, color: "var(--ep-info)", background: "none",
                    border: "1px dashed rgba(var(--ep-info-rgb),0.3)", borderRadius: 10, padding: "8px 12px", cursor: "pointer", width: "100%",
                  }}
                >
                  {tr("+ Ajouter une description")}{" "}{platformInfo?.label ?? ""}
                </button>
              )}

              {script.platform === "youtube" && (
                <YoutubeStudio
                  script={script}
                  onPatch={(patch) => setScripts((prev) => prev.map((x) => (x.id === script.id ? { ...x, ...patch } : x)))}
                />
              )}

                </>
              ) : null}
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
                <button
                  type="button"
                  onClick={() => cycleStatus(script.id, written ? "tourne" : script.status)}
                  className="ep-press"
                  style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, padding: "0 16px", borderRadius: 14, border: "none", cursor: "pointer", fontSize: 14, fontWeight: 800, background: "rgba(var(--ep-ink-rgb),0.1)", color: "var(--ep-ink)" }}
                >
                  {written || script.status === "tourne" ? <Send size={16} aria-hidden /> : <Check size={17} strokeWidth={2.6} aria-hidden />} {tr(written ? STATUS_ACTIONS.tourne : STATUS_ACTIONS[script.status])}
                </button>
                {isExpanded && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget({ id: script.id, title: script.title });
                      setDeleteDetail("");
                      setShowDeleteDetailInput(false);
                    }}
                    aria-label={tr("Supprimer")}
                    style={{ width: 44, height: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", color: "rgba(var(--ep-ink-rgb),0.5)" }}
                  >
                    <Trash2 size={18} />
                  </button>
                )}
                {script.id !== focusScriptId && openId !== script.id && (
                  <button type="button" onClick={() => toggleExpanded(script.id)} style={{ marginLeft: "auto", minHeight: 44, padding: "0 4px 0 12px", background: "none", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, color: "rgba(var(--ep-ink-rgb),0.7)" }}>
                    {isExpanded ? tr("Réduire") : tr("Lire")}
                  </button>
                )}
              </div>
</div>
    );
  }
}

// ── Recherche générique pour les bibliothèques ──────────────────────────

function FoldCard({ title, summary, warn, defaultOpen, children }: { title: string; summary: string; warn?: boolean; defaultOpen: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="ep-card" style={{ padding: open ? 14 : "10px 14px", marginBottom: 14 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", marginBottom: open ? 10 : 0 }}
      >
        <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "rgba(var(--ep-ink-rgb),0.4)" }}>{title}</span>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: warn ? "var(--ep-warn)" : "rgba(var(--ep-ink-rgb),0.55)" }}>
          {summary} {open ? "▾" : "▸"}
        </span>
      </button>
      {open && children}
    </div>
  );
}

function LibrarySearch({ query, onChange, placeholder }: { query: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div style={{ position: "relative", marginBottom: 14 }}>
      <Search size={13} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "rgba(var(--ep-ink-rgb),0.3)" }} />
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

function PromptLibrary({ canvas }: { canvas: BusinessCanvas | null }) {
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
          <p style={{ margin: 0, fontSize: 11.5, color: "rgba(var(--ep-ink-rgb),0.55)", lineHeight: 1.5, flex: 1 }}>
            {tr("Remplis ton")}{" "}
            <Link href="/dashboard/coach/business" style={{ color: "var(--ep-accent)", fontWeight: 700, textDecoration: "underline" }}>
              {tr("Business Model Canvas")}
            </Link>{" "}
            {tr("(au moins ta clientèle cible et ta proposition de valeur) pour que ces prompts se personnalisent automatiquement à ta situation au lieu de rester génériques.")}
          </p>
        </div>
      )}
      <FormatScriptGenerator context={context} />
      <p style={{ margin: "0 0 12px", fontSize: 11.5, color: "rgba(var(--ep-ink-rgb),0.5)", lineHeight: 1.5 }}>
        {tr("Chaque prompt copié emporte aussi les règles d'écriture du dictionnaire (mots à utiliser, mots interdits, appel à l'action selon la plateforme) : Claude écrit avec le vocabulaire des créateurs de ta niche, pas avec le sien.")}
      </p>
      <LibrarySearch query={query} onChange={setQuery} placeholder={tr("Chercher un prompt...")} />
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {filtered.map((p, i) => (
          <div key={i} className="ep-card" style={{ padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", padding: "3px 8px", borderRadius: 999, background: "rgba(var(--ep-accent-rgb),0.15)", color: "var(--ep-accent)" }}>
                {p.category}
              </span>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: "var(--ep-ink)", flex: 1 }}>{p.title}</p>
              <CopyButton text={(context ?? "") + VOCABULARY_PROMPT_BLOCK + "\n\n---\n\n" + p.prompt} />
            </div>
            <p style={{ margin: 0, fontSize: 12, color: "rgba(var(--ep-ink-rgb),0.5)", lineHeight: 1.6 }}>{p.prompt}</p>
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
        <p style={{ margin: 0, fontSize: 13.5, fontWeight: 800, color: "var(--ep-ink)", flex: 1 }}>{tr("Script par format")}</p>
        <CopyButton text={prompt} />
      </div>
      <p style={{ margin: "0 0 10px", fontSize: 11.5, color: "rgba(var(--ep-ink-rgb),0.5)", lineHeight: 1.5 }}>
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
              fontSize: 11, fontWeight: 700, padding: "6px 10px", borderRadius: 999, cursor: "pointer",
              border: duree === d ? "1px solid var(--ep-accent)" : "1px solid rgba(var(--ep-ink-rgb),0.15)",
              background: duree === d ? "rgba(var(--ep-accent-rgb),0.16)" : "rgba(var(--ep-shade-rgb),0.25)",
              color: duree === d ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.55)",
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
        style={{ marginTop: 10, display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 11, fontWeight: 800, color: "rgba(var(--ep-ink-rgb),0.5)" }}
      >
        {showPrompt ? tr("Masquer le prompt") : tr("Voir le prompt")}
        <ChevronDown size={12} style={{ transform: showPrompt ? "rotate(180deg)" : "none", transition: "transform 160ms ease" }} />
      </button>
      {showPrompt && (
        <p style={{ margin: "8px 0 0", fontSize: 11.5, color: "rgba(var(--ep-ink-rgb),0.55)", lineHeight: 1.55, whiteSpace: "pre-wrap", maxHeight: "40vh", overflowY: "auto" }}>{prompt}</p>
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
              flexShrink: 0, fontSize: 12, fontWeight: 800, padding: "7px 12px", borderRadius: 999, cursor: "pointer", whiteSpace: "nowrap",
              border: g.name === current?.name ? "1px solid var(--ep-accent)" : "1px solid rgba(var(--ep-ink-rgb),0.12)",
              background: g.name === current?.name ? "rgba(var(--ep-accent-rgb),0.16)" : "transparent",
              color: g.name === current?.name ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.55)",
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
            {copied === t ? <Check size={14} style={{ color: "var(--ep-ok)", flexShrink: 0 }} /> : <Copy size={13} style={{ color: "rgba(var(--ep-ink-rgb),0.3)", flexShrink: 0 }} />}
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

function HookLibrary() {
  const groups = useMemo(() => groupBy(HOOK_BANK, (h) => h.category, (h) => h.text), []);
  return <ChipGroups groups={groups} />;
}

function CTALibrary() {
  const groups = useMemo(() => groupBy(CTA_EXAMPLES, (c) => c.goal.split(" · ")[0], (c) => c.text), []);
  return <ChipGroups groups={groups} />;
}

// ── Fiches techniques de montage ───────────────────────────────────────────

// Montage (audit 2026-11-13) : chaque coach écrit son propre process, un par
// format de contenu. Les fiches de référence restent en exemples repliés.
function TechnicalLibrary({ initial }: { initial: Record<string, string> }) {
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
              flexShrink: 0, fontSize: 12, fontWeight: 800, padding: "7px 12px", borderRadius: 999, cursor: "pointer", whiteSpace: "nowrap",
              border: f.id === formatId ? "1px solid var(--ep-accent)" : "1px solid rgba(var(--ep-ink-rgb),0.12)",
              background: f.id === formatId ? "rgba(var(--ep-accent-rgb),0.16)" : "transparent",
              color: f.id === formatId ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.55)",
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
          style={{ padding: "9px 18px", borderRadius: "var(--radius-lg)", border: "none", fontWeight: 800, fontSize: 12.5, cursor: dirty ? "pointer" : "default", background: dirty ? "var(--ep-accent)" : "rgba(var(--ep-ink-rgb),0.07)", color: dirty ? "#fff" : "rgba(var(--ep-ink-rgb),0.35)" }}
        >
          {pending ? tr("Enregistrement...") : tr("Enregistrer")}
        </button>
        {err && <span style={{ fontSize: 12, color: "var(--ep-bad)" }}>{err}</span>}
      </div>
      <details style={{ marginTop: 18 }}>
        <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 800, color: "rgba(var(--ep-ink-rgb),0.5)" }}>{tr("Exemples")}</summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
          {TECHNICAL_SHEETS.map((sheet) => (
            <div key={sheet.title} className="ep-card" style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 800 }}>{sheet.title}</p>
                <button
                  type="button"
                  onClick={() => setTexts((p) => ({ ...p, [formatId]: [p[formatId]?.trimEnd(), sheet.steps.map((x, j) => `${j + 1}. ${x}`).join("\n")].filter(Boolean).join("\n\n") }))}
                  style={{ fontSize: 11, fontWeight: 800, color: "var(--ep-accent)", background: "none", border: "1px dashed rgba(var(--ep-accent-rgb),0.4)", borderRadius: 8, padding: "5px 9px", cursor: "pointer", flexShrink: 0 }}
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
