import MindsetView from "@/components/ui/MindsetView";
import { getFocusHabit, getJournalEntries } from "@/utils/mindset";
import { todayInParis } from "@/lib/dates";

// « Mental » : le même écran pour une membre et pour le coach dans « Moi ».
export async function MindsetPage({ userId }: { userId: string }) {
  const today = todayInParis();
  const [focus, entries] = await Promise.all([getFocusHabit(userId, today), getJournalEntries(userId, 60)]);
  return <MindsetView today={today} focus={focus} entries={entries} />;
}
