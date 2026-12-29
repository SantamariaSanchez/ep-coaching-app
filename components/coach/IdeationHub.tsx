"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useCallback, useMemo, useState, type ComponentProps } from "react";
import { Ellipsis, LayoutList, NotebookPen, PenLine, Plus, Search, Tags, Trash2, X, type LucideIcon } from "lucide-react";
import { SwitchRow } from "@/components/settings/SettingsKit";
import Fab from "@/components/ui/Fab";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import type { PicName } from "@/lib/pics";
import ClientVoiceCard from "@/components/coach/ClientVoiceCard";
import WeeklyLivedCard from "@/components/coach/WeeklyLivedCard";
import WrittenPosts, { type PostStage } from "@/components/coach/WrittenPosts";
import StudioBin from "@/components/coach/StudioBin";
import { CatsSheet, useStudioCats } from "@/components/coach/StudioCats";
import type { StudioExtra, StudioPrefs } from "@/lib/studio-cats";
import type { BinItem } from "@/lib/script-bin";
import { WRITTEN_PLATFORMS, isWrittenPlatform } from "@/lib/written-content";
import ContentTargetsCard from "@/components/coach/ContentTargetsCard";
import { CONTENT_TARGET_DEFS, progressByTarget, type ContentTargets, type ProductionTime } from "@/lib/content-targets";
import { Suspense } from "react";
import NotesApp from "@/components/notes/NotesApp";
import type { Note, NoteTag } from "@/lib/notes";
import MyScripts, { countVideos, videoKind, type VideoStage, CTALibrary, HookLibrary, PromptLibrary, TechnicalLibrary } from "@/components/coach/IdeationScripts";
import SocialGenerator from "@/components/coach/SocialGenerator";
import type { CoachScript } from "@/lib/coach-ideation";
import type { BusinessCanvas } from "@/lib/coach-business-canvas";
import type { LeadTracking, SlugLeadCounts } from "@/lib/content-leads-tracking";

type Place = "reel" | "youtube" | "posts" | "notes";
type Tool = "objectifs" | "semaine" | "questions" | "accroches" | "appels" | "montage" | "prompts" | "generateur";

// Plateformes écrites : source unique dans lib/written-content.ts.
const WRITTEN = { has: (p: string) => isWrittenPlatform(p) };

const VIDEO_STAGES: { id: VideoStage; label: string }[] = [{ id: "a_tourner", label: "À tourner" }, { id: "tourne", label: "Tournés" }, { id: "publie", label: "Postés" }];
const POST_STAGES: { id: PostStage; label: string }[] = [{ id: "a_poster", label: "À poster" }, { id: "postes", label: "Postés" }];
const TOOLS: { id: Tool; label: string; pic: PicName }[] = [
  { id: "objectifs", label: "Objectifs du jour", pic: "cible" },
  { id: "semaine", label: "Ma semaine", pic: "journal" },
  { id: "questions", label: "Questions des clients", pic: "question" },
  { id: "accroches", label: "Débuts de reel", pic: "megaphone" },
  { id: "appels", label: "Fins de reel", pic: "fusee" },
  { id: "montage", label: "Montage", pic: "clap" },
  { id: "prompts", label: "Prompts", pic: "microscope" },
  { id: "generateur", label: "Générateur", pic: "machine" },
];

