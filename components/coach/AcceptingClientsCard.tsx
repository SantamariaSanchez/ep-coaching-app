"use client";

import { useState } from "react";
import { Clock, UserPlus } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { ActionRow, SwitchRow } from "@/components/settings/SettingsKit";
import { markWaitlistContacted, toggleAcceptingNewClients } from "@/app/dashboard/coach/profile/actions";
import type { WaitlistEntry } from "@/utils/waitlist";
import { safeAction } from "@/lib/safe-action";

/** Fermé : une nouvelle cliente rejoint la liste d'attente, rangée juste dessous. */
export default function AcceptingClientsCard({ initialAccepting, waitlist }: { initialAccepting: boolean; waitlist: WaitlistEntry[] }) {
  const t = useT();
  const toast = useToast();
  const [accepting, setAccepting] = useState(initialAccepting);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set(waitlist.filter((w) => w.contacted_at).map((w) => w.id)));

  async function change(v: boolean) {
    setAccepting(v);
    const res = await safeAction(() => toggleAcceptingNewClients(v));
    if (res.error) { setAccepting(!v); toast(t(res.error), { error: true }); }
  }
  async function contacted(id: string) {
    setDone((d) => new Set(d).add(id));
    const res = await safeAction(() => markWaitlistContacted(id));
    if (res.error) { setDone((d) => { const n = new Set(d); n.delete(id); return n; }); toast(t(res.error), { error: true }); }
  }

  return (
    <>
      <SwitchRow icon={UserPlus} title={t("Je prends de nouvelles clientes")} on={accepting} onChange={(v) => void change(v)} />
      {waitlist.filter((w) => !done.has(w.id)).map((w) => (
        <ActionRow key={w.id} icon={Clock} title={w.member_name ?? t("Sans nom")} hint={w.note ?? t("En attente d'une place")} side={t("Contactée")} onClick={() => void contacted(w.id)} />
      ))}
    </>
  );
}
