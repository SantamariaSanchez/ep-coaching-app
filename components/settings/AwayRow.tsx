"use client";

import { useState } from "react";
import { Luggage } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { PickRow } from "@/components/settings/SettingsKit";
import { setAway } from "@/app/actions/notification-preferences";
import { AWAY_CHOICES, dayMonth, returnDate } from "@/lib/away";
import { daysBetweenDateStr } from "@/lib/live-time";
import { intlLocale } from "@/lib/i18n";
import { safeAction } from "@/lib/safe-action";

const BACK = 0;

/** « Je pars » : une durée, et les rappels se taisent jusqu'au retour. */
export default function AwayRow({ initial, today }: { initial: string | null; today: string }) {
  const t = useT();
  const locale = useLocale();
  const toast = useToast();
  const [until, setUntil] = useState(initial);
  const day = (d: string) => dayMonth(d, intlLocale(locale));

  async function change(days: number) {
    const before = until;
    const next = days === BACK ? null : returnDate(today, days);
    setUntil(next);
    const res = await safeAction(() => setAway(days === BACK ? null : days));
    if (res.error) { setUntil(before); toast(t(res.error), { error: true }); return; }
    toast(
      next ? t("Aucun rappel jusqu'au {date}.").replace("{date}", day(next)) : t("Tes rappels reprennent."),
      next ? { actionLabel: t("Annuler"), onAction: () => { setUntil(null); void safeAction(() => setAway(null)); } } : undefined,
    );
  }

  return (
    <PickRow
      icon={Luggage}
      title={t("Je pars")}
      hint={t("Vacances, déménagement, gros mois : aucun rappel jusqu'à ton retour")}
      side={until ? day(until) : ""}
      value={until ? daysBetweenDateStr(today, until) : undefined}
      options={[
        ...(until ? [{ value: BACK, label: t("Je suis là") }] : []),
        ...AWAY_CHOICES.map((c) => ({ value: c.days as number, label: `${t(c.label)}, ${t("retour le {date}").replace("{date}", day(returnDate(today, c.days)))}` })),
      ]}
      onChange={(d) => void change(d)}
    />
  );
}

/** Sur l'accueil pendant l'absence : une ligne, et un bouton pour reprendre. */
export function AwayCard({ until }: { until: string }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const [here, setHere] = useState(false);
  if (here) return null;
  async function back() {
    setHere(true);
    const res = await safeAction(() => setAway(null));
    if (res.error) { setHere(false); toast(t(res.error), { error: true }); return; }
    toast(t("Tes rappels reprennent."));
    router.refresh();
  }
  return (
    <section className="ep-tile ep-tile-row animate-fade-up" style={{ marginBottom: 20 }}>
      <span className="ep-tile-icon"><Luggage size={20} strokeWidth={1.9} aria-hidden /></span>
      <span className="ep-tile-text"><strong>{t("Profite bien")}</strong><small>{t("Aucun rappel jusqu'au {date}.").replace("{date}", dayMonth(until, intlLocale(locale)))}</small></span>
      <button type="button" className="ep-pill-btn" onClick={() => void back()}>{t("Je suis là")}</button>
    </section>
  );
}
