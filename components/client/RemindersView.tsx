"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClientSupabase } from "@/lib/supabase-client";
import { BellRing, Pencil, Plus, Trash2 } from "lucide-react";
import Fab from "@/components/ui/Fab";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import TimeField from "@/components/ui/TimeField";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { plain, type PicName } from "@/lib/pics";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Reminder {
  id: string;
  client_id: string;
  label: string;
  time: string;
  days: string[];
  is_active: boolean;
  last_sent_at: string | null;
  created_at: string;
}

const ALL_DAYS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const DAY_LABELS: Record<string, string> = {
  lun: "L", mar: "M", mer: "M", jeu: "J", ven: "V", sam: "S", dim: "D",
};

const SUGGESTIONS = [
  { label: "Se peser", time: "07:00", days: ALL_DAYS },
  { label: "Compléments matin", time: "08:00", days: ALL_DAYS },
  { label: "Noter mes repas", time: "21:00", days: ALL_DAYS },
  { label: "Compléments soir", time: "21:30", days: ALL_DAYS },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

async function checkPushSubscription(userId: string): Promise<boolean> {
  const supabase = createClientSupabase();
  const { data } = await supabase
    .from("push_subscriptions")
    .select("id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  return !!data;
}

async function requestPushPermission(): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const permission = await Notification.requestPermission();
    if (permission !== "granted") return false;

    const existing = await reg.pushManager.getSubscription();
    const sub = existing ?? await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!
      ).buffer as ArrayBuffer,
    });

    await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    });

    return true;
  } catch { return false; }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

/** « Tous les jours », « En semaine », sinon les jours : L M V. */
function daysText(days: string[]): string {
  if (days.length === 7) return "Tous les jours";
  const key = ALL_DAYS.filter((d) => days.includes(d)).join();
  if (key === "lun,mar,mer,jeu,ven") return "En semaine";
  if (key === "sam,dim") return "Le week-end";
  return key;
}

const PICS: [RegExp, PicName][] = [
  [/pes|poids|balance/, "metre"],
  [/complement|vitamine|creatine|\beau\b|boire/, "gourde"],
  [/repas|mang|nutrition|petit-dej|dejeuner|diner|collation/, "bol"],
  [/seance|entrain|muscu|sport|salle/, "haltere"],
  [/dorm|couch|sommeil|nuit/, "lune"],
  [/pas\b|march/, "basket"],
  [/course|frigo/, "courses"],
  [/photo/, "photo"],
  [/bilan/, "bilan"],
];
const reminderPic = (label: string): PicName => PICS.find(([re]) => re.test(plain(label)))?.[1] ?? "cloche";

type FormState = { label: string; time: string; days: string[] };

function ReminderSheet({ initial, editing, saving, onSave, onClose }: { initial: FormState; editing: boolean; saving: boolean; onSave: (d: FormState) => void; onClose: () => void }) {
  const t = useT();
  const [f, setF] = useState(initial);
  const toggle = (d: string) => setF((x) => {
    const days = x.days.includes(d) ? x.days.filter((y) => y !== d) : ALL_DAYS.filter((y) => y === d || x.days.includes(y));
    return days.length ? { ...x, days } : x;
  });
  return (
    <Sheet
      label={t(editing ? "Modifier le rappel" : "Nouveau rappel")}
      onClose={onClose}
      footer={<button type="submit" form="rappel" disabled={saving || !f.label.trim() || !f.time} className="ep-btn-primary w-full disabled:opacity-50">{t("Enregistrer")}</button>}
    >
      <form id="rappel" className="ep-form" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, label: f.label.trim() }); }}>
        <div className="ep-rem-when"><TimeField value={f.time} onChange={(time) => setF({ ...f, time })} label={t("Heure")} placeholder="--:--" /></div>
        <input className="ep-build-input" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} maxLength={80} placeholder={t("Me peser, prendre ma créatine…")} aria-label={t("Nom du rappel")} />
        <div className="ep-days" role="group" aria-label={t("Jours")}>
          {ALL_DAYS.map((d) => <button key={d} type="button" aria-pressed={f.days.includes(d)} aria-label={d} onClick={() => toggle(d)}>{DAY_LABELS[d]}</button>)}
        </div>
      </form>
    </Sheet>
  );
}

const LOST = "Pas de réseau, réessaie.";

