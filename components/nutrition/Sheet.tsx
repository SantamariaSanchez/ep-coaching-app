"use client";

import BaseSheet from "@/components/ui/Sheet";

/** La fiche de l'appli (components/ui/Sheet.tsx) avec un titre et un sous-titre. */
export default function Sheet({ title, subtitle, onClose, children, footer }: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <BaseSheet label={title} onClose={onClose} footer={footer}>
      <h2 className="ep-sheet-title ep-sheet-lead">{title}</h2>
      {subtitle && <p className="ep-sheet-sub">{subtitle}</p>}
      <div style={{ marginTop: 18 }}>{children}</div>
    </BaseSheet>
  );
}
