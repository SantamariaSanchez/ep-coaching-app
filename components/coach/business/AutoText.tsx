"use client";

import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";

/** Un texte qui s'enregistre tout seul : en quittant le champ, ou en fermant la fiche. */
export default function AutoText({ value, onSave, label, placeholder, rows = 3, maxLength = 20000 }: {
  value: string;
  onSave: (text: string) => Promise<{ error?: string }>;
  /** Lu par les lecteurs d'écran. */
  label: string;
  placeholder: string;
  rows?: number;
  maxLength?: number;
}) {
  const t = useT();
  const toast = useToast();
  const [text, setText] = useState(value);
  const flush = useRef(() => {});
  const saved = useRef(value);

  useEffect(() => {
    flush.current = () => {
      if (text === saved.current) return;
      const before = saved.current;
      saved.current = text;
      void safeAction(() => onSave(text)).then((r) => {
        if (!r.error) return;
        saved.current = before;
        toast(t(r.error), { error: true });
      });
    };
  });
  useEffect(() => () => flush.current(), []);

  return (
    <textarea className="ep-input ep-autogrow" rows={rows} maxLength={maxLength} value={text} placeholder={placeholder} aria-label={label}
      onChange={(e) => setText(e.target.value)} onBlur={() => flush.current()} />
  );
}
