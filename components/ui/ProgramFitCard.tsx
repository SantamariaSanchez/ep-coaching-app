"use client";

// « L'appli s'adapte à ce que tu tiens » (24/12) : quand les séances ne se
// font plus, une carte propose les mêmes exercices en 2 ou 3 séances. On voit
// les séances avant, on applique en un tap, « Annuler » remet tout.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/nutrition/Sheet";
import { applyLighterProgram, restoreProgram } from "@/app/actions/lighter-program";
import { buildLighterProgram, lighterChoices } from "@/lib/lighter-program";
import { WEEKDAY_LONG, estimateMinutes } from "@/lib/program-week";
import type { Exercise, ProgramWithDays } from "@/utils/programs";
import type { ProgramFit } from "@/utils/program-fit";

export default function ProgramFitCard({ program, fit, own, messagesHref }: {
  program: ProgramWithDays;
  fit: ProgramFit | null;
  /** Elle fait son programme elle-même ; sinon on passe par le coach. */
  own: boolean;
  messagesHref?: string;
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

  const behind = fit?.level === "decroche" && choices.length > 0;

  if (!own) {
    if (!behind || !messagesHref) return null;
    return (
      <section className="ep-tile">
        <p className="ep-fit-title">{t("Trop de séances en ce moment ?")}</p>
        <p className="ep-tile-sub">{t("Dis-le à ton coach, il peut t'en faire une version plus courte.")}</p>
        <a href={messagesHref} className="ep-btn-secondary mt-4 self-start">{t("Lui écrire")}</a>
      </section>
    );
  }

  // Version allégée tenue : on propose de remonter. Sinon un simple retour possible.
  if (fit?.fullId) {
    const ready = fit.level === "tenu";
    return (
      <section className="ep-tile">
        <p className="ep-fit-title">{ready ? t("Tu tiens le rythme") : t("Tu es en version allégée")}</p>
        <p className="ep-tile-sub">{ready ? t("{a} séances faites en deux semaines. Tu peux remonter quand tu veux.", { a: fit.done14 }) : t("Ton programme complet t'attend.")}</p>
        <button type="button" disabled={busy} onClick={() => restore(fit.fullId!)} className={`${ready ? "ep-btn-primary" : "ep-btn-secondary"} mt-4 self-start`}>{t("Reprendre le programme complet")}</button>
      </section>
    );
  }
  if (choices.length === 0) return null;

  const preview = open ? buildLighterProgram(program, n) : null;
  return (
    <>
      {behind ? (
        <section className="ep-tile">
          <p className="ep-fit-title">{t("On passe à {n} séances ?", { n: fit!.suggested ?? choices[0] })}</p>
          <p className="ep-tile-sub">
            {t("{a} sur {b} faites ces deux dernières semaines. Mêmes exercices, regroupés pour travailler tout le corps à chaque fois.", { a: fit!.done14, b: fit!.planned14 })}
          </p>
          <button type="button" onClick={() => setOpen(true)} className="ep-btn-primary mt-4 self-start">{t("Voir les séances")}</button>
        </section>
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
