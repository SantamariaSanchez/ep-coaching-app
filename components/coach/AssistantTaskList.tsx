"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import type { AgentTask } from "@/utils/ai-agents";
import { markAssistantTaskDone } from "@/app/dashboard/coach/assistant/actions";
import { safeAction } from "@/lib/safe-action";

export default function AssistantTaskList({ initialTasks }: { initialTasks: AgentTask[] }) {
  const t = useT();
  const [tasks, setTasks] = useState(initialTasks.filter((x) => x.status !== "fait"));
  const [isPending, startTransition] = useTransition();

  function markDone(taskId: string) {
    const backup = tasks;
    setTasks((prev) => prev.filter((x) => x.id !== taskId));
    startTransition(async () => {
      const result = await safeAction(() => markAssistantTaskDone(taskId));
      if (result.error) setTasks(backup);
    });
  }

  return (
    <div className="ep-group">
      {tasks.map((task) => (
        <div key={task.id} className="ep-group-row">
          <span className="ep-group-text"><strong>{task.title}</strong>{task.description && <small>{task.description}</small>}</span>
          <button type="button" className="ep-round-btn" onClick={() => markDone(task.id)} disabled={isPending} aria-label={t("Marquer comme fait")}><Check size={18} aria-hidden /></button>
        </div>
      ))}
      {tasks.length === 0 && <p className="ep-group-empty">{t("Rien à régler pour l'instant.")}</p>}
    </div>
  );
}
