import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isBlockTimeAlreadyPastToday } from "@/lib/schedule-time";

// L'agenda suit le programme : quand les séances changent, les blocs
// récurrents « Séance : X » sont renommés, déplacés, ajoutés ou retirés pour
// coller aux nouveaux jours. Personne n'a de bloc « Séance : » : on ne crée
// rien. Un bloc où la personne a écrit une note ou des tâches n'est jamais
// supprimé.

interface Block {
  id: string;
  label: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  color: string;
  icon: string | null;
  notes: string | null;
  tasks: string[] | null;
  notify: boolean;
}

export async function syncSessionBlocks(supabase: SupabaseClient, ownerId: string, days: { day_label: string; weekday?: number | null }[]): Promise<void> {
  const { data, error } = await supabase
    .from("schedule_blocks")
    .select("id, label, day_of_week, start_time, end_time, color, icon, notes, tasks, notify")
    .eq("owner_id", ownerId)
    .is("specific_date", null)
    .ilike("label", "Séance : %")
    .order("day_of_week");
  // Second filtre ici : on supprime des blocs plus bas, jamais un autre qu'une séance.
  const blocks = ((data as Block[] | null) ?? []).filter((b) => b.label.startsWith("Séance : "));
  if (error || blocks.length === 0) return;
  const model = blocks[0];
  const used = new Set<string>();
  const jobs: PromiseLike<unknown>[] = [];
  for (const d of days) {
    if (!d.weekday) continue;
    const label = `Séance : ${d.day_label}`;
    const here = blocks.find((b) => b.day_of_week === d.weekday && !used.has(b.id));
    if (here) {
      used.add(here.id);
      if (here.label !== label) jobs.push(supabase.from("schedule_blocks").update({ label }).eq("id", here.id).eq("owner_id", ownerId));
      continue;
    }
    jobs.push(
      supabase.from("schedule_blocks").insert({
        owner_id: ownerId,
        day_of_week: d.weekday,
        start_time: model.start_time,
        end_time: model.end_time,
        label,
        color: model.color,
        icon: model.icon,
        notes: null,
        tasks: [],
        notify: model.notify,
        last_notified_at: isBlockTimeAlreadyPastToday(d.weekday, model.start_time) ? new Date().toISOString() : null,
      })
    );
  }
  // Sans jour fixe dans le programme, l'agenda reste comme il est.
  if (used.size === 0 && jobs.length === 0) return;
  for (const b of blocks) if (!used.has(b.id) && !b.notes?.trim() && !(b.tasks ?? []).length) jobs.push(supabase.from("schedule_blocks").delete().eq("id", b.id).eq("owner_id", ownerId));
  await Promise.all(jobs);
}
