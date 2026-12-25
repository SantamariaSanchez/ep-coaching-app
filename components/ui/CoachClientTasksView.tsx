"use client";

import { useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Glyph from "@/components/ui/Glyph";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { NAG_CHOICES, NAG_ONCE } from "@/lib/task-nag";
import { safeAction } from "@/lib/safe-action";
import type { ClientTask } from "@/utils/tasks";

const IDEAS = [
  { icon: "💊", label: "Prends ta créatine" },
  { icon: "💧", label: "Bois de l'eau" },
  { icon: "⚖️", label: "Pèse-toi" },
  { icon: "📸", label: "Envoie tes photos" },
  { icon: "🍽️", label: "Note ton repas" },
];
const WORDS = ["Juste ta séance aujourd'hui, le reste attendra.", "Même courte, ta séance compte.", "Ta semaine est bonne, garde le rythme."];

const nagLabel = (m: number) => (m === NAG_ONCE ? "1 fois" : m >= 1440 ? "1 fois par jour" : "Toutes les 2 h");
const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** Un petit mot ou un rappel, envoyé 1 fois ou relancé en journée. */
export default function CoachClientTasksView({ clientId, initialTasks, createClientTask, deleteClientTask, sendMotivationMessage }: {
  clientId: string;
  initialTasks: ClientTask[];
  createClientTask: (clientId: string, label: string, icon: string, nagMinutes: number) => Promise<{ error?: string }>;
  deleteClientTask: (clientId: string, taskId: string) => Promise<{ error?: string }>;
  sendMotivationMessage: (clientId: string, message: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const [tasks, setTasks] = useState(initialTasks);
  const [synced, setSynced] = useState(initialTasks);
  if (synced !== initialTasks) { setSynced(initialTasks); setTasks(initialTasks); }
  const [label, setLabel] = useState("");
  const [every, setEvery] = useState(NAG_ONCE);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(text: string, icon: string, minutes: number) {
    setBusy(true);
    const res = await safeAction(() => createClientTask(clientId, text, icon, minutes));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return false; }
    const now = new Date().toISOString();
    setTasks((prev) => [{ id: `tmp-${now}`, client_id: clientId, created_by: null, label: text, icon, status: "pending", nag_minutes: minutes, last_notified_at: now, completed_at: null, created_at: now }, ...prev]);
    return true;
  }
  async function send() {
    const text = label.trim();
    if (await add(text, IDEAS.find((i) => t(i.label) === text)?.icon ?? "✅", every)) { setLabel(""); toast(t("Rappel envoyé")); }
  }
  async function drop(task: ClientTask) {
    const before = tasks;
    setTasks((prev) => prev.filter((x) => x.id !== task.id));
    const res = await safeAction(() => deleteClientTask(clientId, task.id));
    if (res.error) { setTasks(before); toast(t(res.error), { error: true }); return; }
    toast(t("Rappel supprimé"), task.status === "pending" ? { actionLabel: t("Annuler"), onAction: () => void add(task.label, task.icon, task.nag_minutes) } : undefined);
  }
  async function write() {
    setBusy(true);
    const res = await safeAction(() => sendMotivationMessage(clientId, word.trim()));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setWord("");
    toast(t("Envoyé"));
  }
  const [hold, menu] = useHoldMenu<ClientTask>((x) => ({ title: x.label, actions: [{ label: t("Supprimer"), icon: Trash2, danger: true, run: () => void drop(x) }] }));

  return (
    <div className="ep-stack">
      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Un rappel")}</h2></div>
        <div className="ep-form" style={{ gap: 12 }}>
          <input className="ep-input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("Prends ta créatine")} aria-label={t("Rappel")} />
          <div className="ep-chips">{IDEAS.map((i) => <button key={i.label} type="button" className="ep-chip" onClick={() => setLabel(t(i.label))}>{t(i.label)}</button>)}</div>
          <div style={{ display: "flex", gap: 10 }}>
            <Select value={every} onChange={(e) => setEvery(Number(e.target.value))} aria-label={t("Combien de fois")}>
              {NAG_CHOICES.map((m) => <option key={m} value={m}>{t(nagLabel(m))}</option>)}
            </Select>
            <button type="button" className="ep-btn-primary" style={{ flex: 1 }} disabled={busy || !label.trim()} onClick={() => void send()}>{t("Envoyer")}</button>
          </div>
        </div>
        {tasks.length > 0 && (
          <ul className="ep-group" style={{ marginTop: 16 }}>
            {[...tasks.filter((x) => x.status === "pending"), ...tasks.filter((x) => x.status === "done").slice(0, 10)].map((x) => (
              <li key={x.id} className="ep-group-row" {...hold(x)}>
                {x.status === "done" ? <Check size={20} className="ep-group-icon" style={{ color: "var(--ep-ok)" }} aria-label={t("Fait")} /> : <Glyph value={x.icon} size={20} />}
                <span className="ep-group-text"><strong>{x.label}</strong></span>
                <span className="ep-group-side">{x.status === "done" ? (x.completed_at ? day(x.completed_at) : t("Fait")) : x.nag_minutes ? t(nagLabel(x.nag_minutes)) : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Un petit mot")}</h2></div>
        <div className="ep-form" style={{ gap: 12 }}>
          <textarea className="ep-input ep-autogrow" rows={2} value={word} onChange={(e) => setWord(e.target.value)} placeholder={t(WORDS[0])} aria-label={t("Un petit mot")} />
          <div className="ep-chips">{WORDS.map((w) => <button key={w} type="button" className="ep-chip" onClick={() => setWord(t(w))}>{t(w)}</button>)}</div>
          <button type="button" className="ep-btn-primary" disabled={busy || !word.trim()} onClick={() => void write()}>{t("Envoyer")}</button>
        </div>
      </section>
      {menu}
    </div>
  );
}
