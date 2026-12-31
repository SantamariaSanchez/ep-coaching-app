"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, HeartPulse, Plus, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import DateField from "@/components/ui/DateField";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { MEDICAL_CONSTRAINTS, getMedicalConstraintBySlug } from "@/lib/medical-constraints";
import type { ClientMedicalConstraint, RecoveryLog } from "@/lib/client-medical-constraints";
import { safeAction } from "@/lib/safe-action";

type LogInput = { log_date: string; zone: string; load_note: string | null; pain: number; note: string | null };

const painColor = (pain: number) => (pain <= 3 ? "var(--ep-ok)" : pain <= 6 ? "var(--ep-yellow)" : "var(--ep-bad)");
const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** Reprise après une blessure : la douleur séance après séance. */
function Recovery({ clientId, logs, today, add, remove }: {
  clientId: string;
  logs: RecoveryLog[];
  today: string;
  add: (clientId: string, data: LogInput) => Promise<{ error?: string }>;
  remove: (clientId: string, logId: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const [form, setForm] = useState<{ date: string; zone: string; load: string; pain: string; note: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!form) return;
    setBusy(true);
    const res = await safeAction(() => add(clientId, { log_date: form.date, zone: form.zone, load_note: form.load || null, pain: Math.min(10, Math.max(0, Number(form.pain) || 0)), note: form.note || null }));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setForm(null);
  }
  async function drop(l: RecoveryLog) {
    const res = await safeAction(() => remove(clientId, l.id));
    if (res.error) { toast(t(res.error), { error: true }); return; }
    toast(t("Séance supprimée"), { actionLabel: t("Annuler"), onAction: () => void safeAction(() => add(clientId, { log_date: l.log_date, zone: l.zone, load_note: l.load_note, pain: l.pain, note: l.note })) });
  }
  const [hold, menu] = useHoldMenu<RecoveryLog>((l) => ({ title: l.zone, actions: [{ label: t("Supprimer"), icon: Trash2, danger: true, run: () => void drop(l) }] }));

  return (
    <div style={{ marginTop: 18 }}>
      <div className="ep-sec-head">
        <h2 style={{ fontSize: 17 }}>{t("Reprise")}</h2>
        {!form && <button type="button" aria-label={t("Ajouter une séance")} onClick={() => setForm({ date: today, zone: "", load: "", pain: "3", note: "" })}><Plus size={20} aria-hidden /></button>}
      </div>
      {form && (
        <div className="ep-form" style={{ gap: 14, marginBottom: 16 }}>
          <input className="ep-input" aria-label={t("Zone")} value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} placeholder={t("Genou droit, squat")} />
          <div className="ep-field-pair">
            <label className="ep-field"><span>{t("Douleur sur 10")}</span><input className="ep-input" type="number" inputMode="numeric" min={0} max={10} value={form.pain} onChange={(e) => setForm({ ...form, pain: e.target.value })} /></label>
            <div className="ep-field"><span>{t("Jour")}</span><DateField label={t("Jour")} value={form.date} max={today} onChange={(v) => setForm({ ...form, date: v })} /></div>
          </div>
          <input className="ep-input" aria-label={t("Charge")} value={form.load} onChange={(e) => setForm({ ...form, load: e.target.value })} placeholder={t("40 kg, 8 répétitions")} />
          <input className="ep-input" aria-label={t("Note")} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={t("Note")} />
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="ep-btn-secondary" onClick={() => setForm(null)}>{t("Annuler")}</button>
            <button type="button" className="ep-btn-primary" style={{ flex: 1 }} disabled={busy || !form.zone.trim()} onClick={() => void save()}>{t("Enregistrer")}</button>
          </div>
        </div>
      )}
      {logs.length > 1 && (
        <div aria-hidden style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 40, marginBottom: 12 }}>
          {[...logs].reverse().map((l) => <span key={l.id} style={{ flex: 1, maxWidth: 14, height: `${Math.max(8, l.pain * 10)}%`, borderRadius: 5, background: painColor(l.pain) }} />)}
        </div>
      )}
      {logs.length > 0 && (
        <ul className="ep-group" data-inset data-plain>
          {logs.slice(0, 6).map((l) => (
            <li key={l.id} className="ep-group-row" {...hold(l)}>
              <span className="ep-group-text"><strong>{l.zone}</strong><small>{[day(l.log_date), l.load_note, l.note].filter(Boolean).join(", ")}</small></span>
              <span className="ep-group-side" style={{ color: painColor(l.pain) }}>{l.pain}/10</span>
            </li>
          ))}
        </ul>
      )}
      {menu}
    </div>
  );
}

/** Contraintes de santé rattachées par le coach (jamais une détection
 *  automatique) : une ligne, les fiches et la reprise dans la feuille. */
export default function ClientMedicalConstraintsPanel({ clientId, activeConstraints, recoveryLogs, today, toggleClientConstraint, addRecoveryLog, deleteRecoveryLog }: {
  clientId: string;
  activeConstraints: ClientMedicalConstraint[];
  recoveryLogs: RecoveryLog[];
  today: string;
  toggleClientConstraint: (clientId: string, slug: string, active: boolean) => Promise<{ error?: string }>;
  addRecoveryLog: (clientId: string, data: LogInput) => Promise<{ error?: string }>;
  deleteRecoveryLog: (clientId: string, logId: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const slugs = new Set(activeConstraints.map((c) => c.constraint_slug));
  const active = activeConstraints.flatMap((c) => getMedicalConstraintBySlug(c.constraint_slug) ?? []);

  async function toggle(slug: string) {
    setBusy(slug);
    const res = await safeAction(() => toggleClientConstraint(clientId, slug, !slugs.has(slug)));
    setBusy(null);
    if (res.error) toast(t(res.error), { error: true });
  }

  return (
    <>
      <button type="button" className="ep-group-row" onClick={() => setOpen(true)}>
        <HeartPulse size={21} strokeWidth={1.8} aria-hidden />
        <span className="ep-group-text"><strong>{t("Contraintes de santé")}</strong></span>
        <span className="ep-group-side">{active.length > 0 ? active.map((c) => c.shortLabel).join(", ") : t("Aucune")}</span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && (
        <Sheet label={t("Contraintes de santé")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Contraintes de santé")}</h2>
          <div className="ep-chips" data-wrap style={{ marginTop: 16 }}>
            {MEDICAL_CONSTRAINTS.map((c) => (
              <button key={c.slug} type="button" className="ep-chip" aria-pressed={slugs.has(c.slug)} disabled={busy === c.slug} onClick={() => void toggle(c.slug)}>{c.shortLabel}</button>
            ))}
          </div>
          {active.map((c) => (
            <section key={c.slug} style={{ marginTop: 26 }}>
              <div className="ep-sec-head">
                <h2>{c.title}</h2>
                <Link href={`/dashboard/coach/contraintes/${c.slug}`}>{t("La fiche")}</Link>
              </div>
              <ul className="ep-bullets" data-warn>{c.redFlags.map((f) => <li key={f}>{f}</li>)}</ul>
              <ul className="ep-bullets">{c.adaptationPrinciples.map((p) => <li key={p}>{p}</li>)}</ul>
              {c.slug === "blessures-reeducation" && <Recovery clientId={clientId} logs={recoveryLogs} today={today} add={addRecoveryLog} remove={deleteRecoveryLog} />}
            </section>
          ))}
        </Sheet>
      )}
    </>
  );
}
