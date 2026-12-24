"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { LIBRARY_MUSCLE_GROUPS } from "@/lib/exercise-library-content";
import { movementOf } from "@/lib/exercise-catalogue";
import { CARDIO_GROUP } from "@/lib/exercise-view";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { musclePic } from "@/lib/pics";
import type { LibraryExercise } from "@/utils/exercise-library";

type Pick = { name: string; muscleGroup: string | null };

/** Pendant la séance : un exercice de plus. Un appui l'ajoute, un nom écrit à la main aussi. */
export default function ExercisePicker({ onAdd }: { onAdd: (input: Pick) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="ep-btn-secondary w-full" onClick={() => setOpen(true)}><Plus size={19} aria-hidden />{t("Ajouter un exercice")}</button>
      {open && <PickSheet onClose={() => setOpen(false)} onPick={(p) => { onAdd(p); setOpen(false); }} />}
    </>
  );
}

function PickSheet({ onPick, onClose }: { onPick: (p: Pick) => void; onClose: () => void }) {
  const t = useT();
  const [library, setLibrary] = useState<LibraryExercise[] | null>(null);
  const [often, setOften] = useState<Pick[]>([]);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/exercise-library?here=1").then((r) => (r.ok ? r.json() : Promise.reject())).then((d: { exercises?: LibraryExercise[] }) => setLibrary(d.exercises ?? [])).catch(() => setFailed(true));
    fetch("/api/exercise-library/recent").then((r) => r.json()).then((d: { recent?: Pick[]; mostUsed?: Pick[] }) => {
      const all = [...(d.mostUsed ?? []), ...(d.recent ?? [])];
      setOften(all.filter((p, i) => all.findIndex((x) => x.name === p.name) === i).slice(0, 5));
    }).catch(() => {});
  }, []);

  const text = q.trim();
  const rows = useMemo(() => {
    const pool = (library ?? []).filter((e) => !muscle || e.muscle_group === muscle);
    if (!text) return pool;
    const move = text.length > 2 ? movementOf(text)?.name : undefined;
    return pool.filter((e) => e.name === move || fuzzyMatchAny([e.name, e.muscle_group], text));
  }, [library, muscle, text]);
  const nameOf = (g: string) => t(g === CARDIO_GROUP ? "Cardio" : g);
  const line = (p: Pick) => <li key={p.name}><button type="button" onClick={() => onPick(p)}><span>{t(p.name)}</span><i><Plus size={17} aria-hidden /></i></button></li>;
  const free = text && !rows.some((e) => e.name.toLowerCase() === text.toLowerCase());

  return (
    <Sheet
      label={t("Ajouter un exercice")}
      onClose={onClose}
      top={<>
        <label className="ep-pick-search"><Search size={19} aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Chercher")} aria-label={t("Chercher un exercice")} autoComplete="off" /></label>
        <div className="ep-chips">
          {LIBRARY_MUSCLE_GROUPS.map((g) => <button key={g} type="button" className="ep-chip" aria-pressed={muscle === g} onClick={() => setMuscle(muscle === g ? null : g)}>{nameOf(g)}</button>)}
        </div>
      </>}
    >
      {!library && !failed && <p style={{ display: "grid", placeItems: "center", minHeight: 160 }}><Loader2 size={24} className="animate-spin" aria-label={t("Chargement")} /></p>}
      {failed && <p className="ep-group-empty">{t("La liste ne charge pas. Écris le nom de l'exercice.")}</p>}
      {!text && !muscle && often.length > 0 && <section className="ep-pick-group"><h3><Pic name="logbook" size={34} />{t("Tes habituels")}</h3><ul className="ep-pick-list">{often.map(line)}</ul></section>}
      {LIBRARY_MUSCLE_GROUPS.map((g) => ({ g, list: rows.filter((e) => e.muscle_group === g) })).filter((x) => x.list.length > 0).map(({ g, list }) => (
        <section key={g} className="ep-pick-group">
          {!muscle && !text && <h3><Pic name={musclePic(g)} size={34} />{nameOf(g)}</h3>}
          <ul className="ep-pick-list">{list.map((e) => line({ name: e.name, muscleGroup: e.muscle_group }))}</ul>
        </section>
      ))}
      {free && <ul className="ep-pick-list"><li><button type="button" onClick={() => onPick({ name: text, muscleGroup: muscle ?? movementOf(text)?.group ?? null })}><span>« {text} »</span><i><Plus size={17} aria-hidden /></i></button></li></ul>}
    </Sheet>
  );
}
