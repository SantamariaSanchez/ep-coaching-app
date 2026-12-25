"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Apple, Award, Brain, Briefcase, CalendarClock, Check, ClipboardCheck, Dumbbell, Heart, Plus, Ruler, Share2, Target, User, Users, type LucideIcon } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import { COACH_QUESTIONS, MEMBER_QUESTIONS, type SetupQuestion } from "@/lib/app-setup";
import { HER_OPTIONS } from "@/lib/app-setup-defaults";
import { saveAppSetupAction } from "@/app/actions/app-setup";
import { safeAction } from "@/lib/safe-action";

// « Mon appli » se règle comme les réglages d'un téléphone : une ligne par
// sujet, sa valeur à droite. Jamais de questionnaire (24/12/2026).
const ROW: Record<string, { label: string; icon: LucideIcon }> = {
  career_mode: { label: "Statut", icon: Briefcase },
  niches: { label: "Clientes", icon: Users },
  objectifs: { label: "Outils", icon: Target },
  plateformes: { label: "Réseaux", icon: Share2 },
  clients_count: { label: "Nombre de clients", icon: User },
  suivi_perso: { label: "Mon propre suivi", icon: Heart },
  pratique: { label: "Sport", icon: Dumbbell },
  annees: { label: "Expérience", icon: CalendarClock },
  historique: { label: "Déjà fait", icon: Award },
  corps: { label: "Corps", icon: Ruler },
  bilan: { label: "Bilan", icon: ClipboardCheck },
  forme: { label: "Forme", icon: Activity },
  entrainement: { label: "Entraînement", icon: Dumbbell },
  nutrition: { label: "Nutrition", icon: Apple },
  extras: { label: "En plus", icon: Brain },
};

export default function AppSetupList({ role, initialAnswers, isMan = false }: { role: "coach" | "client"; initialAnswers: Record<string, unknown>; isMan?: boolean }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [answers, setAnswers] = useState(initialAnswers);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const saved = useRef(initialAnswers);

  const groups = useMemo(() => {
    const keep = (l: SetupQuestion[]) => l.filter((q) => !q.showIf || q.showIf(answers));
    const mine = role === "coach" && answers.suivi_perso === "non" ? [] : keep(MEMBER_QUESTIONS);
    return role === "coach" ? [keep(COACH_QUESTIONS), mine] : [mine];
  }, [role, answers]);
  const open = groups.flat().find((q) => q.key === openKey);

  const picked = (q: SetupQuestion): string[] => {
    const v = answers[q.key];
    return Array.isArray(v) ? (v as string[]) : typeof v === "string" ? [v] : [];
  };
  const summary = (q: SetupQuestion) => {
    const on = q.options.filter((o) => picked(q).includes(o.value));
    return on.length === 0 ? "" : on.length === 1 ? t(on[0].short ?? on[0].label) : String(on.length);
  };

  async function save(next: Record<string, unknown>) {
    if (next === saved.current) return;
    const before = saved.current;
    saved.current = next;
    const res = await safeAction(() => saveAppSetupAction(next));
    if (res.error) {
      saved.current = before;
      setAnswers(before);
      toast(t(res.error), { error: true });
      return;
    }
    router.refresh();
  }

  function pick(q: SetupQuestion, v: string) {
    navigator.vibrate?.(6);
    if (!q.multi) {
      const next = { ...answers, [q.key]: v };
      setAnswers(next);
      setOpenKey(null);
      void save(next);
      return;
    }
    const cur = picked(q);
    setAnswers({ ...answers, [q.key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] });
  }

  function close() {
    setOpenKey(null);
    void save(answers);
  }

  return (
    <>
      {groups.filter((g) => g.length > 0).map((g, i) => (
        <div key={i} className="ep-group ep-settings">
          {g.map((q) => {
            const { label, icon: Icon } = ROW[q.key] ?? { label: q.title, icon: Plus };
            return (
              <button key={q.key} type="button" onClick={() => setOpenKey(q.key)} className="ep-group-row">
                <Icon size={21} strokeWidth={1.8} aria-hidden />
                <span className="ep-group-text"><strong>{t(label)}</strong></span>
                <span className="ep-group-side">{summary(q)}</span>
              </button>
            );
          })}
        </div>
      ))}
      {open && (
        <Sheet label={t(open.title)} onClose={close}>
          <h2 className="ep-sheet-title" style={{ marginBottom: 14, paddingRight: 52 }}>{t(ROW[open.key]?.label ?? open.title)}</h2>
          <div className="ep-picks" role={open.multi ? "group" : "radiogroup"}>
            {open.options.filter((o) => !isMan || !HER_OPTIONS.includes(o.value) || picked(open).includes(o.value)).map((o) => {
              const on = picked(open).includes(o.value);
              return (
                <button key={o.value} type="button" role={open.multi ? "checkbox" : "radio"} aria-checked={on} onClick={() => pick(open, o.value)}>
                  <span>{t(o.label)}</span>
                  {on && <Check size={20} strokeWidth={2.6} aria-hidden />}
                </button>
              );
            })}
          </div>
        </Sheet>
      )}
    </>
  );
}
