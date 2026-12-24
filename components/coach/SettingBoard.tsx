"use client";

import { useState } from "react";
import { ChevronRight, MessageCircle, Check, X } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import CopyLine from "@/components/ui/CopyLine";
import Sheet from "@/components/ui/Sheet";
import { updateLeadStatus } from "@/app/dashboard/coach/admin/leads/actions";
import { safeAction } from "@/lib/safe-action";
import { SETTING_STEPS, fillMessage, stepForStatus } from "@/lib/setting-playbook";

export interface SettingLead { id: string; name: string; firstName: string | null; status: string; due: boolean; line: string }

function Messages({ step, firstName }: { step: string; firstName?: string | null }) {
  const s = SETTING_STEPS.find((x) => x.id === step) ?? SETTING_STEPS[0];
  return <div className="ep-copylines">{s.messages.map((m) => <CopyLine key={m} text={fillMessage(m, firstName)} />)}</div>;
}

function Steps({ step, onPick }: { step: string; onPick: (id: string) => void }) {
  const t = useT();
  return (
    <div className="ep-chips">
      {SETTING_STEPS.map((s) => <button key={s.id} type="button" className="ep-chip" aria-pressed={s.id === step} onClick={() => onPick(s.id)}>{t(s.label)}</button>)}
    </div>
  );
}

// Les personnes à qui écrire, puis les messages de l'étape où elles en sont.
export default function SettingBoard({ leads }: { leads: SettingLead[] }) {
  const t = useT();
  const toast = useToast();
  const [list, setList] = useState(leads);
  const [openId, setOpenId] = useState<string | null>(null);
  const [step, setStep] = useState("engager");
  const open = list.find((l) => l.id === openId);

  function show(l: SettingLead) {
    setStep(stepForStatus(l.status));
    setOpenId(l.id);
  }

  async function move(l: SettingLead, status: string) {
    setOpenId(null);
    const before = l.status;
    const put = (s: string) => setList((x) => x.map((y) => (y.id === l.id ? { ...y, status: s, due: false } : y)));
    put(status);
    const res = await safeAction(() => updateLeadStatus(l.id, status));
    if (res.error) { put(before); toast(t(res.error), { error: true }); return; }
    toast(l.name, { actionLabel: t("Annuler"), onAction: () => { put(before); void safeAction(() => updateLeadStatus(l.id, before)); } });
  }

  const [hold, holdMenu] = useHoldMenu<SettingLead>((l) => ({
    title: l.name,
    actions: [
      { label: "Écrire", icon: MessageCircle, run: () => show(l) },
      { label: l.status === "nouveau" ? "Message envoyé" : "Elle est partante", icon: Check, run: () => void move(l, l.status === "nouveau" ? "contacte" : "interesse") },
      { label: "Pas pour elle", icon: X, danger: true, run: () => void move(l, "perdu") },
    ],
  }));
  const shown = list.filter((l) => l.status !== "perdu" && l.status !== "converti");
  return (
    <div className="ep-stack">
      {shown.length > 0 && (
        <div className="ep-group">
          {shown.map((l) => (
            <button key={l.id} type="button" className="ep-group-row" {...hold(l)} onClick={() => show(l)}>
              <span className="ep-initial" data-due={l.due || undefined}>{l.name.charAt(0).toUpperCase()}</span>
              <span className="ep-group-text"><strong>{l.name}</strong><small>{l.line}</small></span>
              <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
            </button>
          ))}
        </div>
      )}
      {!open && <><Steps step={step} onPick={setStep} /><Messages step={step} /></>}
      {holdMenu}
      {open && (
        <Sheet
          label={open.name}
          onClose={() => setOpenId(null)}
          footer={
            <div className="ep-script-bar">
              <button type="button" className="ep-btn-primary" onClick={() => void move(open, open.status === "nouveau" ? "contacte" : "interesse")}>{t(open.status === "nouveau" ? "Message envoyé" : "Elle est partante")}</button>
              <button type="button" className="ep-btn-secondary" onClick={() => void move(open, "perdu")}>{t("Pas pour elle")}</button>
            </div>
          }
        >
          <h2 className="ep-sheet-title" style={{ paddingRight: 52, marginBottom: 16 }}>{open.name}</h2>
          <Steps step={step} onPick={setStep} />
          <Messages step={step} firstName={open.firstName} />
        </Sheet>
      )}
    </div>
  );
}
