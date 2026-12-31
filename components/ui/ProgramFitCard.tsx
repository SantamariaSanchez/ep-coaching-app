"use client";

// « L'appli s'adapte à ce que tu tiens » (24/12) : quand les séances ne se
// font plus, on demande d'abord ce qui bloque (26/12). Le temps : les mêmes
// exercices en 2 ou 3 séances, vues avant, appliquées en un tap, « Annuler »
// remet tout. Un exercice : on le remplace. La fatigue : y aller ou alléger.
// Avec un coach, la réponse devient un message déjà écrit, qu'elle envoie ou non.

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/nutrition/Sheet";
import { applyLighterProgram, dropExercise, restoreProgram } from "@/app/actions/lighter-program";
import { buildLighterProgram, lighterChoices } from "@/lib/lighter-program";
import { WEEKDAY_LONG, estimateMinutes } from "@/lib/program-week";
import type { Exercise, ProgramWithDays } from "@/utils/programs";
import type { ProgramFit } from "@/utils/program-fit";

export default function ProgramFitCard({ program, fit, own, messagesHref, editHref, answersHref, gazeHref }: {
  program: ProgramWithDays;
  fit: ProgramFit | null;
  /** Elle fait son programme elle-même ; sinon on passe par le coach. */
  own: boolean;
  messagesHref?: string;
  editHref?: string;
  answersHref?: string;
  /** « Tout le monde me regarde à la salle ? », déjà écrite dans Réponses. */
  gazeHref?: string;
}) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const choices = lighterChoices(program.days.length);
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(fit?.suggested && choices.includes(fit.suggested) ? fit.suggested : choices[0] ?? 2);
  const [busy, setBusy] = useState(false);

  async function restore(id: string) {
    setBusy(true);
    const res = await restoreProgram(id).catch(() => ({ error: "Connexion perdue, réessaie." }));
    setBusy(false);
    toast(t(res.error ?? "Ton programme complet est remis."), { error: !!res.error });
    router.refresh();
  }

  async function apply() {
    setBusy(true);
    const res: { error?: string; previousId?: string } = await applyLighterProgram(n).catch(() => ({ error: "Connexion perdue, réessaie." }));
    setBusy(false);
    if (res.error) return toast(t(res.error), { error: true });
    setOpen(false);
    toast(t("C'est réglé, {n} séances par semaine.", { n }), { onAction: () => restore(res.previousId!) });
    router.refresh();
  }

  const skip = useKept(program.id, fit?.skipped ?? null);
  // Le seul exercice d'un muscle se remplace plutôt qu'il ne s'enlève.
  const all = program.days.flatMap((d) => d.exercises);
  const muscle = all.find((e) => e.name === skip.name)?.muscle_group ?? null;
  const only = !!muscle && !all.some((e) => e.muscle_group === muscle && e.name !== skip.name);
  async function drop(name: string) {
    setBusy(true);
    const res: { error?: string; previousId?: string } = await dropExercise(name).catch(() => ({ error: "Connexion perdue, réessaie." }));
    setBusy(false);
    if (res.error) return toast(t(res.error), { error: true });
    toast(t("C'est enlevé : {name}", { name }), { onAction: () => restore(res.previousId!) });
    router.refresh();
  }

  const gaze = gazeHref ? [{ label: "Le regard des autres", hint: "Être plus à l'aise à la salle", href: gazeHref }] : [];
  const behind = fit?.level === "decroche" && choices.length > 0;

  if (!own) {
    if (!messagesHref) return null;
    const write = (text: string) => `${messagesHref}?texte=${encodeURIComponent(t(text))}`;
    if (!behind) return skip.name ? (
      <SkippedTile name={skip.name} only={only} onKeep={skip.keep}>
        <Link href={`${messagesHref}?texte=${encodeURIComponent(t("Je passe {name} à chaque fois, tu peux le remplacer ?", { name: skip.name }))}`} className="ep-btn-primary">{t("Demander à mon coach")}</Link>
      </SkippedTile>
    ) : null;
    return (
      <WhatBlocks rows={[
        { label: "Le temps", hint: "Demander moins de séances à ton coach", href: write("Je manque de temps en ce moment, on peut passer à moins de séances par semaine ?") },
        { label: "Un exercice", hint: "Lui demander de le remplacer", href: write("Il y a un exercice de mon programme qui me gêne, tu peux le remplacer ? C'est celui-là : ") },
        { label: "La fatigue", hint: "Lui dire où t'en es", href: write("J'ai pas d'énergie en ce moment, on peut lever le pied sur mes prochaines séances ?") },
        ...gaze,
      ]} />
    );
  }

  // Version allégée tenue : on propose de remonter. Sinon un simple retour possible.
  if (fit?.fullId) {
    const ready = fit.level === "tenu";
    return (
      <section className="ep-tile">
        <p className="ep-fit-title">{ready ? t("Tu tiens le rythme") : t("Tu es en version allégée")}</p>
        <p className="ep-tile-sub">{ready ? t("{a} séances faites en 2 semaines. Tu peux remonter quand tu veux.", { a: fit.done14 }) : t("Ton programme complet t'attend.")}</p>
        <button type="button" disabled={busy} onClick={() => restore(fit.fullId!)} className={`${ready ? "ep-btn-primary" : "ep-btn-secondary"} mt-4 self-start`}>{t("Reprendre le programme complet")}</button>
      </section>
    );
  }
  if (skip.name && !behind) {
    const name = skip.name;
    return (
      <SkippedTile name={name} only={only} onKeep={skip.keep}>
        {editHref && only && <Link href={editHref} className="ep-btn-primary">{t("Le remplacer")}</Link>}
        <button type="button" disabled={busy} onClick={() => drop(name)} className={editHref && only ? "ep-btn-secondary" : "ep-btn-primary"}>{t("L'enlever")}</button>
        {editHref && !only && <Link href={editHref} className="ep-btn-secondary">{t("Le remplacer")}</Link>}
      </SkippedTile>
    );
  }
  if (choices.length === 0) return null;

  const preview = open ? buildLighterProgram(program, n) : null;
  return (
    <>
      {behind ? (
        <WhatBlocks rows={[
          { label: "Le temps", hint: t("Passer à {n} séances par semaine", { n: fit!.suggested ?? choices[0] }), onClick: () => setOpen(true) },
          ...(editHref ? [{ label: "Un exercice", hint: "Le remplacer dans mon programme", href: editHref }] : []),
          ...(answersHref ? [{ label: "La fatigue", hint: "Y aller quand même ou alléger", href: answersHref }] : []),
          ...gaze,
        ]} />
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="ep-tile ep-tile-row">
          <span className="ep-tile-text"><small>{t("Moins de temps en ce moment ?")}</small><strong>{t("Passer à {n} séances par semaine", { n: choices.join(` ${t("ou")} `) })}</strong></span>
        </button>
      )}
      {open && preview && (
        <Sheet
          title={t("{n} séances par semaine", { n })}
          subtitle={t("Tes exercices, tes répétitions")}
          onClose={() => setOpen(false)}
          footer={<button type="button" disabled={busy} onClick={apply} className="ep-btn-primary w-full">{busy ? t("Un instant…") : t("Utiliser ce programme")}</button>}
        >
          {choices.length > 1 && (
            <div className="ep-seg" role="group" aria-label={t("Nombre de séances par semaine")}>
              {choices.map((c) => <button key={c} type="button" aria-pressed={n === c} onClick={() => setN(c)}>{c} {t("séances")}</button>)}
            </div>
          )}
          {preview.days.map((d) => (
            <section key={d.day_label} className="ep-sec" style={{ marginTop: 20 }}>
              <div className="ep-sec-head">
                <h2>{d.day_label}</h2>
                <span>{[d.weekday ? t(WEEKDAY_LONG[d.weekday]) : null, `${estimateMinutes(d.exercises as unknown as Exercise[])} min`].filter(Boolean).join(", ")}</span>
              </div>
              <ul className="ep-group ep-exo-block">
                {d.exercises.map((e) => (
                  <li key={e.name} className="ep-exo"><span className="ep-exo-name">{e.name}</span><span className="ep-exo-target"><strong>{e.sets}{e.reps ? ` × ${e.reps}` : ` ${t("séries")}`}</strong></span></li>
                ))}
              </ul>
            </section>
          ))}
        </Sheet>
      )}
    </>
  );
}

