"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState, type ComponentProps } from "react";
import { MoreHorizontal, Search, Send, StickyNote, Type, Video, X } from "lucide-react";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import type { PicName } from "@/lib/pics";
import ClientVoiceCard from "@/components/coach/ClientVoiceCard";
import WeeklyLivedCard from "@/components/coach/WeeklyLivedCard";
import WrittenPosts from "@/components/coach/WrittenPosts";
import { isWrittenPlatform } from "@/lib/written-content";
import ContentTargetsCard from "@/components/coach/ContentTargetsCard";
import { CONTENT_TARGET_DEFS, progressByTarget, type ContentTargets, type ProductionTime } from "@/lib/content-targets";
import { Suspense } from "react";
import NotesApp from "@/components/notes/NotesApp";
import type { Note, NoteTag } from "@/lib/notes";
import MyScripts, { CTALibrary, HookLibrary, PromptLibrary, TechnicalLibrary } from "@/components/coach/IdeationScripts";
import SocialGenerator from "@/components/coach/SocialGenerator";
import type { CoachScript } from "@/lib/coach-ideation";
import type { BusinessCanvas } from "@/lib/coach-business-canvas";
import type { LeadTracking, SlugLeadCounts } from "@/lib/content-leads-tracking";

type Tab = "tourner" | "poster" | "posts" | "notes";
type Tool = "objectifs" | "semaine" | "questions" | "accroches" | "appels" | "montage" | "prompts" | "generateur";

// Plateformes écrites : source unique dans lib/written-content.ts.
const WRITTEN = { has: (p: string) => isWrittenPlatform(p) };

/** Ce qui reste à produire : les publiés sont dans la corbeille. */
const toMake = (list: CoachScript[]) => list.filter((s) => s.status !== "publie").length;

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "tourner", label: "À tourner", icon: Video },
  { id: "poster", label: "À poster", icon: Send },
  { id: "posts", label: "Posts", icon: Type },
  { id: "notes", label: "Notes", icon: StickyNote },
];

const TOOLS: { id: Tool; label: string; pic: PicName }[] = [
  { id: "objectifs", label: "Objectifs du jour", pic: "cible" },
  { id: "semaine", label: "Ma semaine", pic: "journal" },
  { id: "questions", label: "Questions des clientes", pic: "question" },
  { id: "accroches", label: "Débuts de reel", pic: "megaphone" },
  { id: "appels", label: "Fins de reel", pic: "fusee" },
  { id: "montage", label: "Montage", pic: "clap" },
  { id: "prompts", label: "Prompts", pic: "microscope" },
  { id: "generateur", label: "Générateur", pic: "machine" },
];

