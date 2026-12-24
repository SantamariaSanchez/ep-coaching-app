"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, CalendarClock, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import LiveForm, { type LiveClient } from "@/components/live/LiveForm";
import { LIVE_TYPE_ICONS } from "@/components/live/live-icons";
import { cancelLiveEvent, deleteLiveEvent, updateLiveRecap } from "@/app/dashboard/coach/live/actions";
import { toggleRsvp } from "@/app/dashboard/client/live/actions";
import { LIVE_TYPE_LABELS, isOneToOneType, isWithinJoinWindow, type LiveEvent } from "@/lib/live-types";
import { capitalize, formatCountdown, formatRelativeLiveDate } from "@/lib/live-time";
import { safeAction } from "@/lib/safe-action";

// Le coach lit « Appel avec Léa », elle lit « Appel avec ton coach ».
const AUTO = /^(Appel d'onboarding|Appel|Suivi de la semaine|Suivi hebdo|Suivi|Audit|Point rapide|1:1) avec .+$/;
const end = (e: LiveEvent) => new Date(e.starts_at).getTime() + e.duration_minutes * 60_000;

/** Le prochain en grand, les suivants en liste, les passés avec leurs notes. */
export default function LiveList({ events, basePath, coach, openRecapId, children }: {
  events: LiveEvent[];
  basePath: string;
  /** Présent côté coach : ce qu'il faut pour programmer et modifier. */
  coach?: { clients: LiveClient[] };
  /** Live que le coach vient de terminer : ses notes s'ouvrent toutes seules. */
  openRecapId?: string | null;
  /** Avant les passés : ce qu'on peut réserver ou régler. */
  children?: React.ReactNode;
}) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(openRecapId ?? null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recap, setRecap] = useState<Record<string, string>>({});
  const [coming, setComing] = useState<Record<string, boolean>>({});
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(i); }, []);

  const upcoming = events.filter((e) => e.status === "scheduled" && end(e) + 30 * 60_000 > now).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = events.filter((e) => !upcoming.includes(e)).sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const next = upcoming[0];
  const open = events.find((e) => e.id === openId);
  const joinable = (e: LiveEvent) => e.status === "scheduled" && isWithinJoinWindow(e, now);
  const when = (e: LiveEvent) => { const s = new Date(e.starts_at).getTime(); return s <= now && end(e) > now ? `${t("En cours depuis")} ${formatCountdown(now - s)}` : capitalize(formatRelativeLiveDate(e.starts_at)); };
  const name = (e: LiveEvent) => coach ? e.title : e.title.replace(AUTO, (_, k: string) => `${k === "1:1" ? "Appel" : k} ${t("avec ton coach")}`);
  const who = (e: LiveEvent) => coach && isOneToOneType(e.type) ? e.invited_client_name : e.guest_name;

  async function run(action: () => Promise<{ error?: string }>, ok?: string) {
    setBusy(true);
    const res = await safeAction(action);
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return false; }
    if (ok) toast(t(ok));
    router.refresh();
    return true;
  }
  async function cancel(e: LiveEvent) {
    if (!(await confirm(t("Annuler ce rendez-vous ? Les participants seront prévenus."), { confirmLabel: t("Annuler le rendez-vous"), cancelLabel: t("Garder") }))) return;
    if (await run(() => cancelLiveEvent(e.id), "C'est annulé")) setOpenId(null);
  }
  async function remove(e: LiveEvent) {
    const live = upcoming.includes(e);
    if (!(await confirm(t(live ? "Supprimer ce rendez-vous ? Les participants seront prévenus." : "Supprimer ce rendez-vous et ses notes ?"), { confirmLabel: t("Supprimer"), cancelLabel: t("Garder") }))) return;
    if (await run(() => deleteLiveEvent(e.id))) setOpenId(null);
  }
  async function rsvp(e: LiveEvent) {
    const v = !(coming[e.id] ?? !!e.has_rsvped);
    setComing((c) => ({ ...c, [e.id]: v }));
    if (!(await run(() => toggleRsvp(e.id)))) setComing((c) => ({ ...c, [e.id]: !v }));
  }

  const [hold, holdMenu] = useHoldMenu<LiveEvent>((e) => ({
    title: name(e),
    actions: coach
      ? [
        { label: upcoming.includes(e) ? "Modifier" : "Mes notes", icon: Pencil, run: () => setOpenId(e.id) },
        ...(upcoming.includes(e) ? [{ label: "Annuler le rendez-vous", icon: Ban, run: () => void cancel(e) }] : []),
        { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(e) },
      ]
      : [{ label: "Ouvrir", icon: CalendarClock, run: () => setOpenId(e.id) }],
  }));

  const row = (e: LiveEvent) => {
    const Icon = LIVE_TYPE_ICONS[e.type];
    const n = e.rsvp_count ?? 0;
    return (
      <button key={e.id} type="button" className="ep-group-row" {...hold(e)} onClick={() => setOpenId(e.id)}>
        <span className="ep-initial"><Icon size={20} strokeWidth={1.8} aria-hidden /></span>
        <span className="ep-group-text"><strong>{name(e)}</strong><small suppressHydrationWarning>{when(e)}</small></span>
        <span className="ep-group-side">{e.status === "cancelled" ? t("Annulé") : coach && !isOneToOneType(e.type) && n > 0 ? <>{n} <Check size={15} aria-label={t("présentes")} /></> : e.recap ? t("Notes") : null}</span>
      </button>
    );
  };

  return (
    <div className="ep-stack">
      {next ? (
        <section className="ep-hero ep-live-hero">
          <span className="ep-hero-pic"><Pic name="telephone" size={104} bare /></span>
          <button type="button" className="ep-hero-text ep-live-open" {...hold(next)} onClick={() => setOpenId(next.id)}>
            <span className="ep-hero-kicker" suppressHydrationWarning>{when(next)}</span>
            <strong className="ep-hero-title">{name(next)}</strong>
            <span className="ep-hero-meta"><span>{next.duration_minutes} min</span>{!next.title.includes(t(LIVE_TYPE_LABELS[next.type])) && <span>{t(LIVE_TYPE_LABELS[next.type])}</span>}</span>
          </button>
          {joinable(next) && <Link href={`${basePath}/live/${next.id}`} prefetch={false} className="ep-hero-btn">{t("Rejoindre")}</Link>}
        </section>
      ) : (
        <div className="ep-empty"><Pic name="telephone" size={120} />{coach ? <button type="button" className="ep-btn-primary" onClick={() => setAdding(true)}>{t("Programmer un appel")}</button> : <p>{t("Rien de prévu")}</p>}</div>
      )}

      {upcoming.length > 1 && <div className="ep-group">{upcoming.slice(1).map(row)}</div>}
      {coach && next && (
        <button type="button" className="ep-btn-primary ep-live-add" onClick={() => setAdding(true)}><Plus size={20} aria-hidden />{t("Programmer")}</button>
      )}
      {children}
      {past.length > 0 && <section><h2 className="ep-list-title">{t("Passés")}</h2><div className="ep-group" style={{ marginTop: 10 }}>{past.map(row)}</div></section>}
      {holdMenu}

      {adding && coach && (
        <Sheet label={t("Programmer")} onClose={() => setAdding(false)} footer={<button type="submit" form="live-new" disabled={busy} className="ep-btn-primary w-full">{t("Programmer")}</button>}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52, marginBottom: 18 }}>{t("Programmer")}</h2>
          <LiveForm id="live-new" clients={coach.clients} onBusy={setBusy} onDone={() => { setAdding(false); router.refresh(); }} />
        </Sheet>
      )}

      {open && (() => {
        const live = upcoming.includes(open), notes = !live && open.status !== "cancelled";
        const going = coming[open.id] ?? !!open.has_rsvped;
        return (
          <Sheet key={open.id} label={name(open)} onClose={() => setOpenId(null)}
            footer={live && coach ? <button type="submit" form="live-edit" disabled={busy} className="ep-btn-primary w-full">{t("Enregistrer")}</button>
              : live && joinable(open) ? <Link href={`${basePath}/live/${open.id}`} prefetch={false} className="ep-btn-primary w-full">{t("Rejoindre")}</Link>
              : live && !isOneToOneType(open.type) ? <button type="button" disabled={busy} className="ep-btn-primary w-full" data-done={going || undefined} onClick={() => void rsvp(open)}>{going && <Check size={19} aria-hidden />}{t(going ? "J'y serai" : "Je viens")}</button>
              : undefined}>
            <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{name(open)}</h2>
            <p className="ep-sheet-sub">{when(open)}, {open.duration_minutes} min{who(open) && !open.title.includes(who(open)!.split(" ")[0]) ? `, ${who(open)}` : ""}</p>
            {live && coach && <div style={{ marginTop: 20 }}><LiveForm id="live-edit" event={open} clients={coach.clients} onBusy={setBusy} onDone={() => { setOpenId(null); router.refresh(); }} /></div>}
            {(!coach || !live) && open.description && <p className="ep-live-text">{open.description}</p>}
            {live && !coach && !joinable(open) && <p className="ep-live-text">{t("Le bouton pour rejoindre s'ouvre ici 10 minutes avant.")}</p>}
            {live && !coach && isOneToOneType(open.type) && <div className="ep-live-end"><Link href="/dashboard/client/messages" className="ep-link-quiet">{t("Changer l'heure")}</Link></div>}
            {notes && (coach
              ? <textarea className="ep-input" style={{ marginTop: 20 }} rows={7} autoFocus={openRecapId === open.id} placeholder={t("Ce qu'on s'est dit. Elle le retrouve ici.")} aria-label={t("Notes")} value={recap[open.id] ?? open.recap ?? ""} onChange={(ev) => setRecap((r) => ({ ...r, [open.id]: ev.target.value }))} onBlur={(ev) => { if (ev.target.value !== (open.recap ?? "")) void run(() => updateLiveRecap(open.id, ev.target.value), "Noté"); }} />
              : open.recap && <p className="ep-live-text ep-selectable">{open.recap}</p>)}
            {coach && (
              <div className="ep-live-end">
                {live && <button type="button" className="ep-link-danger" onClick={() => void cancel(open)}><Ban size={18} aria-hidden />{t("Annuler le rendez-vous")}</button>}
                <button type="button" className="ep-link-danger" onClick={() => void remove(open)}><Trash2 size={18} aria-hidden />{t("Supprimer")}</button>
              </div>
            )}
          </Sheet>
        );
      })()}
    </div>
  );
}
