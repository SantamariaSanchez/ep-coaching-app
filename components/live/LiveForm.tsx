"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import DateField from "@/components/ui/DateField";
import TimeField from "@/components/ui/TimeField";
import Select from "@/components/ui/Select";
import { createLiveEvent, updateLiveEvent } from "@/app/dashboard/coach/live/actions";
import { ALL_LIVE_TYPES, LIVE_TYPE_INFO, LIVE_TYPE_LABELS, isOneToOneType, type LiveEvent, type LiveType } from "@/lib/live-types";
import { addDaysToDateStr, parisDateKey, parisHhmm, parisWallClockToIso } from "@/lib/live-time";
import { todayInParis } from "@/lib/dates";
import { safeAction } from "@/lib/safe-action";

export interface LiveClient { id: string; full_name: string | null }
const DURATIONS: [number, string][] = [[15, "15 min"], [30, "30 min"], [45, "45 min"], [60, "1 h"], [90, "1 h 30"]];

/** Tout sur une fiche : le type, avec qui, quand. Heures de Paris, où que soit le téléphone. */
export default function LiveForm({ id, event, clients, onDone, onBusy }: {
  /** Relie le bouton du bas de la fiche. */
  id: string;
  event?: LiveEvent;
  clients: LiveClient[];
  onDone: () => void;
  onBusy: (b: boolean) => void;
}) {
  const t = useT();
  const toast = useToast();
  const [type, setType] = useState<LiveType>(event?.type ?? "1to1");
  const [clientId, setClientId] = useState(event?.invited_client_id ?? (clients.length === 1 ? clients[0].id : ""));
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [guest, setGuest] = useState(event?.guest_name ?? "");
  const [date, setDate] = useState(event ? parisDateKey(event.starts_at) : addDaysToDateStr(todayInParis(), 1));
  const [time, setTime] = useState(event ? parisHhmm(event.starts_at) : "18:00");
  const [duration, setDuration] = useState(event?.duration_minutes ?? LIVE_TYPE_INFO["1to1"].defaultDuration);
  const one = isOneToOneType(type);
  const first = clients.find((c) => c.id === clientId)?.full_name?.split(" ")[0];
  // Un titre se propose tout seul : elle le voit dans sa notification.
  const auto = one ? (first ? `${t(LIVE_TYPE_LABELS[type])} avec ${first}` : "") : guest.trim() ? `${t(LIVE_TYPE_LABELS[type])} avec ${guest.trim()}` : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const startsAt = parisWallClockToIso(date, time);
    if (one && !clientId) { toast(t("Choisis avec qui"), { error: true }); return; }
    const name = title.trim() || auto;
    if (!name) { toast(t("Donne-lui un titre"), { error: true }); return; }
    if (!startsAt) { toast(t("Date ou heure invalide."), { error: true }); return; }
    onBusy(true);
    const common = { title: name, description, invitedClientId: one ? clientId : null, startsAt, durationMinutes: duration };
    const res = await safeAction(() => event ? updateLiveEvent(event.id, common) : createLiveEvent({ ...common, type, guestName: type === "atelier" ? guest.trim() || null : null }));
    onBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    toast(t(event ? "C'est changé" : "C'est programmé"));
    onDone();
  }

  return (
    <form id={id} onSubmit={(e) => void submit(e)} className="ep-form" style={{ gap: 14 }}>
      {!event && (
        <div className="ep-chips" data-flush>
          {ALL_LIVE_TYPES.map((k) => (
            <button key={k} type="button" className="ep-chip ep-chip-field" aria-pressed={type === k} onClick={() => { setType(k); setDuration(LIVE_TYPE_INFO[k].defaultDuration); }}>{t(LIVE_TYPE_LABELS[k])}</button>
          ))}
        </div>
      )}
      {one && (
        <Select aria-label={t("Avec qui")} className="ep-input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">{t("Avec qui ?")}</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.full_name ?? t("Client")}</option>)}
        </Select>
      )}
      <div className="ep-live-when">
        <DateField value={date} onChange={setDate} label={t("Date")} />
        <TimeField value={time} onChange={setTime} label={t("Heure de Paris")} />
      </div>
      <div className="ep-chips" data-flush role="group" aria-label={t("Durée")}>
        {DURATIONS.map(([m, label]) => <button key={m} type="button" className="ep-chip ep-chip-field" aria-pressed={duration === m} onClick={() => setDuration(m)}>{label}</button>)}
      </div>
      {type === "atelier" && !event && <input className="ep-input" value={guest} onChange={(e) => setGuest(e.target.value)} placeholder={t("Avec un invité ?")} aria-label={t("Avec un invité ?")} />}
      <input className="ep-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={auto || t("Titre")} aria-label={t("Titre")} />
      <textarea className="ep-input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("De quoi on va parler")} aria-label={t("De quoi on va parler")} />
    </form>
  );
}
