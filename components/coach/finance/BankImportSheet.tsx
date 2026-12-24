"use client";

import { useState, useTransition } from "react";
import { Check, Upload } from "lucide-react";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import { categoriesFor } from "@/lib/coach-finance-categories";
import { parseBankCsv, toImportCandidates, type ImportCandidate } from "@/lib/finance-pro";
import { eur } from "@/lib/finance-format";
import type { FinanceEntry } from "@/lib/coach-finance";
import { importFinanceEntries } from "@/app/dashboard/coach/compta/actions";

type Row = ImportCandidate & { keep: boolean };

/** Le relevé de la banque (CSV) : tout est classé tout seul, les lignes déjà là sont décochées. */
export default function BankImportSheet({ entries, onClose, onDone }: { entries: FinanceEntry[]; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, start] = useTransition();
  const kept = rows?.filter((r) => r.keep) ?? [];

  async function onFile(file: File) {
    const buf = await file.arrayBuffer();
    // Beaucoup de banques françaises exportent encore en Windows-1252.
    let text = new TextDecoder("utf-8").decode(buf);
    if (text.includes("\uFFFD")) text = new TextDecoder("windows-1252").decode(buf);
    const parsed = parseBankCsv(text);
    if (parsed.error) { setRows(null); toast(t(parsed.error), { error: true }); return; }
    setRows(toImportCandidates(parsed.rows, entries).map((r) => ({ ...r, keep: !r.duplicate })));
  }

  const patch = (i: number, p: Partial<Row>) => setRows((prev) => prev && prev.map((r, j) => (j === i ? { ...r, ...p } : r)));

  function run() {
    start(async () => {
      const r = await safeAction(() => importFinanceEntries(kept.map((x) => ({ kind: x.kind, category: x.category, label: x.label, amount: x.amount, entryDate: x.entry_date }))));
      if (r.error) { toast(t(r.error), { error: true }); return; }
      toast(`${r.inserted ?? kept.length} ${t("lignes importées")}`);
      onDone();
      onClose();
    });
  }

  return (
    <Sheet
      label={t("Importer un relevé")}
      onClose={onClose}
      footer={rows ? <button type="button" className="ep-btn-primary" disabled={busy || kept.length === 0} onClick={run}>{t("Importer")} {kept.length} / {rows.length}</button> : undefined}
    >
      <h2 className="ep-sheet-title">{t("Importer un relevé")}</h2>
      {!rows ? (
        <label className="ep-fin-drop">
          <Upload size={24} aria-hidden />
          <strong>{t("Choisir le fichier CSV")}</strong>
          <small>{t("Dans ta banque : Relevés, Exporter, CSV.")}</small>
          <input type="file" accept=".csv,text/csv" aria-label={t("Choisir le fichier CSV")} onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
        </label>
      ) : (
        <div className="ep-group ep-fin-import">
          {rows.map((r, i) => (
            <div key={i} className="ep-group-row" data-off={r.keep ? undefined : ""}>
              <button type="button" className="ep-tick" aria-pressed={r.keep} aria-label={`${t("Importer")} ${r.label}`} onClick={() => patch(i, { keep: !r.keep })}><Check size={18} aria-hidden /></button>
              <span className="ep-group-text">
                <strong>{r.label}</strong>
                <small>
                  {r.entry_date.slice(8, 10)}/{r.entry_date.slice(5, 7)} · {r.duplicate ? t("déjà là") : (
                    <Select value={r.category} aria-label={t("Catégorie")} onChange={(e) => patch(i, { category: e.target.value })}>
                      {categoriesFor(r.kind).map((c) => <option key={c} value={c}>{t(c)}</option>)}
                    </Select>
                  )}
                </small>
              </span>
              <span className="ep-group-side" data-tone={r.kind === "revenu" ? "good" : undefined}>{r.kind === "revenu" ? "+" : "-"}{eur(r.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}
