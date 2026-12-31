"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity, Backpack, Check, Copy, Egg, EyeOff, Flag, Footprints, GlassWater, Moon, Pencil, RefreshCw, Shuffle,
  Smartphone, Sparkles, Trash2, Utensils, Wind, X, type LucideIcon,
} from "lucide-react";
import Glyph from "@/components/ui/Glyph";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { addJournalEntry, deleteJournalEntry, setFocusHabit, toggleHabitLog, updateJournalEntry } from "@/app/dashboard/client/mindset/actions";
import { formatIsoFr } from "@/lib/roadmap-weeks";
import { FOCUS_HABIT_CANDIDATES, FOCUS_HABIT_DAYS, focusHabitProgress } from "@/lib/focus-habit";
import { HABITS, JOURNAL_LABELS, JOURNAL_PROMPTS, promptIndexOfDay, type HabitDef } from "@/lib/mindset-content";
import { parseReflectionContent } from "@/lib/weekly-review-helpers";
import { safeAction } from "@/lib/safe-action";
import type { FocusHabit, MindsetJournalEntry } from "@/utils/mindset";

const ICONS: Record<string, LucideIcon> = { Activity, Backpack, Egg, EyeOff, Flag, Footprints, GlassWater, Moon, Smartphone, Sparkles, Utensils, Wind };
const MOODS = [
  { value: 1, emoji: "😞", label: "Très dure" },
  { value: 2, emoji: "😕", label: "Difficile" },
  { value: 3, emoji: "😐", label: "Moyenne" },
  { value: 4, emoji: "🙂", label: "Bonne" },
  { value: 5, emoji: "😄", label: "Excellente" },
];
const DRAFT = "ep-journal-draft";
/** Une semaine est rangée avec ses intitulés : en liste, seules ses réponses comptent. */
const preview = (e: MindsetJournalEntry) =>
  e.prompt_key === "bilan_semaine" ? Object.values(parseReflectionContent(e.content)).filter(Boolean).join(", ") || e.content : e.content;
const FIRST: readonly string[] = FOCUS_HABIT_CANDIDATES;

// « Mental » : une seule habitude pendant 14 jours, et un endroit pour écrire.
export default function MindsetView({ today, focus, entries }: { today: string; focus: FocusHabit | null; entries: MindsetJournalEntry[] }) {
  const t = useT();
  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="ep-page-title">{t("Mental")}</h1>
      <Habit key={`${focus?.key}-${focus?.since}`} today={today} focus={focus} />
      <Journal today={today} entries={entries} />
    </div>
  );
}

