"use client";

// « J'ai mal au genou » : elle touche la zone, les exercices connus pour
// appuyer dessus se cochent, elle coche ceux qui lui font mal à elle.
// Ils partent du programme. « Annuler », puis « Remettre ».

import { useState } from "react";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/nutrition/Sheet";
import { bringBackExercises, setPain } from "@/app/actions/lighter-program";
import { allExercises, exercisesOn, type PainZone } from "@/lib/pain-program";
import { PAIN_OPTIONS } from "@/lib/onboarding-questions";
import { PAIN_GUIDANCE_SOLO, PAIN_RED_FLAGS } from "@/lib/session-pain";
import type { ProgramWithDays } from "@/utils/programs";

const LOST = { error: "Connexion perdue, réessaie." };
const label = (z: PainZone) => PAIN_OPTIONS.find((o) => o.value === z)?.label ?? z;

export default function ProgramPainCard({ program, zones, beforeId }: { program: ProgramWithDays; zones: PainZone[]; beforeId: string | null }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<PainZone[]>(zones);
  const [busy, setBusy] = useState(false);
  const names = zones.map((z) => t(label(z))).join(", ");
  const [off, setOff] = useState<string[]>([]);
  const known = exercisesOn(program, picked);
  // Ceux qu'on connaît en tête.
  const list = [...known, ...allExercises(program).filter((n) => !known.includes(n))];

  function toggleZone(z: PainZone) {
    const next = picked.includes(z) ? picked.filter((x) => x !== z) : [...picked, z];
    const after = exercisesOn(program, next);
    setPicked(next);
    setOff([...new Set([...off.filter((n) => after.includes(n) || !known.includes(n)), ...after.filter((n) => !known.includes(n))])]);
  }

  async function back(id: string, to: PainZone[]) {
    setBusy(true);
    const res: { error?: string } = await bringBackExercises(id, to).catch(() => LOST);
    setBusy(false);
    toast(t(res.error ?? "Tes exercices sont remis."), { error: !!res.error });
    if (!res.error) setPicked(to);
    router.refresh();
  }

  async function save() {
    setBusy(true);
    const res: { error?: string; previousId?: string } = await setPain(picked, off).catch(() => LOST);
    setBusy(false);
    if (res.error) return toast(t(res.error), { error: true });
    setOpen(false);
    const id = res.previousId;
    toast(t(id ? "Exercices mis de côté." : "C'est noté."), id ? { onAction: () => back(id, zones) } : undefined);
    router.refresh();
  }

  return (
    <>
      <button type="button" onClick={() => { setPicked(zones); setOff(exercisesOn(program, zones)); setOpen(true); }} className="ep-tile ep-tile-row">
        <span className="ep-tile-text">
          <small>{t(names ? "Ce qui te fait mal" : "Quelque chose te fait mal ?")}</small>
          <strong>{names || t("Mettre des exercices de côté")}</strong>
        </span>
      </button>
      {open && (
        <Sheet
          title={t("Quelque chose te fait mal ?")}
          onClose={() => setOpen(false)}
          footer={<button type="button" disabled={busy} onClick={save} className="ep-btn-primary w-full">{busy ? t("Un instant…") : t(off.length ? "Mettre de côté" : "Enregistrer")}</button>}
        >
          <div className="ep-chips" data-wrap="" role="group" aria-label={t("Quelque chose te fait mal ?")}>
            {PAIN_OPTIONS.map((o) => {
              const z = o.value as PainZone;
              const on = picked.includes(z);
              return <button key={z} type="button" className="ep-chip" aria-pressed={on} onClick={() => toggleZone(z)}>{t(o.label)}</button>;
            })}
          </div>
          {beforeId && <button type="button" disabled={busy} onClick={() => { setOpen(false); void back(beforeId, []); }} className="ep-btn-secondary w-full" style={{ marginTop: 18 }}>{t("Remettre mes exercices")}</button>}
          <section className="ep-sec" style={{ marginTop: 22 }}>
            <div className="ep-sec-head"><h2>{t("Exercices à mettre de côté")}</h2></div>
            <div className="ep-picks" role="group" aria-label={t("Exercices à mettre de côté")}>
              {list.map((n) => {
                const on = off.includes(n);
                return (
                  <button key={n} type="button" role="checkbox" aria-checked={on} onClick={() => setOff(on ? off.filter((x) => x !== n) : [...off, n])}>
                    <span>{n}</span>
                    {on && <Check size={20} strokeWidth={2.6} aria-hidden />}
                  </button>
                );
              })}
            </div>
          </section>
          {picked.length > 0 && <p className="ep-tile-sub" style={{ marginTop: 18 }}>{t(PAIN_GUIDANCE_SOLO)}</p>}
          {picked.length > 0 && <p className="ep-tile-sub" style={{ marginTop: 10 }}>{t(PAIN_RED_FLAGS)}</p>}
        </Sheet>
      )}
    </>
  );
}