export default function RemindersView() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [list, setList] = useState<Reminder[] | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [hasPush, setHasPush] = useState<boolean | null>(null);
  const [form, setForm] = useState<{ id: string | null; data: FormState } | null>(null);
  const [saving, setSaving] = useState(false);
  const waiting = useRef(new Map<string, () => void>());
  const [supabase] = useState(() => createClientSupabase());

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) { router.replace("/auth/client"); return; }
      setUserId(user.id);
      const [{ data }, push] = await Promise.all([
        supabase.from("reminders").select("*").eq("client_id", user.id).order("time"),
        checkPushSubscription(user.id),
      ]);
      setList((data as Reminder[]) ?? []);
      setHasPush(push);
    });
    // Page quittée avant la fin du délai : ce qui est supprimé le reste.
    const w = waiting.current;
    return () => { w.forEach((run) => run()); w.clear(); };
  }, [supabase, router]);

  const sort = (l: Reminder[]) => [...l].sort((a, b) => a.time.localeCompare(b.time));

  async function save(id: string | null, data: FormState) {
    if (!userId) return;
    setSaving(true);
    const q = id ? supabase.from("reminders").update(data).eq("id", id) : supabase.from("reminders").insert({ client_id: userId, ...data });
    const { data: rem } = await q.select().single();
    setSaving(false);
    if (!rem) { toast(t(LOST), { error: true }); return; }
    setList((l) => sort([...(l ?? []).filter((r) => r.id !== id), rem as Reminder]));
    setForm(null);
  }

  async function toggle(r: Reminder) {
    const put = (on: boolean) => setList((l) => (l ?? []).map((x) => (x.id === r.id ? { ...x, is_active: on } : x)));
    put(!r.is_active);
    const { error } = await supabase.from("reminders").update({ is_active: !r.is_active }).eq("id", r.id);
    if (error) { put(r.is_active); toast(t(LOST), { error: true }); }
  }

  function remove(r: Reminder) {
    setList((l) => (l ?? []).filter((x) => x.id !== r.id));
    const back = () => setList((l) => sort([...(l ?? []), r]));
    const run = () => {
      waiting.current.delete(r.id);
      void supabase.from("reminders").delete().eq("id", r.id).then(({ error }) => { if (error) { back(); toast(t(LOST), { error: true }); } });
    };
    const timer = setTimeout(run, 8000);
    waiting.current.set(r.id, () => { clearTimeout(timer); run(); });
    toast(t("Rappel supprimé."), { onAction: () => { clearTimeout(timer); waiting.current.delete(r.id); back(); } });
  }

  const edit = (r: Reminder) => setForm({ id: r.id, data: { label: r.label, time: r.time.slice(0, 5), days: r.days } });
  const [hold, holdMenu] = useHoldMenu<Reminder>((r) => ({
    title: r.label,
    actions: [
      { label: "Modifier", icon: Pencil, run: () => edit(r) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => remove(r) },
    ],
  }));

  if (!list) return <div className="ep-page-medium ep-stack px-4 py-4">{[0, 1, 2].map((i) => <div key={i} className="ep-skeleton" style={{ height: 72, borderRadius: 18 }} />)}</div>;

  const blank: FormState = { label: "", time: "08:00", days: ALL_DAYS };
  const ideas = SUGGESTIONS.filter((s) => !list.some((r) => r.label === s.label));
  const line = (days: string[]) => { const d = daysText(days); return /^[A-Z]/.test(d) ? t(d) : d.split(",").join(" "); };
  return (
    <div className="ep-page-medium ep-stack px-4 py-4 page-transition">
      <h1 className="sr-only">{t("Mes rappels")}</h1>
      {hasPush === false && (
        <button type="button" className="ep-alert-line ep-alert-act" onClick={async () => setHasPush(await requestPushPermission())}>
          <BellRing size={20} aria-hidden /><span>{t("Active les notifications")}</span><strong>{t("Activer")}</strong>
        </button>
      )}
      {list.length > 0 && (
        <div className="ep-group" data-pics>
          {list.map((r) => (
            <div key={r.id} className="ep-group-row" data-off={!r.is_active || undefined}>
              <button type="button" className="ep-rem-open" {...hold(r)} onClick={() => edit(r)}>
                <Pic name={reminderPic(r.label)} size={48} />
                <span className="ep-group-text"><strong>{r.label}</strong><small>{r.time.slice(0, 5)} · {line(r.days)}</small></span>
              </button>
              <button type="button" role="switch" aria-checked={r.is_active} aria-label={r.label} className="ep-switch" onClick={() => void toggle(r)}><i /></button>
            </div>
          ))}
        </div>
      )}
      {ideas.length > 0 && list.length < 3 && (
        <div className="ep-group" data-pics>
          {ideas.map((s) => (
            <button key={s.label} type="button" className="ep-group-row" onClick={() => setForm({ id: null, data: { ...s } })}>
              <Pic name={reminderPic(s.label)} size={48} />
              <span className="ep-group-text"><strong style={{ fontWeight: 400 }}>{t(s.label)}</strong><small>{s.time}</small></span>
              <Plus size={20} aria-hidden />
            </button>
          ))}
        </div>
      )}
      {holdMenu}
      {!form && <Fab onClick={() => setForm({ id: null, data: blank })} label={t("Nouveau rappel")}><Plus size={24} aria-hidden /></Fab>}
      {form && <ReminderSheet key={form.id ?? form.data.label} initial={form.data} editing={!!form.id} saving={saving} onClose={() => setForm(null)} onSave={(d) => void save(form.id, d)} />}
    </div>
  );
}
