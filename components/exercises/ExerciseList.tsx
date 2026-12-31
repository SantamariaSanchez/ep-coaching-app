"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MonitorPlay, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Pic from "@/components/ui/Pic";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import ExerciseEditor from "@/components/exercises/ExerciseEditor";
import ExerciseSheet from "@/components/exercises/ExerciseSheet";
import type { CreateExerciseInput } from "@/app/dashboard/client/exercises/actions";
import { movementOf } from "@/lib/exercise-catalogue";
import { LIBRARY_MUSCLE_GROUPS } from "@/lib/exercise-library-content";
import { CARDIO_GROUP, demoSearchUrl, shownExercises, type Best } from "@/lib/exercise-view";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import type { GymLike } from "@/lib/gym-equipment";
import { musclePic } from "@/lib/pics";
import { safeAction } from "@/lib/safe-action";
import type { LibraryExercise } from "@/utils/exercise-library";
import type { TrainingGym } from "@/utils/training-gyms";

export interface ExerciseActions {
  create: (input: CreateExerciseInput) => Promise<{ error?: string; id?: string }>;
  update: (id: string, fields: Partial<CreateExerciseInput>) => Promise<{ error?: string }>;
  archive: (id: string, gone: boolean) => Promise<{ error?: string }>;
}

/** Les exercices, rangés par muscle : une ligne = un mouvement, le détail s'ouvre en dessous. */
export default function ExerciseList({ exercises, gyms, place, bests, isCoach, canEditAll, userId, actions }: {
  exercises: LibraryExercise[];
  gyms: TrainingGym[];
  /** Où elle s'entraîne quand aucune salle n'est enregistrée. */
  place: GymLike | null;
  bests: Record<string, Best>;
  isCoach: boolean;
  /** Le fondateur corrige tout ; les autres, ce qu'ils ont créé. */
  canEditAll: boolean;
  userId: string;
  actions: ExerciseActions;
}) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [gone, setGone] = useState<string[]>([]);
  const list = useMemo(() => exercises.filter((e) => !gone.includes(e.id)), [exercises, gone]);
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);
  const [gymId, setGymId] = useState<string | null>(gyms.length === 1 ? gyms[0].id : null);
  const [open, setOpen] = useState<LibraryExercise | null>(null);
  const [edit, setEdit] = useState<{ ex?: LibraryExercise; name?: string } | null>(null);

  const gym = gyms.find((g) => g.id === gymId) ?? null;
  const here = useMemo(() => shownExercises(list, gym ?? (gyms.length ? null : place)), [list, gym, gyms.length, place]);
  const text = q.trim();
  const rows = useMemo(() => {
    const pool = here.filter((e) => !muscle || e.muscle_group === muscle);
    if (!text) return pool;
    // « Lat pulldown » mène au même mouvement que « Tirage vertical ».
    const move = text.length > 2 ? movementOf(text)?.name : undefined;
    return pool.filter((e) => e.name === move || fuzzyMatchAny([e.name, e.muscle_group, e.muscle_subgroup], text));
  }, [here, muscle, text]);
  const groups = LIBRARY_MUSCLE_GROUPS.map((g) => ({ g: g as string, rows: rows.filter((e) => e.muscle_group === g) })).filter((x) => x.rows.length > 0);
  const nameOf = (g: string) => t(g === CARDIO_GROUP ? "Cardio" : g);
  const mine = (e: LibraryExercise) => canEditAll || e.created_by === userId;

  async function archive(ex: LibraryExercise, out: boolean) {
    const show = (hidden: boolean) => setGone((g) => (hidden ? [...g, ex.id] : g.filter((id) => id !== ex.id)));
    show(out);
    const res = await safeAction(() => actions.archive(ex.id, out));
    if (res.error) { show(!out); toast(t(res.error), { error: true }); return; }
    // La page se relit seulement au retour : relue tout de suite, « Annuler » n'aurait plus rien à remettre.
    if (out) toast(t("Exercice supprimé"), { actionLabel: t("Annuler"), onAction: () => void archive(ex, false) });
  }

  const [hold, holdMenu] = useHoldMenu<LibraryExercise>((ex) => ({
    title: t(ex.name),
    actions: [
      { label: "Voir le geste en vidéo", icon: MonitorPlay, run: () => (ex.video_url ? setOpen(ex) : window.open(demoSearchUrl(ex.name), "_blank", "noopener")) },
      mine(ex) && { label: "Modifier", icon: Pencil, run: () => setEdit({ ex }) },
      mine(ex) && { label: "Supprimer", icon: Trash2, danger: true, run: () => void archive(ex, true) },
    ],
  }));

  return (
    <div>
      {holdMenu}
      <div className="ep-search-line">
        <label className="ep-searchbar"><Search size={19} aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Chercher")} aria-label={t("Chercher un exercice")} autoComplete="off" /></label>
        <button type="button" className="ep-round-btn" aria-label={t("Nouvel exercice")} onClick={() => setEdit({ name: text })}><Plus size={22} aria-hidden /></button>
      </div>
      {gyms.length > 1 && (
        <div className="ep-chips" style={{ marginTop: 12 }}>
          {gyms.map((g) => <button key={g.id} type="button" className="ep-chip" aria-pressed={gymId === g.id} onClick={() => setGymId(gymId === g.id ? null : g.id)}>{g.name}</button>)}
        </div>
      )}
      <div className="ep-chips" style={{ marginTop: 12 }}>
        {LIBRARY_MUSCLE_GROUPS.filter((g) => here.some((e) => e.muscle_group === g)).map((g) => <button key={g} type="button" className="ep-chip" aria-pressed={muscle === g} onClick={() => setMuscle(muscle === g ? null : g)}>{nameOf(g)}</button>)}
      </div>

      <div className="ep-exo-cols">
        {groups.map(({ g, rows: r }) => (
          <section key={g}>
            <h2 className="ep-exo-muscle"><Pic name={musclePic(g)} size={40} bare />{nameOf(g)}</h2>
            <div className="ep-group">
              {r.map((e, i) => {
                const best = bests[e.name];
                // Le dos a 2 zones : leur nom s'écrit une fois, au-dessus de leurs exercices.
                const zone = g === "Dos" && e.muscle_subgroup !== r[i - 1]?.muscle_subgroup ? e.muscle_subgroup : null;
                return (
                  <Fragment key={e.id}>
                    {zone && <p className="ep-exo-zone">{t(zone)}</p>}
                    <button type="button" className="ep-group-row" {...hold(e)} onClick={() => setOpen(e)}>
                      <span className="ep-group-text"><strong>{t(e.name)}</strong></span>
                      {best && <span className="ep-group-side">{String(best.kg).replace(".", ",")} kg</span>}
                    </button>
                  </Fragment>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      {groups.length === 0 && (
        <div className="ep-empty" style={{ marginTop: 18 }}>
          <strong>{t("Aucun exercice trouvé")}</strong>
          {text && <button type="button" className="ep-btn-secondary" onClick={() => setEdit({ name: text })}>{t("Créer")} « {text} »</button>}
        </div>
      )}

      {open && <ExerciseSheet ex={open} list={here} best={bests[open.name]} onOpen={setOpen} onClose={() => setOpen(null)} />}
      {edit && (
        <ExerciseEditor
          initial={edit.ex}
          name={edit.name}
          isCoach={isCoach}
          known={list}
          onKnown={(ex) => { setEdit(null); setOpen(ex); }}
          onClose={() => setEdit(null)}
          save={async (input) => {
            const was = edit.ex;
            const res = was ? await actions.update(was.id, input) : await actions.create(input);
            if (res.error) return res;
            setEdit(null);
            setQ("");
            toast(t(was ? "Enregistré" : "Exercice créé"));
            router.refresh();
            return {};
          }}
        />
      )}
    </div>
  );
}
