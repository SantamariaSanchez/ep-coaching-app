"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import { StickyNote, Clapperboard, Sparkles, Send } from "lucide-react";
import WrittenPosts from "@/components/coach/WrittenPosts";
import { isWrittenPlatform } from "@/lib/written-content";
import ContentTargetsCard from "@/components/coach/ContentTargetsCard";
import { CONTENT_TARGET_DEFS, progressByTarget, type ContentTargets, type ProductionTime } from "@/lib/content-targets";
import { Suspense } from "react";
import NotesApp from "@/components/notes/NotesApp";
import type { Note, NoteTag } from "@/lib/notes";
import IdeationScripts from "@/components/coach/IdeationScripts";
import SocialGenerator from "@/components/coach/SocialGenerator";
import type { CoachScript } from "@/lib/coach-ideation";
import type { BusinessCanvas } from "@/lib/coach-business-canvas";
import type { LeadTracking, SlugLeadCounts } from "@/lib/content-leads-tracking";

type Tab = "scripts" | "posts" | "notes" | "generateur";

// Plateformes écrites : source unique dans lib/written-content.ts.
const WRITTEN = { has: (p: string) => isWrittenPlatform(p) };

/** Ce qui reste à produire : les publiés sont dans la corbeille. */
const toMake = (list: CoachScript[]) => list.filter((s) => s.status !== "publie").length;

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "scripts", label: "Scripts", icon: Clapperboard },
  { id: "posts", label: "Posts", icon: Send },
  { id: "notes", label: "Notes", icon: StickyNote },
  { id: "generateur", label: "Générateur", icon: Sparkles },
];