const KEPT = "ep-skip-kept";
const listen = (cb: () => void) => {
  window.addEventListener(KEPT, cb);
  return () => window.removeEventListener(KEPT, cb);
};

/** « Je le garde » : on n'en reparle plus pour ce programme, sur cet appareil. */
function useKept(programId: string, name: string | null) {
  const key = `${KEPT}:${programId}:${name}`;
  const kept = useSyncExternalStore(listen, () => { try { return localStorage.getItem(key) === "1"; } catch { return false; } }, () => true);
  const keep = () => {
    try { localStorage.setItem(key, "1"); } catch { return; }
    window.dispatchEvent(new Event(KEPT));
  };
  return { name: kept ? null : name, keep };
}

function SkippedTile({ name, only, onKeep, children }: { name: string; only: boolean; onKeep: () => void; children: React.ReactNode }) {
  const t = useT();
  return (
    <section className="ep-tile">
      <p className="ep-fit-title">{t("{name} : 3 fois de côté, et c'est ok", { name })}</p>
      <p className="ep-tile-sub">{only ? t("C'est le seul qui vise ce muscle. Un autre t'ira peut-être mieux.") : t("Ta séance peut très bien se faire sans. Tu veux en faire quoi ?")}</p>
      <div className="mt-4 flex flex-wrap gap-2">{children}<button type="button" onClick={onKeep} className="ep-btn-secondary">{t("Je le garde")}</button></div>
    </section>
  );
}

type Row = { label: string; hint: string; href?: string; onClick?: () => void };

/** Une séance sautée a une raison : la bonne solution dépend d'elle. */
function WhatBlocks({ rows }: { rows: Row[] }) {
  const t = useT();
  return (
    <section className="ep-sec">
      <div className="ep-sec-head"><h2>{t("Qu'est-ce qui bloque en ce moment ?")}</h2></div>
      <div className="ep-group">
        {rows.map((r) => {
          const inside = <><span className="ep-group-text"><strong>{t(r.label)}</strong><small>{t(r.hint)}</small></span><ChevronRight size={18} className="ep-tile-chev" aria-hidden /></>;
          return r.href
            ? <Link key={r.label} href={r.href} className="ep-group-row">{inside}</Link>
            : <button key={r.label} type="button" className="ep-group-row" onClick={r.onClick}>{inside}</button>;
        })}
      </div>
    </section>
  );
}
