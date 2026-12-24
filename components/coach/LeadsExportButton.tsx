"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { Download } from "lucide-react";
import type { Lead } from "@/utils/leads";
import { amountOf, collectedOf, installmentsOf } from "@/lib/crm-report";

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export default function LeadsExportButton({ leads, originLabelById = {} }: { leads: Lead[]; originLabelById?: Record<string, string> }) {
  const t = useT();
  function handleExport() {
    const header = ["Date", "Lead magnet", "Email", "Téléphone", "Statut", "Note", "Origine", "Montant vendu", "Échéances", "Payées", "Encaissé"];
    const rows = leads.map((l) => [
      new Date(l.created_at).toISOString().split("T")[0],
      l.lead_magnet_slug,
      l.email ?? "",
      l.phone ?? "",
      l.status,
      l.coach_note ?? "",
      originLabelById[l.id] ?? "",
      amountOf(l) ? String(amountOf(l)) : "",
      amountOf(l) ? String(installmentsOf(l).total) : "",
      amountOf(l) ? String(installmentsOf(l).paid) : "",
      amountOf(l) ? String(collectedOf(l)) : "",
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-ep-coaching-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      onClick={handleExport}
      disabled={leads.length === 0}
      className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-accent) disabled:opacity-30 transition-colors border border-(--ep-line)/25 rounded-lg px-3 py-2"
    >
      <Download size={12} />{" "}{t("Exporter en CSV")}
    </button>
  );
}
