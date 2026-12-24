"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import type { AgentTask } from "@/utils/ai-agents";
import { markAssistantTaskDone } from "@/app/dashboard/coach/assistant/actions";
import { safeAction } from "@/lib/safe-action";

export default function AssistantTaskList({ initialTasks }: { initialTasks: AgentTask[] }) {
  const tr = useT();
  const [tasks, setTasks] = useState(initialTasks.filter((t) => t.status !== "fait"));
  const [isPending, startTransition] = useTransition();

  function markDone(taskId: string) {
    const backup = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    startTransition(async () => {
      const result = await safeAction(() => markAssistantTaskDone(taskId));
      if (result.error) setTasks(backup);
    });
  }

  if (tasks.length === 0) {
    return (
      <p className="text-[11.5px] text-(--ep-muted) italic">
        {tr("Rien à signaler pour l'instant, ton assistant garde un œil dessus chaque jour.")}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {tasks.map((task) => (
        <div key={task.id} className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl px-4 py-3 flex items-start gap-3">
          <button
            type="button"
            onClick={() => markDone(task.id)}
            disabled={isPending}
            title={tr("Marquer comme fait")}
            aria-label={tr("Marquer comme fait")}
            className="flex-shrink-0 w-5 h-5 mt-0.5 rounded border border-(--ep-line)/40 flex items-center justify-center hover:bg-(--ep-ok) hover:border-(--ep-ok) transition-colors group"
          >
            <Check size={12} className="text-transparent group-hover:text-(--ep-okbg)" strokeWidth={3} />
          </button>
          <div className="min-w-0">
            <p className="text-[12.5px] font-semibold text-(--ep-strong) leading-snug">{task.title}</p>
            {task.description && (
              <p className="text-[11px] text-(--ep-muted) mt-1 leading-relaxed">{task.description}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