// Studio (refait le 24/12/2026, « beaucoup trop verbeux ») : une seule rangée
// d'onglets, une recherche, la liste. Tout le reste est derrière « Outils ».
export default function IdeationHub({
  notes,
  noteTags,
  initialScripts,
  canvas,
  realLeadsByScriptId,
  leadTracking,
  captionIntro,
  platforms,
  montageProcesses,
  initialTab,
  focusScriptId,
  publishedToday,
  contentTargets = {},
  productionTime = null,
  voice,
}: {
  /** Le bloc-notes unique de l'appli (table notes), affiché aussi ici. */
  notes: Note[];
  noteTags: NoteTag[];
  initialScripts: CoachScript[];
  canvas: BusinessCanvas | null;
  realLeadsByScriptId: Record<string, SlugLeadCounts>;
  leadTracking?: LeadTracking;
  captionIntro?: string | null;
  platforms?: string[];
  montageProcesses?: Record<string, string>;
  /** Onglet ouvert à l'arrivée (?onglet=, lien depuis la recherche globale). */
  initialTab?: string;
  focusScriptId?: string;
  /** Contenus publiés aujourd'hui, par plateforme (objectifs du jour). */
  publishedToday?: Record<string, number>;
  /** Objectifs du jour fixés par le coach. */
  contentTargets?: ContentTargets;
  productionTime?: ProductionTime | null;
  /** Ce que les clientes demandent (lib/client-voice.ts). */
  voice: ComponentProps<typeof ClientVoiceCard>;
}) {
  const tr = useT();
  // Posts écrits (stories et posts Insta, LinkedIn, Threads) à part : ils se copient et se postent,
  // ils ne se tournent pas.
  const writtenPosts = useMemo(() => initialScripts.filter((s) => WRITTEN.has(s.platform)), [initialScripts]);
  const videoScripts = useMemo(() => initialScripts.filter((s) => !WRITTEN.has(s.platform)), [initialScripts]);
  const tabFromLink = (): Tab => {
    // Anciens liens : « Idées » et « Inspirations » ont laissé la place aux notes.
    if (initialTab === "inspirations" || initialTab === "idees") return "notes";
    if (TABS.some((t) => t.id === initialTab)) return initialTab as Tab;
    return initialScripts.find((s) => s.id === focusScriptId)?.status === "tourne" ? "poster" : "tourner";
  };
  const [tab, setTab] = useState<Tab>(tabFromLink);
  const [tool, setTool] = useState<Tool | "menu" | null>(initialTab === "generateur" ? "generateur" : null);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const scriptTab = tab === "tourner" || tab === "poster";
  const [counts, setCounts] = useState({ a_tourner: videoScripts.filter((s) => s.status === "a_tourner").length, tourne: videoScripts.filter((s) => s.status === "tourne").length });
  // Nouvelle recherche alors qu'on est déjà sur Studio : même page, donc
  // l'état reste ; on suit le nouveau lien (ajustement pendant le rendu).
  const linkKey = `${initialTab ?? ""}|${focusScriptId ?? ""}`;
  const [seenLinkKey, setSeenLinkKey] = useState(linkKey);
  if (linkKey !== seenLinkKey) {
    setSeenLinkKey(linkKey);
    if (initialTab || focusScriptId) setTab(tabFromLink());
  }
  // Objectifs du jour : ce qui est prêt (à tourner, tourné ou à publier)
  // et ce qui est déjà publié, par type d'objectif.
  const doneToday = useMemo(() => progressByTarget(publishedToday ?? {}), [publishedToday]);
  const stock = useMemo(() => {
    const out: Record<string, number> = {};
    for (const d of CONTENT_TARGET_DEFS) {
      out[d.key] = initialScripts.filter((s) => d.platforms.includes(s.platform) && s.status !== "publie").length;
    }
    return out;
  }, [initialScripts]);
  // Types proposés : ceux des plateformes du coach (réglage « Mon appli »).
  const targetKeys = useMemo(() => {
    if (!platforms?.length) return CONTENT_TARGET_DEFS.map((d) => d.key);
    const setting: Record<string, string | null> = { reel: null, youtube: "youtube", story_insta: "instagram", post_insta: "instagram", linkedin: "linkedin", threads: "threads" };
    return CONTENT_TARGET_DEFS.map((d) => d.key).filter((k) => !setting[k] || platforms.includes(setting[k]!));
  }, [platforms]);

  const badge: Record<Tab, number> = { tourner: counts.a_tourner, poster: counts.tourne, posts: toMake(writtenPosts), notes: 0 };
  const current = TOOLS.find((x) => x.id === tool);
  return (
    <div>
      <h1 className="sr-only">{tr("Studio")}</h1>
      <div className="flex items-center gap-2" style={{ marginBottom: 12 }}>
        <div className="ep-seg flex-1 min-w-0" role="tablist" aria-label={tr("Studio")}>
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} aria-label={tr(label)} title={tr(label)} onClick={() => setTab(id)}>
              <Icon size={19} aria-hidden />{badge[id] > 0 && <small>{badge[id]}</small>}
            </button>
          ))}
        </div>
        {scriptTab && <button type="button" className="ep-round-btn" aria-pressed={searching} onClick={() => setSearching((v) => !v)} aria-label={tr("Rechercher un script")}>{searching ? <X size={20} aria-hidden /> : <Search size={20} aria-hidden />}</button>}
        <button type="button" className="ep-round-btn" onClick={() => setTool("menu")} aria-label={tr("Outils")}><MoreHorizontal size={22} aria-hidden /></button>
      </div>

      {/* Les espaces restent montés : un brouillon en cours ne se perd pas en changeant d'onglet. */}
      <div hidden={tab !== "tourner" && tab !== "poster"}>
        <MyScripts stage={tab === "poster" ? "tourne" : "a_tourner"} searching={searching} creating={creating} onCreateClose={() => setCreating(false)} onCounts={setCounts} initialScripts={videoScripts} focusScriptId={focusScriptId} realLeadsByScriptId={realLeadsByScriptId} leadTracking={leadTracking} captionIntro={captionIntro} platforms={platforms} />
      </div>
      <div hidden={tab !== "posts"}>
        <WrittenPosts initialPosts={writtenPosts} publishedToday={publishedToday} targets={contentTargets} platforms={platforms} />
      </div>
      <div hidden={tab !== "notes"}>
        {/* Un seul bloc-notes dans toute l'appli : le même que la page Notes. */}
        <Suspense>
          <NotesApp initialNotes={notes} tags={noteTags} canScript embedded />
        </Suspense>
      </div>

      {tool && (
        <Sheet key={tool} label={tr(current?.label ?? "Outils")} onClose={() => setTool(tool === "menu" ? null : "menu")}>
          <h2 className="ep-sheet-title" style={{ margin: "6px 52px 20px 0" }}>{tr(current?.label ?? "Outils")}</h2>
          {tool === "menu" && (
            <div className="ep-app-grid">
              <button type="button" onClick={() => { setTool(null); setTab("tourner"); setCreating(true); }} className="ep-app-cell"><Pic name="livre" size={64} /><span>{tr("Nouveau script")}</span></button>
              {TOOLS.map((x) => (
                <button key={x.id} type="button" onClick={() => setTool(x.id)} className="ep-app-cell"><Pic name={x.pic} size={64} /><span>{tr(x.label)}</span></button>
              ))}
            </div>
          )}
          {tool === "objectifs" && <ContentTargetsCard initialTargets={contentTargets} initialTime={productionTime} doneToday={doneToday} stock={stock} keys={targetKeys} />}
          {tool === "semaine" && <WeeklyLivedCard onDone={() => setTool(null)} />}
          {tool === "questions" && <ClientVoiceCard {...voice} />}
          {tool === "accroches" && <HookLibrary />}
          {tool === "appels" && <CTALibrary />}
          {tool === "montage" && <TechnicalLibrary initial={montageProcesses ?? {}} />}
          {tool === "prompts" && <PromptLibrary canvas={canvas} />}
          {tool === "generateur" && <SocialGenerator active />}
        </Sheet>
      )}
    </div>
  );
}
