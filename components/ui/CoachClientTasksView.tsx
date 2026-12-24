"use client";
import Glyph from "@/components/ui/Glyph";
import Select from "@/components/ui/Select";
import { durationLabel } from "@/lib/agenda-engine";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useEffect } from "react";
import { Bell, CheckCircle2, Clock, Plus, Send, Trash2 } from "lucide-react";
import type { ClientTask } from "@/utils/tasks";

const TASK_SUGGESTIONS = [
  { icon: "💊", label: "Prends ta créatine" },
  { icon: "💊", label: "Prends tes compléments" },
  { icon: "💧", label: "Bois de l'eau" },
  { icon: "⚖️", label: "Pèse-toi" },
  { icon: "📸", label: "Envoie tes photos" },
  { icon: "🍽️", label: "Logge ton repas" },
];

const NAG_OPTIONS = [15, 30, 60, 120];

const MOTIVATION_SUGGESTIONS = [
  "Dernière tâche de la journée, et t'as fini.",
  "Ta semaine est bonne, garde le rythme.",
  "Juste ta séance aujourd'hui, le reste attendra.",
  "Même courte, ta séance compte.",
];

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "jamais";
  const mins = Math.round((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `il y a ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `il y a ${hours}h`;
  return `il y a ${Math.round(hours / 24)}j`;
}

export default function CoachClientTasksView({
  clientId,
  initialTasks,
  createClientTask,
  deleteClientTask,
  sendMotivationMessage,
}: {
  clientId: string;
  initialTasks: ClientTask[];
  createClientTask: (
    clientId: string,
    label: string,
    icon: string,
    nagMinutes: number
  ) => Promise<{ error?: string }>;
  deleteClientTask: (clientId: string, taskId: string) => Promise<{ error?: string }>;
  sendMotivationMessage: (clientId: string, message: string) => Promise<{ error?: string }>;
}) {
  const tr = useT();
  const [tasks, setTasks] = useState(initialTasks);

  // MASTERCLASS.md Axe E : resynchronise depuis le serveur quand
  // initialTasks change (même piège que todayLogs dans ClientNutritionView —
  // useState ne reprend jamais un nouveau prop après le premier rendu).
  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);
  const [label, setLabel] = useState("");
  const [icon, setIcon] = useState("✅");
  const [nagMinutes, setNagMinutes] = useState(30);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [motivationText, setMotivationText] = useState("");
  const [sendingMotivation, setSendingMotivation] = useState(false);
  const [motivationResult, setMotivationResult] = useState<string | null>(null);

  async function handleCreate() {
    if (!label.trim()) return;
    setCreating(true);
    setCreateError(null);
    const result = await createClientTask(clientId, label.trim(), icon, nagMinutes);
    setCreating(false);
    if (result.error) {
      setCreateError(result.error);
      return;
    }
    setTasks((prev) => [
      {
        id: `optimistic-${Date.now()}`,
        client_id: clientId,
        created_by: null,
        label: label.trim(),
        icon,
        status: "pending",
        nag_minutes: nagMinutes,
        last_notified_at: new Date().toISOString(),
        completed_at: null,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    setLabel("");
    setIcon("✅");
    setNagMinutes(30);
  }

  async function handleDelete(taskId: string) {
    const idx = tasks.findIndex((t) => t.id === taskId);
    const backup = tasks[idx];
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    const result = await deleteClientTask(clientId, taskId);
    // MASTERCLASS.md Axe B : suppression optimiste jamais annulée en cas
    // d'échec serveur — la tâche restait invisible jusqu'au prochain
    // chargement complet même si elle n'avait pas vraiment été supprimée.
    if (result.error && backup) {
      setTasks((prev) => {
        const next = [...prev];
        next.splice(Math.min(idx, next.length), 0, backup);
        return next;
      });
    }
  }

  async function handleSendMotivation(text: string) {
    if (!text.trim()) return;
    setSendingMotivation(true);
    setMotivationResult(null);
    const result = await sendMotivationMessage(clientId, text.trim());
    setSendingMotivation(false);
    setMotivationResult(result.error ?? "Message envoyé !");
    if (!result.error) setMotivationText("");
  }

  const pending = tasks.filter((t) => t.status === "pending");
  const done = tasks.filter((t) => t.status === "done");

  return (
    <div className="space-y-6">
      {/* ── Create task ── */}
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
          {tr("Nouveau rappel")}
        </p>

        <div className="flex flex-wrap gap-2 mb-3">
          {TASK_SUGGESTIONS.map((s) => (
            <button
              key={s.label}
              onClick={() => {
                setLabel(s.label);
                setIcon(s.icon);
              }}
              className="text-xs font-medium px-3 py-1.5 rounded-full border border-(--ep-line)/25 text-(--ep-ink)/60 hover:border-(--ep-accent)/50 hover:text-(--ep-strong) transition-colors"
            >
              <Glyph value={s.icon} /> {s.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 mb-3">
          <input
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            aria-label={tr("Icône")}
            className={inputCls + " w-14 text-center"}
            maxLength={2}
          />
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={tr("Ex. Prends ta créatine")} aria-label={tr("Intitulé de la tâche")}
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
              {tr("Relance toutes les")}
            </span>
            <Select
              value={nagMinutes}
              onChange={(e) => setNagMinutes(parseInt(e.target.value))}
              aria-label={tr("Relance toutes les")}
              className={inputCls + " w-auto py-1.5"}
            >
              {NAG_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {durationLabel(m)}
                </option>
              ))}
            </Select>
          </div>
          <button
            onClick={handleCreate}
            disabled={!label.trim() || creating}
            className="inline-flex items-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2 rounded-lg disabled:opacity-40 transition-colors"
          >
            <Plus size={13} />
            {creating ? tr("Envoi…") : tr("Envoyer")}
          </button>
        </div>
        {createError && <p className="text-xs text-red-400 mt-2">{createError}</p>}
      </div>

      {/* ── Pending tasks ── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
          {tr("En attente (")}{pending.length})
        </p>
        {pending.length === 0 ? (
          <p className="text-xs text-(--ep-muted) italic">{tr("Aucun rappel en attente.")}</p>
        ) : (
          <div className="space-y-2">
            {pending.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Glyph value={t.icon} size={20} />
                  <div>
                    <p className="text-sm font-semibold text-(--ep-strong)">{t.label}</p>
                    <p className="text-[11px] text-(--ep-muted) flex items-center gap-1">
                      <Bell size={9} />{" "}{tr("relance /")}{" "}{t.nag_minutes}{" "}{tr("min · dernière")}{" "}{timeAgo(t.last_notified_at)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(t.id)}
                  aria-label={`Supprimer la tâche ${t.label}`}
                  className="text-(--ep-muted) hover:text-red-500 transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Done tasks ── */}
      {done.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
            {tr("Terminés (")}{done.length})
          </p>
          <div className="space-y-2">
            {done.slice(0, 10).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between bg-(--ep-s1)/50 border border-green-500/15 rounded-xl px-4 py-2.5 opacity-70"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 size={15} className="text-green-400" />
                  <p className="text-sm text-(--ep-strong)/70">{t.label}</p>
                </div>
                <span className="text-[11px] text-(--ep-muted) flex items-center gap-1">
                  <Clock size={9} /> {timeAgo(t.completed_at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Motivation message ── */}
      <div className="bg-(--ep-s1) border border-(--ep-line)/40 rounded-xl p-5">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3">
          {tr("Message de motivation")}
        </p>
        <div className="flex flex-wrap gap-2 mb-3">
          {MOTIVATION_SUGGESTIONS.map((m) => (
            <button
              key={m}
              onClick={() => handleSendMotivation(m)}
              disabled={sendingMotivation}
              className="text-xs font-medium px-3 py-1.5 rounded-full border border-(--ep-line)/25 text-(--ep-ink)/60 hover:border-(--ep-accent)/50 hover:text-(--ep-strong) transition-colors disabled:opacity-40"
            >
              {m}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={motivationText}
            onChange={(e) => setMotivationText(e.target.value)}
            placeholder={tr("Écris ton propre message…")} aria-label={tr("Écris ton propre message…")}
            className={inputCls}
          />
          <button
            onClick={() => handleSendMotivation(motivationText)}
            disabled={!motivationText.trim() || sendingMotivation}
            aria-label={tr("Envoyer le message")}
            className="inline-flex items-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2 rounded-lg disabled:opacity-40 transition-colors flex-shrink-0"
          >
            <Send size={13} />
          </button>
        </div>
        {motivationResult && (
          <p className="text-xs mt-2 text-(--ep-muted)">{motivationResult}</p>
        )}
      </div>
    </div>
  );
}
