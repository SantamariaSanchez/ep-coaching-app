"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { frenchSpaces } from "@/lib/i18n";

/** Une phrase à copier d'un toucher : l'icône devient une coche. */
export default function CopyLine({ text, note, says }: { text: string; note?: string; /** Ce qu'elle vient d'écrire, au-dessus de la réponse. */ says?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="ep-copyline"
      data-done={done || undefined}
      title={note}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); } catch { return; }
        navigator.vibrate?.(8);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      <span>{says && <em>{frenchSpaces(`« ${says} »`)}</em>}{frenchSpaces(text)}</span>
      {done ? <Check key="ok" size={19} strokeWidth={2.6} aria-hidden /> : <Copy key="copy" size={18} aria-hidden />}
    </button>
  );
}
