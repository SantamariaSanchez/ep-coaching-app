"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, ChevronRight, Copy } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import DateField from "@/components/ui/DateField";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import {
  clampEngagementMonths,
  engagementEndDate,
  engagementProgress,
  planEngagementBlocks,
  renewalMessage,
  reviewState,
  type EngagementRow,
  type RenewalStatus,
} from "@/lib/engagement";
import { updateEngagement } from "@/app/dashboard/coach/clients/[id]/engagement/actions";
import { safeAction } from "@/lib/safe-action";

const BLOCK_LABEL = { calibrage: "de calibrage", optimisation: "d'optimisation", bilan: "pour le bilan et la suite" } as const;
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Engagement de la cliente (6 mois par défaut), appel bilan un mois avant la
 *  fin et message de suite prêt à envoyer. Jamais montré à la cliente. */
export default function EngagementPanel({ clientId, engagement, firstName, today, bookingUrl }: {
  clientId: string;
  engagement: EngagementRow | null;
  firstName: string | null;
  today: string;
  bookingUrl: string;
}) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [months, setMonths] = useState(String(engagement?.duration_months ?? 6));
  const [start, setStart] = useState(engagement?.start_date ?? today);
  const [renewal, setRenewal] = useState<RenewalStatus | "">(engagement?.renewal_status ?? "");

  const count = clampEngagementMonths(Number(months) || 6);
  const blocks = Object.entries(BLOCK_LABEL).map(([kind, label]) => [label, planEngagementBlocks(count).reduce((n, b) => n + (b.kind === kind ? b.weeks : 0), 0)] as const).filter(([, weeks]) => weeks > 0);
  const progress = engagement ? engagementProgress(engagement.start_date, engagement.end_date, today) : null;
  const state = engagement ? reviewState(engagement.end_date, today, engagement.renewal_status) : "none";
  const message = engagement ? renewalMessage({ firstName, kind: today > engagement.end_date ? "fin" : "un_mois", endDate: engagement.end_date, bookingUrl }) : "";

  async function save() {
    setBusy(true);
    const res = await safeAction(() => updateEngagement(clientId, { months: count, startDate: start, renewalStatus: renewal === "" ? null : renewal }));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setOpen(false);
    toast(t("Enregistré"));
    router.refresh();
  }
  async function copy() {
    try { await navigator.clipboard.writeText(message); toast(t("Copié")); } catch { toast(t("Copie impossible. Sélectionne le texte."), { error: true }); }
  }

  return (
    <>
      <button type="button" className="ep-group-row" onClick={() => setOpen(true)}>
        <CalendarClock size={21} strokeWidth={1.8} aria-hidden />
        <span className="ep-group-text">
          <strong>{t("Engagement")}</strong>
          {state !== "none" && <em>{t(state === "late" ? "Fini, propose l'appel bilan" : "Appel bilan à proposer")}</em>}
        </span>
        <span className="ep-group-side">{progress ? (progress.status === "ended" ? t("Terminé") : `${t("Mois")} ${progress.monthIndex}/${progress.months}`) : t("À régler")}</span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && (
        <Sheet
          label={t("Engagement")}
          onClose={() => setOpen(false)}
          footer={<button type="button" className="ep-btn-primary" style={{ width: "100%" }} disabled={busy} onClick={() => void save()}>{t("Enregistrer")}</button>}
        >
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Engagement")}</h2>
          <div className="ep-form" style={{ marginTop: 16 }}>
            <div>
              <div className="ep-field-pair">
                <label className="ep-field"><span>{t("Mois")}</span><input className="ep-input" type="number" inputMode="numeric" min={1} max={24} value={months} onChange={(e) => setMonths(e.target.value)} /></label>
                <div className="ep-field"><span>{t("Début")}</span><DateField label={t("Début")} value={start} onChange={setStart} /></div>
              </div>
              <p className="ep-form-hint" style={{ marginTop: 10 }}>
                {t("Jusqu'au")} {day(engagementEndDate(start || today, count))}. {blocks.map(([label, weeks]) => `${weeks} ${t("semaines")} ${t(label)}`).join(", ")}.
              </p>
            </div>
            <label className="ep-field"><span>{t("La suite")}</span>
              <Select aria-label={t("La suite")} value={renewal} onChange={(e) => setRenewal(e.target.value as RenewalStatus | "")}>
                <option value="">{t("Pas encore décidée")}</option>
                <option value="en_reflexion">{t("Elle réfléchit")}</option>
                <option value="renouvele">{t("Elle continue")}</option>
                <option value="arrete">{t("Elle arrête")}</option>
              </Select>
            </label>
            {state !== "none" && (
              <div className="ep-field">
                <span>{t("Message à lui envoyer")}</span>
                <p className="ep-selectable" style={{ margin: 0, padding: 16, borderRadius: 18, background: "var(--ep-field)", fontSize: 15, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{message}</p>
                <button type="button" className="ep-btn-secondary" onClick={() => void copy()}><Copy size={17} aria-hidden /> {t("Copier")}</button>
              </div>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}
