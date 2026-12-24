"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Download, FileText, Plus, Trash2 } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import type { PicName } from "@/lib/pics";
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from "@/lib/coach-document-templates";
import type { CoachPersonalFile } from "@/lib/coach-personal-files";
import { uploadPersonalFile, deletePersonalFile } from "@/app/dashboard/coach/documents/actions";
import { safeAction } from "@/lib/safe-action";

// Une seule liste : tes fichiers, puis les modèles à copier. On ouvre, on
// lit, un bouton copie ou télécharge.
const PICS: [RegExp, PicName][] = [[/contrat|cgv/i, "dossier"], [/confident|rgpd|donn/i, "securite"], [/sant|d[ée]charge/i, "coeur"], [/factur|devis|paiement/i, "portefeuille"], [/mail|message/i, "enveloppe"]];
const picFor = (title: string): PicName => PICS.find(([re]) => re.test(title))?.[1] ?? "journal";
const size = (b: number) => (b < 1024 * 1024 ? `${Math.round(b / 1024)} Ko` : `${(b / 1048576).toFixed(1)} Mo`);

export default function CoachDocumentsSpace({ initialFiles: files }: { initialFiles: CoachPersonalFile[] }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<DocumentTemplate | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    if (file.size > 20 * 1024 * 1024) { toast(t("Fichier trop volumineux (20MB max)."), { error: true }); return; }
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    const res = await safeAction(() => uploadPersonalFile(form));
    setBusy(false);
    if (input.current) input.current.value = "";
    if (res.error) { toast(t(res.error), { error: true }); return; }
    router.refresh();
  }

  async function remove(f: CoachPersonalFile) {
    if (!(await confirm(f.filename, { confirmLabel: t("Supprimer") }))) return;
    const res = await safeAction(() => deletePersonalFile(f.id, f.storage_path));
    if (res.error) toast(t(res.error), { error: true });
    router.refresh();
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); } catch { return; }
    navigator.vibrate?.(8);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const [hold, holdMenu] = useHoldMenu<CoachPersonalFile>((f) => ({
    title: f.filename,
    actions: [
      !!f.url && { label: "Ouvrir", icon: Download, run: () => window.open(f.url!, "_blank", "noopener") },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(f) },
    ],
  }));

  return (
    <div className="ep-stack">
      {holdMenu}
      <div className="ep-group">
        <button type="button" className="ep-group-row" disabled={busy} onClick={() => input.current?.click()}>
          <span className="ep-initial"><Plus size={20} aria-hidden /></span>
          <span className="ep-group-text"><strong>{t(busy ? "Envoi..." : "Ajouter un fichier")}</strong></span>
        </button>
        {files.map((f) => (
          <div key={f.id} className="ep-group-row" {...hold(f)}>
            <span className="ep-initial"><FileText size={19} aria-hidden /></span>
            <a className="ep-group-text" href={f.url ?? undefined} target="_blank" rel="noopener noreferrer"><strong>{f.filename}</strong><small>{size(f.size_bytes)}</small></a>
            {f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="ep-round-btn" aria-label={t("Télécharger")}><Download size={18} aria-hidden /></a>}
            <button type="button" className="ep-round-btn" onClick={() => void remove(f)} aria-label={t("Supprimer")}><Trash2 size={18} aria-hidden /></button>
          </div>
        ))}
      </div>
      <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.zip,.doc,.docx,.xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />

      <div className="ep-group" data-pics>
        {DOCUMENT_TEMPLATES.map((d) => (
          <button key={d.slug} type="button" className="ep-group-row" onClick={() => setOpen(d)}>
            <Pic name={picFor(d.title)} size={48} />
            <span className="ep-group-text"><strong>{d.title}</strong></span>
          </button>
        ))}
      </div>

      {open && (
        <Sheet label={open.title} onClose={() => setOpen(null)} footer={<button type="button" className="ep-btn-primary w-full" onClick={() => void copy(open.content)}>{copied ? <Check size={19} aria-hidden /> : <Copy size={19} aria-hidden />}{t(copied ? "Copié" : "Copier")}</button>}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{open.title}</h2>
          <p className="ep-sheet-sub">{open.disclaimer}</p>
          <p className="ep-script-text" style={{ whiteSpace: "pre-wrap", fontSize: 16, marginTop: 18 }}>{open.content}</p>
        </Sheet>
      )}
    </div>
  );
}