// Studio (29/12/2026). « Juste reel et YouTube, ça suffit » : 2 onglets, 3 étapes,
// la liste. Un seul bouton discret en haut à droite : chercher, ouvrir ses posts,
// ses notes, ses outils, et choisir ce qui reste affiché.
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
  studio: studioInitial,
  bin: binInitial,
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
  /** Catégories du coach et scripts rangés à la main (lib/studio-cats.ts). */
  studio: StudioPrefs;
  /** Ce qui a été supprimé (lib/script-bin.ts). */
  bin: BinItem[];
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
  const { prefs, change } = useStudioCats(studioInitial);
  const [bin, setBin] = useState(binInitial);
  const [seenBin, setSeenBin] = useState(binInitial);
  if (binInitial !== seenBin) {
    setSeenBin(binInitial);
    setBin(binInitial);
  }
  const onBin = useCallback((items: BinItem[], back?: boolean) => setBin((cur) => (back ? cur.filter((x) => !items.some((i) => i.id === x.id)) : [...items, ...cur])), []);

  // Un lien ouvre au bon endroit : la sorte du script visé, puis son étape.
  const fromLink = (): { place: Place; video: VideoStage; post: PostStage } => {
    const s = initialScripts.find((x) => x.id === focusScriptId);
    if (s) return { place: WRITTEN.has(s.platform) ? "posts" : videoKind(s), video: s.status, post: s.status === "publie" ? "postes" : "a_poster" };
    const at = { video: "a_tourner" as VideoStage, post: "a_poster" as PostStage };
    // Anciens liens : « Idées » et « Inspirations » ont laissé la place aux notes.
    if (initialTab === "notes" || initialTab === "inspirations" || initialTab === "idees") return { ...at, place: "notes" };
    if (initialTab === "posts" || initialTab === "youtube") return { ...at, place: initialTab };
    return { ...at, place: "reel", video: initialTab === "poster" ? "tourne" : "a_tourner" };
  };
  const [first] = useState(fromLink);
  const [place, setPlace] = useState<Place>(first.place);
  const [videoStage, setVideoStage] = useState<VideoStage>(first.video);
  const [postStage, setPostStage] = useState<PostStage>(first.post);
  const [tool, setTool] = useState<Tool | "menu" | "corbeille" | "categories" | "affichage" | null>(initialTab === "generateur" ? "generateur" : null);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [videos, setVideos] = useState(() => countVideos(videoScripts));
  const [posts, setPosts] = useState<Record<PostStage, number>>(() => ({ a_poster: writtenPosts.filter((s) => s.status !== "publie").length, postes: writtenPosts.filter((s) => s.status === "publie").length }));
  // Nouvelle recherche alors qu'on est déjà sur Studio : même page, donc
  // l'état reste ; on suit le nouveau lien (ajustement pendant le rendu).
  const linkKey = `${initialTab ?? ""}|${focusScriptId ?? ""}`;
  const [seenLinkKey, setSeenLinkKey] = useState(linkKey);
  if (linkKey !== seenLinkKey) {
    setSeenLinkKey(linkKey);
    if (initialTab || focusScriptId) {
      const to = fromLink();
      setPlace(to.place);
      setVideoStage(to.video);
      setPostStage(to.post);
    }
  }
  // « LinkedIn » quand c'est le seul réseau où il écrit, « Posts » sinon.
  const networks = WRITTEN_PLATFORMS.filter((w) => !!contentTargets[w.id as keyof ContentTargets] || writtenPosts.some((p) => p.platform === w.id));
  const allowed = (id: string) => !platforms?.length || platforms.includes(id);
  const writtenName = networks.length === 1 ? networks[0].label : "Posts";
  const show = new Set<StudioExtra>(prefs.show);
  // Posts et notes : en onglet si le coach l'a choisi, ou tant qu'il est dedans.
  const places: { id: Place; label: string }[] = [
    { id: "reel", label: "Reels" },
    ...(allowed("youtube") || videos.youtube.a_tourner + videos.youtube.tourne + videos.youtube.publie > 0 ? [{ id: "youtube" as const, label: "YouTube" }] : []),
    ...(show.has("posts") || place === "posts" ? [{ id: "posts" as const, label: writtenName }] : []),
    ...(show.has("notes") || place === "notes" ? [{ id: "notes" as const, label: "Notes" }] : []),
  ];
  const openPlace = (to: Place) => { setTool(null); go(to); };
  const isVideo = place === "reel" || place === "youtube";
  const go = (to: Place) => { setPlace(to); setSearching(false); setCreating(false); };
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

  const menu: { label: string; icon: LucideIcon; run: () => void; n?: number }[] = [
    ...(place !== "notes" ? [{ label: "Rechercher", icon: Search, run: () => { setTool(null); setSearching(true); } }] : []),
    ...(place !== "posts" ? [{ label: writtenName, icon: PenLine, run: () => openPlace("posts"), n: posts.a_poster }] : []),
    ...(place !== "notes" ? [{ label: "Notes", icon: NotebookPen, run: () => openPlace("notes") }] : []),
    { label: "Corbeille", icon: Trash2, run: () => setTool("corbeille"), n: bin.length },
    { label: "Affichage", icon: LayoutList, run: () => setTool("affichage") },
  ];
  const current = TOOLS.find((x) => x.id === tool);
  return (
    <div>
      <h1 className="sr-only">{tr("Studio")}</h1>
      <div className="ep-studio-top">
        <div className="ep-tabs" role="tablist" aria-label={tr("Studio")}>
          {places.map(({ id, label }) => <button key={id} type="button" role="tab" aria-selected={place === id} onClick={() => go(id)}>{tr(label)}</button>)}
        </div>
        <button type="button" className="ep-studio-more" onClick={() => (searching ? setSearching(false) : setTool("menu"))} aria-label={tr(searching ? "Fermer la recherche" : "Options du Studio")}>{searching ? <X size={19} aria-hidden /> : <Ellipsis size={19} aria-hidden />}</button>
      </div>
      {isVideo && !searching && (
        <div className="ep-seg ep-stages" role="tablist" aria-label={tr("Étape")}>
          {VIDEO_STAGES.map(({ id, label }) => <button key={id} type="button" role="tab" aria-selected={videoStage === id} onClick={() => setVideoStage(id)}>{tr(label)}</button>)}
        </div>
      )}
      {place === "posts" && !searching && (
        <div className="ep-seg ep-stages" role="tablist" aria-label={tr("Étape")}>
          {POST_STAGES.map(({ id, label }) => <button key={id} type="button" role="tab" aria-selected={postStage === id} onClick={() => setPostStage(id)}>{tr(label)}</button>)}
        </div>
      )}

      {/* Les espaces restent montés : un brouillon en cours ne se perd pas en changeant d'onglet. */}
      <div hidden={!isVideo}>
        <MyScripts kind={place === "youtube" ? "youtube" : "reel"} stage={videoStage} studio={prefs} onStudio={change} onManageCats={() => setTool("categories")} onBin={onBin} searching={searching && isVideo} creating={creating && isVideo} onCreateClose={() => setCreating(false)} onCounts={setVideos} initialScripts={videoScripts} focusScriptId={focusScriptId} realLeadsByScriptId={realLeadsByScriptId} leadTracking={leadTracking} captionIntro={captionIntro} />
      </div>
      <div hidden={place !== "posts"}>
        <WrittenPosts initialPosts={writtenPosts} stage={postStage} studio={prefs} onStudio={change} onManageCats={() => setTool("categories")} onBin={onBin} onCounts={setPosts} searching={searching && place === "posts"} writing={creating && place === "posts"} onWriteClose={() => setCreating(false)} focusId={first.place === "posts" ? focusScriptId : undefined} publishedToday={publishedToday} targets={contentTargets} platforms={platforms} />
      </div>
      <div hidden={place !== "notes"}>
        {/* Un seul bloc-notes dans toute l'appli : le même que la page Notes. */}
        <Suspense>
          <NotesApp initialNotes={notes} tags={noteTags} canScript embedded front={place === "notes"} />
        </Suspense>
      </div>

      {place !== "notes" && <Fab onClick={() => setCreating(true)} label={tr(place === "posts" ? "Écrire un post" : place === "youtube" ? "Nouvelle vidéo YouTube" : "Nouveau reel")}><Plus size={23} aria-hidden /></Fab>}
      {tool === "corbeille" && <StudioBin items={bin} onItems={setBin} onClose={() => setTool(null)} />}
      {tool === "categories" && <CatsSheet prefs={prefs} onChange={change} onClose={() => setTool(null)} />}
      {tool === "affichage" && (
        <Sheet label={tr("Affichage")} onClose={() => setTool("menu")}>
          <h2 className="ep-sheet-title" style={{ margin: "6px 52px 20px 0" }}>{tr("Affichage")}</h2>
          <div className="ep-group" data-inset>
            {([["posts", writtenName, PenLine], ["notes", "Notes", NotebookPen], ["cats", "Catégories", Tags]] as const).map(([id, label, icon]) => (
              <SwitchRow key={id} icon={icon} title={tr(label)} on={show.has(id)} onChange={(on) => change({ type: "show", id, on })} />
            ))}
          </div>
          {show.has("cats") && <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 14 }} onClick={() => setTool("categories")}>{tr("Mes catégories")}</button>}
        </Sheet>
      )}
      {tool && tool !== "corbeille" && tool !== "categories" && tool !== "affichage" && (
        <Sheet key={tool} label={tr(current?.label ?? "Studio")} onClose={() => setTool(tool === "menu" ? null : "menu")}>
          <h2 className="ep-sheet-title" style={{ margin: "6px 52px 20px 0" }}>{tr(current?.label ?? "Studio")}</h2>
          {tool === "menu" && (
            <>
              <div className="ep-group" data-inset>
                {menu.map((x) => (
                  <button key={x.label} type="button" className="ep-group-row w-full text-left" onClick={x.run}><x.icon size={19} className="ep-group-icon" aria-hidden /><span className="ep-group-text"><strong>{tr(x.label)}</strong></span>{!!x.n && <span className="ep-group-side">{x.n}</span>}</button>
                ))}
              </div>
              <div className="ep-app-grid" data-fine style={{ marginTop: 24 }}>
                {TOOLS.map((x) => (
                  <button key={x.id} type="button" onClick={() => setTool(x.id)} className="ep-app-cell"><Pic name={x.pic} size={48} /><span>{tr(x.label)}</span></button>
                ))}
              </div>
            </>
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
