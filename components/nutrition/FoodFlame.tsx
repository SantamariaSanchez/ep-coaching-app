"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { FLAME_BADGES, earnedBadges, nextBadge, type FoodFlame as Flame } from "@/lib/food-streak";

const SEEN = "ep-flame-badge";

// La flamme en haut de l'écran : un chiffre, rien d'autre. Au toucher, la
// semaine et les badges. Un badge tout juste gagné s'ouvre tout seul, une fois.
export default function FoodFlame({ flame, owner = true, label = "jours notés d'affilée", store = SEEN }: {
  flame: Flame;
  owner?: boolean;
  /** Ce que compte cette flamme, pour les lecteurs d'écran. */
  label?: string;
  /** Une clé par flamme : les badges de l'une ne cachent pas ceux de l'autre. */
  store?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [won, setWon] = useState(false);
  const badges = earnedBadges(flame.best);
  const top = badges[badges.length - 1];
  const next = nextBadge(flame.current);

  useEffect(() => {
    if (!owner || !top) return;
    try {
      const seen = Number(localStorage.getItem(store) ?? 0);
      if (top.days <= seen) return;
      localStorage.setItem(store, String(top.days));
      // Fêté le jour même, pas trois semaines après sur un nouvel appareil.
      if (flame.current !== top.days || !flame.today) return;
      const id = setTimeout(() => { setWon(true); setOpen(true); navigator.vibrate?.(30); }, 500);
      return () => clearTimeout(id);
    } catch { /* stockage refusé : pas de fête, rien ne casse */ }
  }, [owner, top, flame, store]);

  return (
    <>
      <button type="button" className="ep-flame" data-on={flame.today || undefined} onClick={() => setOpen(true)} aria-label={`${flame.current} ${t(label)}`}>
        <Pic name="flamme" size={30} bare /> {flame.current || null}
      </button>
      {open && (
        <Sheet label={t("Ta flamme")} onClose={() => { setOpen(false); setWon(false); }}>
          <div className="ep-flame-head" data-won={won || undefined}>
            <Pic name={won && top ? top.pic : "flamme"} size={150} bare />
            <strong>{won && top ? t(top.name) : flame.current}</strong>
            {!won && <span>{flame.current > 1 ? t("jours d'affilée") : t("jour")}</span>}
          </div>
          <ol className="ep-flame-week">
            {flame.week.map((d) => (
              <li key={d.date} data-state={d.state}>
                <span>{new Date(`${d.date}T12:00:00`).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR", { weekday: "narrow" })}</span>
                <i>{d.state === "fait" ? <Check size={18} strokeWidth={3} aria-label={t("Noté")} /> : d.state === "joker" ? <Pic name="glace" size={26} bare /> : null}</i>
              </li>
            ))}
          </ol>
          <ul className="ep-badges">
            {FLAME_BADGES.map((b) => {
              const has = flame.best >= b.days;
              return (
                <li key={b.days} data-on={has || undefined}>
                  <Pic name={b.pic} size={76} round />
                  <strong>{b.days} {t("jours")}</strong>
                  {!has && next?.days === b.days && <progress max={b.days} value={flame.current} aria-label={t(b.name)} />}
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
    </>
  );
}
