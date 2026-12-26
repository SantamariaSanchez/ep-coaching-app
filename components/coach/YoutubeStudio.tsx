"use client";

// Ce qui va avec une vidéo YouTube, dans la fiche du script : ce qu'il reste à
// corriger, les autres titres, les phrases qui ouvrent la vidéo, les 2 miniatures, les extraits à sortir en reels
// et la publication. Une liste, sans onglets ni questionnaire (24/12/2026).
// Toute la logique vit dans lib/youtube-studio.ts (pure, testée).

import { useMemo, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { frenchSpaces } from "@/lib/i18n";
import CopyButton from "@/components/ui/CopyButton";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { safeAction } from "@/lib/safe-action";
import { saveVideoPlan, updateScript } from "@/app/dashboard/coach/studio/actions";
import type { CoachScript } from "@/lib/coach-ideation";
import {
  PUBLISH_STEPS, analyzeYoutubeScript, autoChecklist, checkDescription, cleanVideoPlan, deriveClips, fmtTime, lastWords, openingCuts, scoreTitle,
  type VideoPlan,
} from "@/lib/youtube-studio";

export default function YoutubeStudio({ script, onPatch }: { script: CoachScript; onPatch: (patch: Partial<CoachScript>) => void }) {
  const tr = useT();
  const toast = useToast();
  const [clipsOpen, setClipsOpen] = useState(false);
  const plan = useMemo(() => cleanVideoPlan(script.video_plan), [script.video_plan]);

  async function savePlan(next: VideoPlan) {
    onPatch({ video_plan: next });
    const res = await safeAction(() => saveVideoPlan(script.id, next));
    if (res.error) {
      onPatch({ video_plan: plan });
      toast(res.error, { error: true });
    }
  }

  // Le titre remplacé prend la place du titre choisi dans la liste : rien ne se perd.
  async function swapTitle(title: string) {
    const previous = script.title;
    const titles = Array.from(new Set((plan.titles ?? []).map((t) => (t === title ? previous : t))));
    onPatch({ title });
    const res = await safeAction(() => updateScript(script.id, { title }));
    if (res.error) {
      onPatch({ title: previous });
      toast(res.error, { error: true });
      return;
    }
    await savePlan({ ...plan, titles });
    toast(tr("Titre changé"));
  }

  const todo = useMemo(() => {
    const list = analyzeYoutubeScript({ content: script.content, durationSec: script.duration_seconds, title: script.title })
      .checks.filter((c) => !c.ok).map((c) => ({ id: c.id, label: c.label, detail: c.detail }));
    for (const c of scoreTitle(script.title).criteria) if (!c.ok && c.hint) list.push({ id: `titre_${c.id}`, label: "Titre", detail: c.hint });
    for (const c of checkDescription(script.instagram_caption)) if (!c.ok) list.push({ id: `desc_${c.id}`, label: "Il manque dans la description", detail: c.text });
    return list;
  }, [script.content, script.duration_seconds, script.title, script.instagram_caption]);

  const titles = (plan.titles ?? []).filter((t) => t !== script.title);
  const thumbs = [plan.thumbA, plan.thumbB].filter((t): t is string => !!t);
  const cuts = useMemo(() => openingCuts(plan.opening, script.content), [plan.opening, script.content]);
  const clips = useMemo(() => deriveClips(script.content, script.duration_seconds), [script.content, script.duration_seconds]);
  const auto = useMemo(() => autoChecklist({ title: script.title, description: script.instagram_caption, content: script.content, plan }), [script.title, script.instagram_caption, script.content, plan]);
  const done = (id: string) => plan.checklist?.[id] === true || auto[id] === true;

  return (
    <>
      {!!script.content && todo.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{tr("À reprendre")}</h2></div>
          <ul className="ep-group" data-plain>
            {todo.map((c) => <li key={c.id} className="ep-group-row"><span className="ep-group-text"><strong>{tr(c.label)}</strong>{c.detail && <small>{c.detail}</small>}</span></li>)}
          </ul>
        </section>
      )}

      {titles.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{tr("Autres titres")}</h2></div>
          <ul className="ep-group" data-plain>
            {titles.map((t) => (
              <li key={t} className="ep-group-row">
                <span className="ep-group-text"><strong>{frenchSpaces(t)}</strong></span>
                <button type="button" onClick={() => swapTitle(t)} className="ep-pill-btn">{tr("Utiliser")}</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cuts.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{tr("En tout premier au montage")}</h2></div>
          <ul className="ep-group" data-plain>
            {cuts.map((c) => (
              <li key={c.text} className="ep-group-row">
                <span className="ep-group-text ep-selectable"><strong style={{ fontWeight: 450 }}>{frenchSpaces(c.text)}</strong></span>
                <span className="ep-group-side">{fmtTime(c.atSec)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {thumbs.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{tr("Miniatures")}</h2></div>
          <ul className="ep-group" data-plain>
            {thumbs.map((t) => <li key={t} className="ep-group-row"><span className="ep-group-text ep-selectable"><strong style={{ fontWeight: 450 }}>{frenchSpaces(t)}</strong></span></li>)}
          </ul>
        </section>
      )}

      {clips.length > 0 && (
        <section className="ep-sec">
          <div className="ep-group" data-plain>
            <button type="button" className="ep-group-row" aria-expanded={clipsOpen} onClick={() => setClipsOpen((o) => !o)}>
              <span className="ep-group-text"><strong>{tr("Extraits à sortir en reels")}</strong></span>
              <span className="ep-group-side">{clips.length}</span>
              <ChevronDown size={18} aria-hidden="true" style={{ transform: clipsOpen ? "rotate(180deg)" : undefined, transition: "transform .15s", color: "var(--ep-muted)" }} />
            </button>
            {clipsOpen && clips.map((c) => (
              <div key={c.n} className="ep-group-row">
                <span className="ep-group-text"><strong style={{ fontWeight: 450 }} className="ep-clamp-2">{frenchSpaces(c.text)}</strong><small>{fmtTime(c.atSec)} · {c.seconds} s · {tr("jusqu'à")} {frenchSpaces(`« ${lastWords(c.text)} »`)}</small></span>
                <CopyButton text={c.description} variant="round" label="Copier la légende" />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{tr("Publication")}</h2></div>
        <div className="ep-group">
          {PUBLISH_STEPS.map((s) => {
            const on = done(s.id);
            return (
              <button key={s.id} type="button" role="checkbox" aria-checked={on} className="ep-group-row" onClick={() => savePlan({ ...plan, checklist: { ...(plan.checklist ?? {}), [s.id]: !on } })}>
                <span aria-hidden="true" className="ep-group-icon" style={{ width: 22, height: 22, borderRadius: 99, display: "grid", placeItems: "center", border: on ? "none" : "1.5px solid rgba(var(--ep-ink-rgb),0.28)", background: on ? "var(--ep-accent)" : "transparent", color: "var(--ep-on-accent)" }}>{on && <Check size={14} strokeWidth={2.6} />}</span>
                <span className="ep-group-text"><strong style={on ? { color: "var(--ep-muted)" } : undefined}>{tr(s.label)}</strong></span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
