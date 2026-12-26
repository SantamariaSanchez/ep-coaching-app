"use client";

// Modifier, ajouter, déplacer, supprimer un message ou une question d'appel.
// Tout s'enregistre sans attendre ; une suppression s'annule dans le message du bas.

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Sheet from "@/components/ui/Sheet";
import { saveScriptBookAction } from "@/app/actions/app-setup";
import { safeAction } from "@/lib/safe-action";
import { isEdited, moveLine, withLine, type ScriptBook, type ScriptLine, type ScriptStep } from "@/lib/script-book";

type Spot = { key: string; lines: ScriptLine[]; line: ScriptLine };
type StepSpot = { step: ScriptStep; onGone: () => void };

export function useScriptBook(initial: ScriptBook, readOnly = false) {
  const t = useT();
  const toast = useToast();
  const [book, setBook] = useState(initial);
  const [form, setForm] = useState<{ key: string; lines: ScriptLine[]; line: ScriptLine; call: boolean } | null>(null);
  const [naming, setNaming] = useState<{ id: string; label: string; onDone?: (id: string) => void } | null>(null);
  const queue = useRef(Promise.resolve());

  function save(next: ScriptBook) {
    const before = book;
    setBook(next);
    queue.current = queue.current.then(async () => {
      const res = await safeAction(() => saveScriptBookAction(next));
      if (res.error) { setBook(before); toast(t(res.error), { error: true }); }
    });
  }
  const put = (key: string, lines: ScriptLine[]) => save({ ...book, lines: { ...book.lines, [key]: lines } });
  const undoable = (next: ScriptBook, message: string) => { const before = book; save(next); toast(t(message), { onAction: () => save(before) }); };

  const [holdLine, lineMenu] = useHoldMenu<Spot>(({ key, lines, line }) => {
    const at = lines.findIndex((l) => l.id === line.id);
    return {
      title: line.text.length > 60 ? `${line.text.slice(0, 58).trimEnd()}…` : line.text,
      actions: [
        !readOnly && { label: "Modifier", icon: Pencil, run: () => setForm({ key, lines, line, call: !key.startsWith("setting:") }) },
        { label: "Copier", icon: Copy, run: () => void navigator.clipboard.writeText(line.text).then(() => toast(t("Copié"))).catch(() => toast(t("Impossible de copier."), { error: true })) },
        !readOnly && at > 0 && { label: "Monter", icon: ArrowUp, run: () => put(key, moveLine(lines, line.id, -1)) },
        !readOnly && at < lines.length - 1 && { label: "Descendre", icon: ArrowDown, run: () => put(key, moveLine(lines, line.id, 1)) },
        !readOnly && { label: "Supprimer", icon: Trash2, danger: true, run: () => undoable({ ...book, lines: { ...book.lines, [key]: lines.filter((l) => l.id !== line.id) } }, "Supprimé") },
      ],
    };
  });
  const [holdStep, stepMenu] = useHoldMenu<StepSpot>(({ step, onGone }) => ({
    title: step.label,
    actions: [
      { label: "Renommer", icon: Pencil, run: () => setNaming({ id: step.id, label: step.label }) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => {
        const lines = { ...book.lines };
        delete lines[`setting:${step.id}`];
        onGone();
        undoable({ lines, steps: book.steps.filter((s) => s.id !== step.id) }, "Supprimé");
      } },
    ],
  }));

  function submit() {
    if (!form?.line.text.trim()) return;
    const { why, says, ...line } = form.line;
    put(form.key, withLine(form.lines, { ...line, text: line.text.trim(), ...(why?.trim() ? { why: why.trim() } : {}), ...(says?.trim() ? { says: says.trim() } : {}) }));
    setForm(null);
  }
  function submitName() {
    const label = naming?.label.trim();
    if (!naming || !label) return;
    const known = book.steps.some((s) => s.id === naming.id);
    save({ ...book, steps: known ? book.steps.map((s) => (s.id === naming.id ? { ...s, label } : s)) : [...book.steps, { id: naming.id, label }] });
    naming.onDone?.(naming.id);
    setNaming(null);
  }
  const patch = (p: Partial<ScriptLine>) => setForm((f) => f && { ...f, line: { ...f.line, ...p } });
  const isNew = !!form && !form.lines.some((l) => l.id === form.line.id);

  const sheets = (
    <>
      {lineMenu}
      {stepMenu}
      {form && (
        <Sheet label={t(isNew ? "Ajouter" : "Modifier")} onClose={() => setForm(null)} footer={<button type="submit" form="ligne" className="ep-btn-primary w-full" disabled={!form.line.text.trim()}>{t("Enregistrer")}</button>}>
          <form id="ligne" className="ep-form" style={{ paddingTop: 44 }} onSubmit={(e) => { e.preventDefault(); submit(); }}>
            {(form.call || form.key === "setting:demande" || form.line.says) && <label className="ep-field"><span>{t("Quand elle dit")}</span><input className="ep-input" value={form.line.says ?? ""} maxLength={120} onChange={(e) => patch({ says: e.target.value })} placeholder={t("C'est trop cher")} /></label>}
            <label className="ep-field"><span>{t(form.call ? "Ma question" : "Mon message")}</span><textarea className="ep-input" rows={form.call ? 4 : 6} value={form.line.text} maxLength={1500} onChange={(e) => patch({ text: e.target.value })} autoFocus /></label>
            {form.call && <label className="ep-field"><span>{t("À quoi elle sert")}</span><textarea className="ep-input" rows={3} value={form.line.why ?? ""} maxLength={800} onChange={(e) => patch({ why: e.target.value })} /></label>}
            {!form.line.text.includes("[prénom]") && <div className="ep-chips"><button type="button" className="ep-chip" onClick={() => patch({ text: `${form.line.text.trimEnd()} [prénom]`.trim() })}>+ {t("Son prénom")}</button></div>}
          </form>
        </Sheet>
      )}
      {naming && (
        <Sheet label={t("Étape")} onClose={() => setNaming(null)} footer={<button type="submit" form="etape" className="ep-btn-primary w-full" disabled={!naming.label.trim()}>{t("Enregistrer")}</button>}>
          <form id="etape" className="ep-form" style={{ paddingTop: 44 }} onSubmit={(e) => { e.preventDefault(); submitName(); }}>
            <label className="ep-field"><span>{t("Nom de l'étape")}</span><input className="ep-input" value={naming.label} maxLength={30} onChange={(e) => setNaming({ ...naming, label: e.target.value })} autoFocus enterKeyHint="done" /></label>
          </form>
        </Sheet>
      )}
    </>
  );

  return {
    book, readOnly, holdLine, holdStep, sheets,
    add: (key: string, lines: ScriptLine[]) => setForm({ key, lines, line: { id: `m${Date.now().toString(36)}`, text: "" }, call: !key.startsWith("setting:") }),
    addStep: (onDone: (id: string) => void) => setNaming({ id: `mine-${Date.now().toString(36)}`, label: "", onDone }),
    /** « Revenir à l'origine », seulement quand l'étape a été changée. */
    reset: readOnly ? () => null : (key: string) => isEdited(book, key) && (
      <button type="button" className="ep-chip" onClick={() => { const lines = { ...book.lines }; delete lines[key]; undoable({ ...book, lines }, "Textes d'origine remis"); }}><RotateCcw size={15} aria-hidden /> {t("Textes d'origine")}</button>
    ),
  };
}
export type ScriptBookApi = ReturnType<typeof useScriptBook>;
