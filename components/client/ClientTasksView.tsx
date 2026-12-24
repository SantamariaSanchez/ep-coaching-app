"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import Glyph from "@/components/ui/Glyph";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { createClientSupabase } from "@/lib/supabase-client";
import type { ClientTask } from "@/utils/tasks";

const DONE_SHOWN = 15;

/** Ce que le coach a demandé : on touche, c'est fait, on peut revenir dessus. */
export default function ClientTasksView() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [tasks, setTasks] = useState<ClientTask[] | null>(null);
  const [supabase] = useState(createClientSupabase);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      // Session expirée depuis le chargement : retour à la connexion plutôt
      // qu'un squelette sans fin.
      if (!user) { router.replace("/auth/client"); return; }
      const { data } = await supabase.from("client_tasks").select("*").eq("client_id", user.id).order("created_at", { ascending: false });
      setTasks((data as ClientTask[]) ?? []);
    });
  }, [supabase, router]);

  async function set(task: ClientTask, done: boolean) {
    const patch = { status: done ? "done" : "pending", completed_at: done ? new Date().toISOString() : null } as Pick<ClientTask, "status" | "completed_at">;
    const apply = (p: Pick<ClientTask, "status" | "completed_at">) => setTasks((prev) => (prev ?? []).map((x) => (x.id === task.id ? { ...x, ...p } : x)));
    navigator.vibrate?.(6);
    apply(patch);
    const { error } = await supabase.from("client_tasks").update(patch).eq("id", task.id);
    if (error) { apply({ status: task.status, completed_at: task.completed_at }); toast(t("Ça n'a pas marché, réessaie."), { error: true }); }
  }

  const row = (task: ClientTask) => {
    const done = task.status === "done";
    return (
      <button key={task.id} type="button" className="ep-check-row" aria-pressed={done} onClick={() => set(task, !done)}>
        <span className="ep-task-label"><Glyph value={task.icon} /><strong>{task.label}</strong></span>
        <i aria-hidden>{done && <Check size={16} strokeWidth={2.6} />}</i>
      </button>
    );
  };

  const pending = tasks?.filter((x) => x.status === "pending") ?? [];
  const done = tasks?.filter((x) => x.status === "done").slice(0, DONE_SHOWN) ?? [];

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Mes tâches")}</h1>
      {!tasks && [0, 1, 2].map((i) => <div key={i} className="ep-skeleton" style={{ height: 60, borderRadius: 18 }} />)}
      {tasks && pending.length === 0 && <p className="ep-group-empty" style={{ textAlign: "center", padding: "48px 16px" }}>{t("Rien à faire pour l'instant.")}</p>}
      {pending.length > 0 && <div className="ep-group">{pending.map(row)}</div>}
      {done.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("C'est fait")}</h2></div>
          <div className="ep-group">{done.map(row)}</div>
        </section>
      )}
    </div>
  );
}
