"use client";

import { useState } from "react";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import TrackingLevelPicker from "@/components/tracking/TrackingLevelPicker";
import { setClientTrackingLevelAction } from "@/app/actions/tracking";
import { TRACKING_LEVEL_HINT, TRACKING_LEVEL_LABEL, type TrackingLevel } from "@/lib/tracking-profile";

export interface ClientTracking {
  level: TrackingLevel;
  source: "auto" | "client" | "coach";
  suggestion: { level: TrackingLevel; reason: string } | null;
}

/** Ce qu'on lui demande de noter chaque jour. L'appli choisit, le
 *  coach peut fixer un autre niveau. Ça ne touche jamais à son plan. */
export default function ClientTrackingCard({ clientId, tracking }: { clientId: string; tracking: ClientTracking }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { level, source, suggestion } = tracking;
  return (
    <>
      <button type="button" className="ep-group-row" onClick={() => setOpen(true)}>
        <SlidersHorizontal size={21} strokeWidth={1.8} aria-hidden />
        <span className="ep-group-text"><strong>{t("Suivi quotidien")}</strong></span>
        <span className="ep-group-side">{t(TRACKING_LEVEL_LABEL[level])}</span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && (
        <Sheet label={t("Suivi quotidien")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52, marginBottom: 16 }}>{t("Suivi quotidien")}</h2>
          <TrackingLevelPicker level={level} source={source} suggestion={suggestion} onPick={(v) => setClientTrackingLevelAction(clientId, v)} />
          <p className="ep-form-hint" style={{ marginTop: 14 }}>{t(TRACKING_LEVEL_HINT[level])}</p>
        </Sheet>
      )}
    </>
  );
}