// Studio : scripts, posts écrits, notes et générateur. L'onglet « Idées » a
// été retiré le 23/12/2026 (demande d'Emmanuel : « laisse uniquement le truc
// de note ») ; tout ce qui créait une idée crée désormais une note.
//
// BUG CORRIGÉ (2026-08-17, signalé en direct : "je peux plus défiler pour
// retrouver les autres sous-onglets") : la barre d'onglets n'avait aucun
// overflow géré, sur mobile les derniers onglets sortaient du cadre sans
// aucun moyen de les atteindre. `overflow-x-auto` + `flex-shrink-0` sur
// chaque bouton (même motif que OutilsView.tsx).
export default function IdeationHub({
  notes,
  noteTags,
  initialScripts,
  canvas,
  realLeadsByScriptId,
  leadTracking,
  platforms,
  montageProcesses,
  initialTab,
  focusScriptId,
  publishedToday,
  contentTargets = {},
  productionTime = null,
}: {
  /** Le bloc-notes unique de l'appli (table notes), affiché aussi ici. */
  notes: Note[];
  noteTags: NoteTag[];
  initialScripts: CoachScript[];
  canvas: BusinessCanvas | null;
  realLeadsByScriptId: Record<string, SlugLeadCounts>;
  leadTracking?: LeadTracking;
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
}) {
  const tr = useT();
  // Posts écrits (stories et posts Insta, LinkedIn, Threads) à part : ils se copient et se postent,
  // ils ne se tournent pas.
  const writtenPosts = useMemo(() => initialScripts.filter((s) => WRITTEN.has(s.platform)), [initialScripts]);
  const videoScripts = useMemo(() => initialScripts.filter((s) => !WRITTEN.has(s.platform)), [initialScripts]);
  const tabFromLink = (): Tab =>
    // Anciens liens : « Idées » et « Inspirations » ont laissé la place aux notes.
    initialTab === "inspirations" || initialTab === "idees" ? "notes" : TABS.some((t) => t.id === initialTab) ? (initialTab as Tab) : "scripts";
  const [tab, setTab] = useState<Tab>(tabFromLink);
  // Nouvelle recherche alors qu'on est déjà sur Studio : même page, donc
  // l'état reste ; on suit le nouveau lien (ajustement pendant le rendu).
  const linkKey = `${initialTab ?? ""}|${focusScriptId ?? ""}`;
  const [seenLinkKey, setSeenLinkKey] = useState(linkKey);
  if (linkKey !== seenLinkKey) {
    setSeenLinkKey(linkKey);
    if (initialTab || focusScriptId) setTab(tabFromLink());
  }
  // Perf (retour direct 2026-09-18, voir studio/page.tsx et
  // SocialGenerator.tsx) : le texte intégral des guides ne se charge plus
  // qu'à la demande, la première fois que cet onglet est réellement ouvert
  // — jamais au chargement de la page. Reste vrai (`true`, jamais retiré)
  // une fois passé à `true`, pour ne déclencher qu'un seul chargement même
  // si on quitte puis revient sur l'onglet (même doctrine que le montage
  // permanent des 5 sous-espaces ci-dessous : ne jamais perdre un état déjà
  // acquis).
  const [hasOpenedGenerator, setHasOpenedGenerator] = useState(initialTab === "generateur");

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

  return (
    <div>
      <div
        role="tablist"
        aria-label={tr("Sections Idéation")}
        className="flex gap-1.5 overflow-x-auto mb-3 border-b border-(--ep-line)/20 pb-0.5"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(id);
                if (id === "generateur") setHasOpenedGenerator(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-t-lg text-[12.5px] font-extrabold whitespace-nowrap flex-shrink-0 transition-colors"
              style={{
                border: "none",
                borderBottom: active ? "2px solid var(--ep-accent)" : "2px solid transparent",
                background: active ? "rgba(var(--ep-accent-rgb),0.1)" : "transparent",
                color: active ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.4)",
              }}
            >
              <Icon size={13} />
              {label}
              {id === "scripts" && toMake(videoScripts) > 0 && <Count n={toMake(videoScripts)} active={active} />}
              {id === "posts" && toMake(writtenPosts) > 0 && <Count n={toMake(writtenPosts)} active={active} />}
              {id === "notes" && notes.length > 0 && <Count n={notes.length} active={active} />}
            </button>
          );
        })}
      </div>

      {/*
        Repasse 2026-09-15 : même piège que CoachMoiNutritionTabs.tsx
        (MASTERCLASS.md Axe BW) et IdeationScripts.tsx (repasse du même
        jour) — un rendu conditionnel ici démonte ENTIÈREMENT l'onglet
        actif dès qu'on va voir un autre onglet, perdant tout brouillon en
        cours (script/description ouverts en édition dans "Scripts", une
        note à moitié tapée dans "Notes"...) même si
        rien n'est encore enregistré. Les sous-espaces restent désormais
        montés en permanence, seule la visibilité change.
      */}
      {(tab === "scripts" || tab === "posts") && (
        <ContentTargetsCard initialTargets={contentTargets} initialTime={productionTime} doneToday={doneToday} stock={stock} keys={targetKeys} />
      )}
      <div hidden={tab !== "generateur"}>
        <SocialGenerator active={hasOpenedGenerator} />
      </div>
      <div hidden={tab !== "scripts"}>
        <IdeationScripts montageProcesses={montageProcesses} initialScripts={videoScripts} focusScriptId={focusScriptId} canvas={canvas} realLeadsByScriptId={realLeadsByScriptId} leadTracking={leadTracking} platforms={platforms} />
      </div>
      <div hidden={tab !== "posts"}>
        <WrittenPosts initialPosts={writtenPosts} publishedToday={publishedToday} targets={contentTargets} platforms={platforms} />
      </div>
      <div hidden={tab !== "notes"}>
        {/* Un seul bloc-notes dans toute l'appli (audit 2026-11-13) : le même
            que la page Notes. */}
        <Suspense>
          <NotesApp initialNotes={notes} tags={noteTags} canScript embedded />
        </Suspense>
      </div>
    </div>
  );
}

function Count({ n, active }: { n: number; active: boolean }) {
  return (
    <span
      style={{
        fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 999,
        background: active ? "rgba(var(--ep-accent-rgb),0.25)" : "rgba(var(--ep-ink-rgb),0.1)",
        color: active ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.4)",
      }}
    >
      {n}
    </span>
  );
}