function Habit({ today, focus }: { today: string; focus: FocusHabit | null }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [now, setNow] = useState(focus);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [hold, menu] = useHoldMenu((h: HabitDef) => ({
    title: t(h.label),
    actions: [
      { label: "En choisir une autre", icon: RefreshCw, run: () => setAll(true) },
      { label: "Repartir pour 14 jours", icon: Check, run: () => void choose(h.key) },
      { label: "Enlever", icon: X, danger: true, run: () => void choose(null) },
    ],
  }));

  async function choose(key: string | null, since = today) {
    const before = now;
    setAll(false);
    setNow(key ? { key, since, progress: focusHabitProgress(since, today, []) } : null);
    const res = await safeAction(() => setFocusHabit(key, since));
    if (res.error) { setNow(before); toast(t(res.error), { error: true }); return; }
    if (before) toast(t(key ? "C'est changé" : "Habitude enlevée"), { actionLabel: t("Annuler"), onAction: () => void choose(before.key, before.since) });
    // Les jours déjà cochés de cette habitude viennent du serveur.
    router.refresh();
  }

  async function tick(done: boolean) {
    if (!now || busy) return;
    const before = now;
    const cells = now.progress.cells.map((c, i) => (i === now.progress.dayIndex - 1 ? (done ? "done" : "future") : c));
    navigator.vibrate?.(done ? 12 : 6);
    setBusy(true);
    setNow({ ...now, progress: { ...now.progress, cells, daysDone: cells.filter((c) => c === "done").length } });
    const res = await safeAction(() => toggleHabitLog(before.key, today, done));
    setBusy(false);
    if (res.error) { setNow(before); toast(t(res.error), { error: true }); }
  }

  const row = (h: HabitDef) => {
    const Icon = ICONS[h.icon] ?? Check;
    return (
      <button key={h.key} type="button" className="ep-group-row" onClick={() => void choose(h.key)}>
        <Icon size={20} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
        <span className="ep-group-text"><strong>{t(h.label)}</strong><small>{t(h.description)}</small></span>
      </button>
    );
  };
  const sheet = all && (
    <Sheet label={t("Une habitude")} onClose={() => setAll(false)}>
      <h2 className="ep-sheet-title" style={{ marginRight: 48, marginBottom: 14 }}>{t("Laquelle pendant 14 jours ?")}</h2>
      <div className="ep-group" data-inset>{HABITS.filter((h) => h.key !== now?.key).map(row)}</div>
    </Sheet>
  );

  const habit = now && HABITS.find((h) => h.key === now.key);
  if (!now || !habit) {
    return (
      <section className="ep-sec">
        <div className="ep-sec-head">
          <h2>{t("Une habitude, 14 jours")}</h2>
          <button type="button" onClick={() => setAll(true)}>{t("Toutes")}</button>
        </div>
        <div className="ep-group">{HABITS.filter((h) => FIRST.includes(h.key)).map(row)}</div>
        {sheet}
      </section>
    );
  }

  const { cells, dayIndex, daysDone, finished } = now.progress;
  const done = !finished && cells[dayIndex - 1] === "done";
  return (
    <>
    <section className="ep-hero" data-quiet={done || undefined} {...hold(habit)}>
      <div className="ep-hero-text">
        <span className="ep-hero-kicker">{finished ? t("14 jours, c'est fini") : `${t("Jour")} ${dayIndex} ${t("sur")} ${FOCUS_HABIT_DAYS}`}</span>
        <h2 className="ep-hero-title">{t(habit.label)}</h2>
        <div className="ep-habit-days" role="img" aria-label={`${daysDone} ${t("sur")} ${FOCUS_HABIT_DAYS}`}>
          {cells.map((c, i) => <i key={i} data-done={c === "done" || undefined} data-today={(!finished && i === dayIndex - 1) || undefined} />)}
        </div>
      </div>
      {finished ? (
        <div className="ep-hero-actions">
          <button type="button" className="ep-hero-btn" onClick={() => setAll(true)}>{t("Choisir la suivante")}</button>
          <button type="button" className="ep-hero-side" aria-label={t("Repartir pour 14 jours")} onClick={() => void choose(habit.key)}><RefreshCw size={22} aria-hidden /></button>
        </div>
      ) : (
        <button type="button" className="ep-hero-btn" aria-pressed={done} onClick={() => void tick(!done)}>
          {done && <Check size={20} strokeWidth={2.4} aria-hidden />}{t(done ? "Fait aujourd'hui" : "C'est fait")}
        </button>
      )}
    </section>
    {menu}
    {sheet}
    </>
  );
}

