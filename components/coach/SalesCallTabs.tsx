"use client";

import { useState } from "react";
import { MessageCircle, Phone, Quote } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import type { SalesCall } from "@/lib/sales-calls";
import { SALES_CALL_LIBRARY } from "@/lib/sales-call-library";
import CopyLine from "@/components/ui/CopyLine";
import SalesCallsTable from "@/components/coach/SalesCallsTable";
import SettingBoard, { type SettingLead } from "@/components/coach/SettingBoard";

// Vendre en trois temps : écrire (Setting), appeler (Appels), conclure
// (Closing). Une icône chacun, dans l'ordre où ça se passe.
const TABS = [["setting", "Setting", MessageCircle], ["appels", "Appels", Phone], ["closing", "Closing", Quote]] as const;
type Tab = (typeof TABS)[number][0];
const CLOSING = SALES_CALL_LIBRARY.filter((c) => !c.id.startsWith("dm"));
const short = (label: string) => label.replace(/\s*\(.*\)$/, "");

export default function SalesCallTabs({ calls, leads }: { calls: SalesCall[]; leads: SettingLead[] }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>(leads.length > 0 ? "setting" : "appels");
  const [cat, setCat] = useState(CLOSING[0]?.id);
  const current = CLOSING.find((c) => c.id === cat) ?? CLOSING[0];

  return (
    <>
      <div className="ep-seg" role="tablist">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-label={t(label)} title={t(label)} onClick={() => setTab(id)}><Icon size={20} aria-hidden /></button>
        ))}
      </div>
      <div hidden={tab !== "setting"}><SettingBoard leads={leads} /></div>
      <div hidden={tab !== "appels"}><SalesCallsTable calls={calls} /></div>
      {tab === "closing" && (
        <div className="ep-stack">
          <div className="ep-chips">
            {CLOSING.map((c) => <button key={c.id} type="button" className="ep-chip" aria-pressed={c.id === current.id} onClick={() => setCat(c.id)}>{t(short(c.label))}</button>)}
          </div>
          <div className="ep-copylines">{current.questions.map((q) => <CopyLine key={q.text} text={q.text} note={q.note} />)}</div>
        </div>
      )}
    </>
  );
}
