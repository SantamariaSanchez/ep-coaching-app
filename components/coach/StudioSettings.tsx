"use client";

import { useState } from "react";
import { NotebookPen, PenLine, Tags } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { SwitchRow } from "@/components/settings/SettingsKit";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import { saveStudioCatsAction } from "@/app/actions/app-setup";
import { CONTENT_TARGET_DEFS, MAX_TARGET, cleanTargets, type ContentTargets } from "@/lib/content-targets";
import type { CoachScript } from "@/lib/coach-ideation";
import { safeAction } from "@/lib/safe-action";
import { isStaleScript } from "@/lib/script-staleness";
import type { StudioChange, StudioPrefs } from "@/lib/studio-cats";
import { RULE_LIMITS, type StudioRule } from "@/lib/studio-rules";

/** Les objectifs du jour : l'écran change tout de suite, la base suit. */
export function useStudioTargets(initial: ContentTargets) {
  const t = useT();
  const toast = useToast();
  const [targets, setTargets] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setTargets(initial);
  }
  function setTarget(key: string, n: number) {
    const before = targets;
    setTargets(cleanTargets({ ...before, [key]: n }));
    void safeAction(() => saveStudioCatsAction({ type: "target", key, n })).then((res) => {
      if (!res.error) return;
      setTargets(before);
      toast(t(res.error), { error: true });
    });
  }
  return { targets, setTarget };
}

/** Une ligne, un nombre. On touche, on tape, c'est enregistré en sortant. */
function NumRow({ label, hint, value, max, empty, onSave }: { label: string; hint?: string; value: number; max: number; empty: string; onSave: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value ? String(value) : "");
  function done() {
    if (draft === null) return;
    const n = Math.min(max, Number(draft) || 0);
    setDraft(null);
    if (n !== value) onSave(n);
  }
  return (
    <label className="ep-num-row">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input
        value={shown} placeholder={empty} inputMode="numeric" maxLength={4} enterKeyHint="done" aria-label={label}
        onFocus={(e) => { setDraft(value ? String(value) : ""); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={done}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      />
    </label>
  );
}

const SHORT: Record<string, string> = { youtube: "YouTube", linkedin: "LinkedIn", threads: "Threads", story_insta: "Stories", post_insta: "Posts Insta" };

/** Tous les réglages du Studio, au même endroit : par jour, la vie d'un script, ce qui s'affiche. */
export default function StudioSettings({ prefs, onChange, targets, onTarget, scripts, writtenName, networks, allowed, onCats, onClose }: {
  prefs: StudioPrefs;
  onChange: (c: StudioChange) => void;
  targets: ContentTargets;
  onTarget: (key: string, n: number) => void;
  scripts: CoachScript[];
  writtenName: string;
  /** Les réseaux où il écrit déjà. */
  networks: string[];
  allowed: (platform: string) => boolean;
  onCats: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const [now] = useState(() => new Date());
  const { rules } = prefs;
  const goals = CONTENT_TARGET_DEFS.filter((d) => d.key === "reel" || !!targets[d.key] || (["youtube", "linkedin"].includes(d.key) && allowed(d.key)) || networks.includes(d.key));
  const older = (days: number) => scripts.filter((s) => isStaleScript(s, now, days)).length;
  const toFix = older(rules.fix);
  const toBin = rules.bin ? older(rules.bin) : 0;
  const rule = (id: StudioRule) => (n: number) => onChange({ type: "rule", id, n: Math.max(RULE_LIMITS[id].min, n) });
  return (
    <Sheet label={t("Réglages")} onClose={onClose}>
      <h2 className="ep-sheet-title ep-hold-title">{t("Réglages")}</h2>
      <h3 className="ep-cat-title" data-first>{t("Par jour")}</h3>
      <div className="ep-nums">
        {goals.map((d) => <NumRow key={d.key} label={t(SHORT[d.key] ?? d.label)} value={targets[d.key] ?? 0} max={MAX_TARGET} empty="0" onSave={(n) => onTarget(d.key, n)} />)}
      </div>
      <h3 className="ep-cat-title">{t("Scripts")}</h3>
      <div className="ep-nums">
        <NumRow label={t("Jours avant de corriger")} hint={toFix ? t("{n} à corriger", { n: toFix }) : undefined} value={rules.fix} max={RULE_LIMITS.fix.max} empty="4" onSave={rule("fix")} />
        <NumRow label={t("Jours avant la corbeille")} hint={toBin ? t("{n} vont y aller", { n: toBin }) : undefined} value={rules.bin} max={RULE_LIMITS.bin.max} empty={t("Jamais")} onSave={rule("bin")} />
        <NumRow label={t("Scripts au maximum")} hint={t("{n} en ce moment", { n: scripts.length })} value={rules.max} max={RULE_LIMITS.max.max} empty="200" onSave={rule("max")} />
      </div>
      <h3 className="ep-cat-title" style={{ marginBottom: 8 }}>{t("Afficher")}</h3>
      <div className="ep-group ep-settings" data-inset>
        {([["posts", writtenName, PenLine], ["notes", "Notes", NotebookPen], ["cats", "Catégories", Tags]] as const).map(([id, label, icon]) => (
          <SwitchRow key={id} icon={icon} title={t(label)} on={prefs.show.includes(id)} onChange={(on) => onChange({ type: "show", id, on })} />
        ))}
      </div>
      {prefs.show.includes("cats") && <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 14 }} onClick={onCats}>{t("Mes catégories")}</button>}
    </Sheet>
  );
}