function Journal({ today, entries }: { today: string; entries: MindsetJournalEntry[] }) {
  const t = useT();
  const toast = useToast();
  const [list, setList] = useState(entries);
  const [seen, setSeen] = useState(entries);
  if (seen !== entries) { setSeen(entries); setList(entries); }
  const [idx, setIdx] = useState(promptIndexOfDay(today));
  const [text, setText] = useState("");
  const [mood, setMood] = useState<number | null>(null);
  const [open, setOpen] = useState<{ entry: MindsetJournalEntry; text: string } | null>(null);
  const prompt = JOURNAL_PROMPTS[idx];

  // Relu après l'affichage : rien n'est perdu si elle change d'écran en écrivant.
  useEffect(() => {
    const kept = window.localStorage.getItem(DRAFT);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- le stockage du téléphone n'existe pas côté serveur
    if (kept) setText(kept);
  }, []);
  const write = (v: string) => {
    setText(v);
    try { if (v) window.localStorage.setItem(DRAFT, v); else window.localStorage.removeItem(DRAFT); } catch { /* navigation privée */ }
  };

  async function add(entry: Pick<MindsetJournalEntry, "prompt_key" | "content" | "mood" | "entry_date">) {
    const temp: MindsetJournalEntry = { ...entry, id: crypto.randomUUID(), client_id: "", created_at: new Date().toISOString() };
    setList((l) => [temp, ...l].sort((a, b) => b.entry_date.localeCompare(a.entry_date)));
    const res = await safeAction(() => addJournalEntry({ promptKey: entry.prompt_key, content: entry.content, mood: entry.mood, entryDate: entry.entry_date }));
    if (res.error || !res.id) {
      setList((l) => l.filter((e) => e.id !== temp.id));
      toast(t(res.error ?? "Ça n'a pas marché, réessaie."), { error: true });
      return false;
    }
    const id = res.id;
    setList((l) => l.map((e) => (e.id === temp.id ? { ...e, id } : e)));
    return true;
  }

  async function save() {
    const content = text.trim();
    if (!content) return;
    const kept = mood;
    write("");
    setMood(null);
    if (!(await add({ prompt_key: prompt.key, content, mood: kept, entry_date: today }))) { write(content); setMood(kept); }
  }

  async function edit(entry: MindsetJournalEntry, next: string) {
    const content = next.trim();
    setOpen(null);
    if (!content || content === entry.content) return;
    setList((l) => l.map((e) => (e.id === entry.id ? { ...e, content } : e)));
    const res = await safeAction(() => updateJournalEntry(entry.id, content));
    if (res.error) { setList((l) => l.map((e) => (e.id === entry.id ? entry : e))); toast(t(res.error), { error: true }); }
  }

  async function remove(entry: MindsetJournalEntry) {
    setList((l) => l.filter((e) => e.id !== entry.id));
    const res = await safeAction(() => deleteJournalEntry(entry.id));
    if (res.error) { setList((l) => [entry, ...l].sort((a, b) => b.entry_date.localeCompare(a.entry_date))); toast(t(res.error), { error: true }); return; }
    toast(t("Supprimé"), { actionLabel: t("Annuler"), onAction: () => void add(entry) });
  }

  const [hold, menu] = useHoldMenu((e: MindsetJournalEntry) => ({
    title: preview(e),
    actions: [
      { label: "Modifier", icon: Pencil, run: () => setOpen({ entry: e, text: e.content }) },
      { label: "Copier", icon: Copy, run: () => void navigator.clipboard.writeText(e.content).then(() => toast(t("Copié"))) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(e) },
    ],
  }));

  return (
    <>
      <section className="ep-sec">
        <div className="ep-sec-head">
          <h2>{t("Écrire")}</h2>
          <button type="button" aria-label={t("Une autre question")} onClick={() => setIdx((i) => (i + 1) % JOURNAL_PROMPTS.length)}><Shuffle size={20} strokeWidth={1.9} aria-hidden /></button>
        </div>
        <div className="ep-form" style={{ gap: 14 }}>
          <label className="ep-field">
            <span>{t(prompt.prompt)}</span>
            <textarea className="ep-input ep-autogrow" rows={3} maxLength={10000} value={text} onChange={(e) => write(e.target.value)} placeholder={t("Écris comme ça vient")} />
          </label>
          {text.trim() && (
            <div className="ep-journal-foot">
              <div role="radiogroup" aria-label={t("Ta journée")}>
                {MOODS.map((m) => (
                  <button key={m.value} type="button" role="radio" aria-checked={mood === m.value} aria-label={t(m.label)} onClick={() => setMood(mood === m.value ? null : m.value)}><Glyph value={m.emoji} size={22} /></button>
                ))}
              </div>
              <button type="button" className="ep-btn-primary" onClick={() => void save()}>{t("Garder")}</button>
            </div>
          )}
        </div>
      </section>

      {list.length > 0 && (
        <section className="ep-sec">
          <div className="ep-group" data-plain>
            {list.map((e) => (
              <button key={e.id} type="button" className="ep-group-row" {...hold(e)} onClick={() => setOpen({ entry: e, text: e.content })}>
                <span className="ep-group-text">
                  <small>{formatIsoFr(e.entry_date, { day: "numeric", month: "long" })}{e.prompt_key && JOURNAL_LABELS[e.prompt_key] ? `, ${t(JOURNAL_LABELS[e.prompt_key])}` : ""}</small>
                  <strong className="ep-clamp-2">{preview(e)}</strong>
                </span>
                {e.mood != null && <Glyph value={MOODS[e.mood - 1]?.emoji} size={20} className="ep-group-icon" label={t(MOODS[e.mood - 1]?.label ?? "")} />}
              </button>
            ))}
          </div>
        </section>
      )}
      {menu}

      {open && (
        <Sheet
          label={t("Modifier")}
          onClose={() => void edit(open.entry, open.text)}
          footer={<button type="button" className="ep-btn-primary" onClick={() => void edit(open.entry, open.text)}>{t("OK")}</button>}
        >
          <label className="ep-field" style={{ paddingTop: 18 }}>
            <span style={{ paddingRight: 52 }}>{formatIsoFr(open.entry.entry_date, { weekday: "long", day: "numeric", month: "long" })}</span>
            <textarea className="ep-input ep-autogrow ep-selectable" style={{ maxHeight: "50vh" }} rows={6} maxLength={10000} value={open.text} onChange={(e) => setOpen({ ...open, text: e.target.value })} />
          </label>
        </Sheet>
      )}
    </>
  );
}
