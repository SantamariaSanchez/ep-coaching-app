import { HABIT_RULES } from "@/lib/coaching-knowledge";
import Link from "next/link";
import { Bean, Beef, Dumbbell, Flame, Footprints, MoonStar, Utensils, type LucideIcon } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import { getUser } from "@/utils/auth";
import { getDietType } from "@/utils/client-intake";
import { homePaths } from "@/lib/home-paths";
import type { HomeDayData } from "@/lib/client-home";
import type { HomeQuickData } from "@/lib/tracking-home-server";
import { frNumber } from "@/lib/fr-number";

const R = 27, LEN = 2 * Math.PI * R;
const fr = (n: number) => frNumber(Math.round(n));
const hours = (h: number) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`; };

interface Ring { key: string; icon: LucideIcon; hue: string; value: string; name: string; pct: number; href: string }

// La journée en un regard, comme les anneaux d'une bague connectée : une
// couleur par sujet, le chiffre dessous, et un toucher ouvre la page.
// Rien ne vire au rouge : un anneau vide est juste un anneau à remplir.
export default async function VitalRings({ day, quick, show, self = false }: {
  day: HomeDayData;
  quick: HomeQuickData | null;
  show: { nutrition: boolean; training: boolean };
  self?: boolean;
}) {
  const [t, user] = await Promise.all([getT(), getUser()]);
  // Pas de steak pour dire « protéines » à une vegan.
  const diet = user ? await getDietType(user.id).catch(() => null) : null;
  const P = homePaths(self);
  const base = self ? "/dashboard/coach/moi" : "/dashboard/client";
  const n = day.nutrition;
  const log = quick?.existing ?? null;
  const planned = day.training.week.filter((d) => d.planned || d.done).length;
  const done = day.training.week.filter((d) => d.done).length;
  const steps = quick?.autoSteps ?? log?.steps ?? 0;
  const goal = quick?.stepGoal || HABIT_RULES.stepsTarget;
  const rings: Ring[] = [];
  if (show.nutrition && n.target && !quick?.nutritionHabits) {
    rings.push({ key: "kcal", icon: Flame, hue: "kcal", value: fr(n.eaten.kcal), name: `kcal, ${t("sur")} ${fr(n.target.kcal)}`, pct: n.eaten.kcal / n.target.kcal, href: P.nutrition });
    if (n.target.prot > 0) rings.push({ key: "prot", icon: diet === "vegan" || diet === "vegetarien" ? Bean : Beef, hue: "prot", value: `${fr(n.eaten.prot)}\u00a0g`, name: `${t("Protéines")}, ${t("sur")} ${fr(n.target.prot)} g`, pct: n.eaten.prot / n.target.prot, href: P.nutrition });
  }
  if (rings.length === 0 && show.nutrition && n.mealsTotal > 0) {
    rings.push({ key: "repas", icon: Utensils, hue: "kcal", value: `${n.mealsDone}/${n.mealsTotal}`, name: t("Repas"), pct: n.mealsDone / n.mealsTotal, href: P.nutrition });
  }
  if (show.training && planned > 0) rings.push({ key: "seances", icon: Dumbbell, hue: "seance", value: `${done}/${planned}`, name: t("Séances"), pct: done / planned, href: P.program });
  // Avec une bague, un anneau vide ne sert à rien : ces chiffres sont dans son appli.
  const ring = !quick?.wearable;
  if (ring || steps > 0) rings.push({ key: "pas", icon: Footprints, hue: "pas", value: fr(steps), name: `${t("pas")}, ${t("sur")} ${fr(goal)}`, pct: steps / goal, href: `${base}/steps` });
  if (ring || log?.sleep_hours) rings.push({ key: "sommeil", icon: MoonStar, hue: "sommeil", value: log?.sleep_hours ? hours(log.sleep_hours) : "-", name: t("Sommeil"), pct: (log?.sleep_hours ?? 0) / 8, href: `${base}/tracking` });

  return (
    <nav className="ep-vitals animate-fade-up" aria-label={t("Ma journée")} data-no-swipe>
      {rings.map(({ key, icon: Icon, hue, value, name, pct, href }) => {
        const p = Math.max(0, Math.min(pct || 0, 1));
        return (
          <Link prefetch={false} key={key} href={href} aria-label={`${value} ${name}`} title={name} data-hue={hue} data-full={p >= 1 || undefined}>
            <span>
              <svg viewBox="0 0 64 64" aria-hidden>
                <circle cx="32" cy="32" r={R} />
                {p > 0 && <circle cx="32" cy="32" r={R} strokeDasharray={LEN} style={{ "--off": LEN * (1 - p), "--len": LEN } as React.CSSProperties} />}
              </svg>
              <Icon size={21} strokeWidth={2} aria-hidden />
            </span>
            <b>{value}</b>
          </Link>
        );
      })}
    </nav>
  );
}
