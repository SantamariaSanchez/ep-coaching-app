"use client";

import { useT } from "@/components/i18n/I18nProvider";
import AutoText from "@/components/coach/business/AutoText";
import { CANVAS_BLOCKS, type BusinessCanvas, type CanvasBlockKey } from "@/lib/coach-business-canvas-shared";
import { saveCanvasBlock } from "@/app/dashboard/coach/business/canvas-actions";

/** Le modèle économique du coach, une question à la fois. Le Studio s'en sert pour personnaliser ses prompts. */
export default function BusinessCanvasEditor({ canvas, onChange }: { canvas: BusinessCanvas | null; onChange?: (key: CanvasBlockKey, text: string) => void }) {
  const t = useT();
  return (
    <div className="ep-form">
      {CANVAS_BLOCKS.map((b) => (
        <div key={b.key} className="ep-field">
          <span>{t(b.label)}</span>
          <AutoText value={canvas?.[b.key] ?? ""} label={t(b.label)} placeholder={t(b.prompt)} onSave={(text) => { onChange?.(b.key, text); return saveCanvasBlock(b.key, text); }} />
        </div>
      ))}
    </div>
  );
}
