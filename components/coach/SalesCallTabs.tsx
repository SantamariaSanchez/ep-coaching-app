"use client";

import { useState } from "react";
import { Compass, HeartHandshake, MessageCircle, Phone, Signature } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import type { SalesCall } from "@/lib/sales-calls";
import { CALL_SCRIPTS, callScript, type CallScriptId } from "@/lib/call-scripts";
import { EMPTY_BOOK, type ScriptBook } from "@/lib/script-book";
import { useScriptBook } from "@/components/coach/useScriptBook";
import CallScript from "@/components/coach/CallScript";
import SalesCallsTable from "@/components/coach/SalesCallsTable";
import SettingBoard, { type SettingLead } from "@/components/coach/SettingBoard";

// Du premier message à l'appel d'onboarding, dans l'ordre où ça se passe. Une
// couleur par appel, la même pour ses questions et pour ceux déjà passés.
type Tab = "setting" | CallScriptId;
const ICONS = { setting: MessageCircle, decouverte: Phone, audit: Compass, vente: Signature, kickoff: HeartHandshake } as const;
const HUES = { setting: "prot", decouverte: "sommeil", audit: "seance", vente: "pas", kickoff: "lip" } as const;
const TABS: { id: Tab; label: string }[] = [{ id: "setting", label: "Setting" }, ...CALL_SCRIPTS.map((s) => ({ id: s.id, label: s.label }))];

export default function SalesCallTabs({ calls, leads, book: initialBook = EMPTY_BOOK, scriptsOnly = false }: {
  calls: SalesCall[];
  leads: SettingLead[];
  /** Les messages et questions du coach. */
  book?: ScriptBook;
  /** Équipe : les scripts, sans la liste des appels. */
  scriptsOnly?: boolean;
}) {
  const t = useT();
  const [tab, setTab] = useState<Tab>(leads.length > 0 ? "setting" : "decouverte");
  const book = useScriptBook(initialBook, scriptsOnly);
  const script = tab === "setting" ? undefined : callScript(tab);

  return (
    <div className="ep-calls" data-hue={HUES[tab]}>
      <div className="ep-calls-tabs" role="tablist">
        {TABS.map(({ id, label }) => {
          const Icon = ICONS[id];
          return <button key={id} type="button" role="tab" aria-selected={tab === id} data-hue={HUES[id]} onClick={() => setTab(id)}><i><Icon size={23} strokeWidth={1.7} aria-hidden /></i>{t(label)}</button>;
        })}
      </div>
      <div hidden={tab !== "setting"}><SettingBoard leads={leads} book={book} /></div>
      {script && (
        <>
          <CallScript key={script.id} script={script} book={book} />
          {!scriptsOnly && <SalesCallsTable key={`appels-${script.id}`} kind={script.id} calls={calls.filter((c) => c.call_kind === script.id || (script.id === "kickoff" && c.call_kind === "suivi"))} />}
        </>
      )}
      {book.sheets}
    </div>
  );
}
