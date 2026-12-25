"use client";

import KcalRing from "@/components/nutrition/KcalRing";
import Pic from "@/components/ui/Pic";
import { mealPic } from "@/lib/pics";
import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Check, ChefHat, ChevronLeft, ChevronRight, MoreHorizontal, Plus, RotateCcw, Shuffle, SkipForward, Trash2, UtensilsCrossed, PencilLine, Pencil } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Sheet from "@/components/nutrition/Sheet";
import { DAY_KIND_LABEL, STATUS_LABEL, fmtGrams, pickFocusMeal, simpleEquivalent, type DayAdherence, type DayKind, type DayKindInfo, type MealStatus } from "@/lib/diet-day";
import { SLOT_END, type Macros } from "@/lib/nutrition-engine";
import type { Food } from "@/utils/nutrition";
import { frNumber } from "@/lib/fr-number";

// Écran du jour de la diète (refonte 2026-10-21, même saut que l'onglet
// Programme) : la semaine en un coup d'œil, le repas du moment en héros
// (quoi, combien, quand), puis la journée : macros mangées contre prévues et
// la liste des repas, chacun dépliable pour voir ses aliments et agir dessus.
// Purement visuel : les données et les écritures viennent du tracker
// (NutritionTracker), qui reste la source de vérité du journal.

export interface DayMealItem {
  key: string;
  food: Food;
  grams: number;
  logId?: string;
  planMealId?: string;
  note?: string | null;
  /** Flexible : quantité du plan quand elle a été ré-ajustée. */
  planGrams?: number;
  adjusted?: boolean;
  overridden?: boolean;
}

export interface DayMeal {
  slot: string;
  label: string;
  time: string;
  /** Heure tirée d'un bloc repas de l'agenda (sinon heure habituelle). */
  fromAgenda?: boolean;
  items: DayMealItem[];
  macros: Macros;
  /** Repas prévu par la diète ce jour-là (sinon repas ajouté hors plan). */
  planned?: boolean;
  variants?: number[];
  variant?: number;
  /** Fixe : repas du plan retiré du journal, qu'on peut remettre. */
  canRestore?: boolean;
  /** L'aliment se touche pour être modifié (quantité, remplacement). */
  editable?: (item: DayMealItem) => boolean;
}

export interface WeekDay {
  date: string;
  letter: string;
  pct: number | null;
  basis: DayAdherence["basis"];
  isToday: boolean;
  isSelected: boolean;
  future: boolean;
  disabled?: boolean;
  kind?: DayKind | null;
}

function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}


const STATUS_COLOR: Record<MealStatus, string> = {
  mange: "var(--ep-ok)",
  remplace: "var(--ep-ok)",
  ecart: "var(--ep-warn)",
  saute: "rgba(var(--ep-ink-rgb),0.5)",
};

function fmtInt(n: number): string {
  return frNumber(Math.round(n));
}

/** Repas probable selon l'heure, pour l'ajout libre (modifiable dans le panneau). */
export function slotAt(hhmm: string): string {
  return hhmm < "10:30" ? "breakfast" : hhmm < "15:00" ? "lunch" : hhmm < "18:30" ? "afternoon" : "dinner";
}

function StatusDot({ status, size = 26 }: { status: MealStatus | undefined; size?: number }) {
  const icon = size >= 26 ? 15 : 12;
  if (!status) return <span className="rounded-full border-2 border-(--ep-ink)/25 flex-shrink-0" style={{ width: size, height: size }} />;
  const color = STATUS_COLOR[status];
  const filled = status === "mange";
  return (
    <span
      className="rounded-full border-2 flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size, borderColor: color, background: filled ? color : "transparent", color: filled ? "var(--ep-bg)" : color }}
    >
      {status === "mange" && <Check size={icon} strokeWidth={3} />}
      {status === "remplace" && <ArrowLeftRight size={icon} strokeWidth={2.5} />}
      {status === "ecart" && <Shuffle size={icon} strokeWidth={2.5} />}
      {status === "saute" && <SkipForward size={icon} strokeWidth={2.5} />}
    </span>
  );
}

/** Barre « mangé » pleine + « encore prévu » pâle, contre l'objectif du jour. */
function MacroBar({ eaten, toCome, target, strong }: { eaten: number; toCome: number; target: number; strong?: boolean }) {
  const over = target > 0 && eaten > target * 1.05;
  const a = target > 0 ? Math.min(eaten / target, 1) : 0;
  const b = target > 0 ? Math.max(0, Math.min((eaten + toCome) / target, 1) - a) : 0;
  const fill = over ? "var(--ep-warn)" : "var(--hue, var(--ep-accent))";
  return (
    <span className="ep-meter" data-strong={strong || undefined} style={{ display: "flex" }} aria-hidden>
      <i style={{ width: `${a * 100}%`, background: fill, borderRadius: 0 }} />
      <i style={{ width: `${b * 100}%`, background: fill, opacity: 0.26, borderRadius: 0 }} />
    </span>
  );
}

export default function DietToday({
  isToday,
  dayLabel,
  meals,
  status,
  adherence,
  eaten,
  toCome,
  target,
  dayKind,
  nextKind,
  week,
  weekAvg,
  weekTitle,
  canPrevWeek,
  canNextWeek,
  onShiftWeek,
  onBackToday,
  busy,
  readOnly,
  extraSlots = [],
  onAddSlot,
  onToggle,
  onSetStatus,
  onCook,
  onReplace,
  onAteOther,
  onSkip,
  onSelectDay,
  onMarkPast,
  onEditItem,
  onRemoveItem,
  onAdd,
  onQuickAdd,
  onChooseVariant,
  onRestore,
  openSlot,
  intro,
  footer,
}: {
  /** Repas à ouvrir d'emblée (lien « ?repas=lunch » depuis un bloc de l'agenda). */
  openSlot?: string | null;
  isToday: boolean;
  dayLabel: string;
  meals: DayMeal[];
  status: Record<string, MealStatus | undefined>;
  adherence: DayAdherence;
  /** Ce qui est réellement mangé (repas cochés ou notés). */
  eaten: Macros;
  /** Ce qui reste prévu dans les repas pas encore cochés. */
  toCome: Macros;
  target: Macros;
  dayKind: DayKindInfo | null;
  /** Demain, quand la diète y change de type de journée. */
  nextKind?: DayKindInfo | null;
  week: WeekDay[];
  weekAvg: number | null;
  weekTitle: string;
  canPrevWeek?: boolean;
  canNextWeek?: boolean;
  onShiftWeek?: (delta: number) => void;
  onBackToday?: () => void;
  busy: boolean;
  /** Aperçu coach : on regarde, on ne coche rien. */
  readOnly?: boolean;
  extraSlots?: { key: string; label: string }[];
  onAddSlot?: (slot: string) => void;
  onToggle: (slot: string) => void;
  onSetStatus: (slot: string, status: MealStatus | null) => void;
  onCook: (slot: string) => void;
  /** Remplacer un aliment du repas par un équivalent. */
  onReplace: (slot: string, itemKey: string) => void;
  onAteOther: (slot: string) => void;
  onSkip: (slot: string) => void;
  onSelectDay: (date: string) => void;
  /** Coche d'un tap tous les repas passés restés sans réponse. */
  onMarkPast?: (slots: string[]) => void;
  onEditItem?: (slot: string, item: DayMealItem) => void;
  /** Retirer un aliment noté (appui long). */
  onRemoveItem?: (item: DayMealItem) => void;
  onAdd?: (slot: string) => void;
  /** « Qu'est-ce que t'as mangé ? » : ajout libre, repas choisi selon l'heure. */
  onQuickAdd?: (slot: string) => void;
  onChooseVariant?: (slot: string, variant: number) => void;
  onRestore?: (slot: string) => void;
  /** Encart affiché avant la journée (ex. pas encore de diète). */
  intro?: ReactNode;
  /** Bas de page (mode de suivi, réglages). */
  footer?: ReactNode;
}) {
  const t = useT();
  const [hhmm, setHhmm] = useState(nowHHMM);
  useEffect(() => {
    const id = setInterval(() => setHhmm(nowHHMM()), 60000);
    return () => clearInterval(id);
  }, []);
  const linked = openSlot && meals.some((m) => m.slot === openSlot) ? openSlot : null;
  const [open, setOpen] = useState<Set<string>>(() => new Set(linked ? [linked] : []));
  const [flash, setFlash] = useState<string | null>(linked);
  const [sheetSlot, setSheetSlot] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [showExtra, setShowExtra] = useState(false);

  // Arrivée depuis l'agenda (?repas=) ou un rappel (?meal=) : le repas est
  // déplié, amené au centre de l'écran et souligné quelques secondes.
  useEffect(() => {
    if (!linked) return;
    const raf = requestAnimationFrame(() => document.getElementById(`diet-day-${linked}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    const id = setTimeout(() => setFlash(null), 2800);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(id);
    };
  }, [linked]);

  const plannedMeals = meals.filter((m) => m.planned);
  const focus = isToday ? pickFocusMeal(plannedMeals.map((m) => m.slot), status, hhmm) : null;
  const focusMeal = focus ? meals.find((m) => m.slot === focus.slot) ?? null : null;
  const focusIdx = focus ? meals.findIndex((m) => m.slot === focus.slot) : meals.length;
  const pastOpen = isToday ? meals.filter((m, i) => m.planned && i < focusIdx && !status[m.slot] && hhmm >= m.time).map((m) => m.slot) : [];
  const sheetMeal = sheetSlot ? meals.find((m) => m.slot === sheetSlot) ?? null : null;
  const locked = busy || !!readOnly;
  const hasTarget = target.calories > 0;
  const remaining = Math.max(0, target.calories - eaten.calories);
  const over = eaten.calories > target.calories * 1.05;

  function openSheet(slot: string, replace = false) {
    setReplacing(replace);
    setSheetSlot(slot);
  }
  function replaceIn(m: DayMeal) {
    if (m.items.length === 1) onReplace(m.slot, m.items[0].key);
    else openSheet(m.slot, true);
  }
  function toggleOpen(slot: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(slot)) next.delete(slot);
      else next.add(slot);
      return next;
    });
  }

  const [hold, holdMenu] = useHoldMenu<{ slot: string; item: DayMealItem }>(({ slot, item }) => ({
    title: item.food.name,
    actions: [
      { label: "Modifier", icon: Pencil, run: () => onEditItem?.(slot, item) },
      !!item.logId && !!onRemoveItem && { label: "Supprimer", icon: Trash2, danger: true, run: () => onRemoveItem(item) },
    ],
  }));

  // Glisser la semaine de côté change de semaine, comme dans un agenda.
  const touchX = useRef<number | null>(null);
  const weekSwipe = {
    onTouchStart: (e: React.TouchEvent) => { touchX.current = e.touches[0].clientX; },
    onTouchEnd: (e: React.TouchEvent) => {
      const dx = e.changedTouches[0].clientX - (touchX.current ?? e.changedTouches[0].clientX);
      touchX.current = null;
      if (dx > 50 && canPrevWeek) onShiftWeek?.(-7);
      if (dx < -50 && canNextWeek) onShiftWeek?.(7);
    },
  };
  const sideCol = isToday && plannedMeals.length > 0;
  // Grand écran : semaine en haut, repas du moment à gauche, journée à droite.
  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:grid-rows-[auto_auto_auto_auto_auto_auto] lg:gap-x-4 lg:gap-y-3 lg:items-start">
      {holdMenu}
      {/* Ordre mobile (audit 2026-11-13) : kcal et macros, le repas du moment, la liste des repas, puis la semaine. */}
      {/* 1. La semaine en un coup d'œil, et le choix du jour */}
      <section aria-label={t("Ma semaine")} className="order-first lg:order-none lg:col-span-2 lg:row-start-1">
        <ol className="ep-week" data-pick="true" data-no-swipe {...weekSwipe}>
          {week.map((d) => {
            const num = parseInt(d.date.slice(8, 10), 10);
            const kindLabel = d.kind ? `, ${t(DAY_KIND_LABEL[d.kind]).toLowerCase()}` : "";
            return (
              <li key={d.date} data-today={d.isToday || undefined} data-picked={d.isSelected || undefined} data-done={(d.pct != null && d.pct >= 80) || undefined} data-planned={(d.pct != null && d.pct < 80) || undefined}>
                <button
                  type="button"
                  disabled={d.future || d.disabled}
                  onClick={() => onSelectDay(d.date)}
                  aria-label={`${d.letter} ${num}${kindLabel} : ${d.future ? t("à venir") : d.pct == null ? t("pas de données") : `${d.pct} %`}`}
                  aria-current={d.isSelected ? "date" : undefined}
                >
                  <span>{d.letter}</span>
                  <i>{num}</i>
                </button>
              </li>
            );
          })}
        </ol>
        {onShiftWeek && !isToday && (
          <div className="ep-week-nav" data-small="true">
            <button type="button" aria-label={t("Semaine précédente")} disabled={!canPrevWeek} onClick={() => onShiftWeek(-7)}><ChevronLeft size={18} /></button>
            {onBackToday && !isToday
              ? <button type="button" onClick={onBackToday} data-label="true">{t("Revenir à aujourd'hui")}</button>
              : <span>{weekTitle}{weekAvg != null && `, ${t("suivi à")} ${weekAvg} %`}</span>}
            <button type="button" aria-label={t("Semaine suivante")} disabled={!canNextWeek} onClick={() => onShiftWeek(7)}><ChevronRight size={18} /></button>
          </div>
        )}
      </section>

      <div className="order-3 lg:order-none lg:col-span-2 lg:row-start-5 space-y-3 empty:hidden">{intro}</div>

      {/* 2. Le repas du moment, en grand */}
      {isToday && focusMeal && focus && (
        <section aria-label={t("Repas du moment")} data-compact className="ep-hero order-2 lg:order-none lg:col-start-1 lg:row-start-4">
          <Pic name={mealPic(focusMeal.slot === "snack" ? "collation" : focusMeal.label, focusMeal.time)} size={84} bare className="ep-hero-pic" />
          <div className="ep-hero-text">
            <span className="ep-hero-kicker">{focusMeal.time}</span>
            <h2 className="ep-hero-title ep-hero-meal">{focusMeal.label}</h2>
          </div>
          <ul className="ep-hero-list">
            {focusMeal.items.map((i) => {
              const eq = simpleEquivalent(i.food, i.grams);
              return (
                <li key={i.key}>
                  <span>{i.food.name}{(eq || i.note) && <small>{[eq, i.note].filter(Boolean).join(", ")}</small>}</span>
                  <strong>{fmtGrams(i.grams)}</strong>
                </li>
              );
            })}
          </ul>
          <div className="ep-hero-actions">
            <button type="button" disabled={locked} onClick={() => onSetStatus(focusMeal.slot, "mange")} className="ep-hero-btn">{t("Mangé")}</button>
            <button type="button" disabled={locked || focusMeal.items.length === 0} onClick={() => replaceIn(focusMeal)} className="ep-hero-side" aria-label={t("Remplacer un aliment")}><ArrowLeftRight size={20} /></button>
            <button type="button" disabled={!!readOnly} onClick={() => openSheet(focusMeal.slot)} className="ep-hero-side" aria-label={t("Autres options du repas")}><MoreHorizontal size={22} /></button>
          </div>
        </section>
      )}

      {isToday && !focus && plannedMeals.length > 0 && (
        <section className="ep-tile ep-tile-row order-2 lg:order-none lg:col-start-1 lg:row-start-4">
          <span className="ep-tile-icon" data-ok="true"><Check size={20} strokeWidth={3} aria-hidden /></span>
          <span className="ep-tile-text"><strong>{t("Tous tes repas sont cochés")}</strong></span>
        </section>
      )}

      {/* 3. La journée : macros et repas */}
      <section aria-label={t("Ma journée")} className={`ep-day order-1 lg:order-none ${sideCol ? "lg:col-start-1 lg:row-start-3" : "lg:col-span-2 lg:row-start-3"}`}>
        {!isToday && <p className="ep-tile-sub first-letter:uppercase" style={{ margin: "0 0 10px" }}>{dayLabel}</p>}
        {hasTarget ? (
          <div className="ep-day-row">
            <KcalRing eaten={eaten.calories} toCome={toCome.calories} target={target.calories} format={fmtInt} label={over ? t("kcal en plus") : t("kcal restantes")} />
            <div className="ep-macros">
              {([["proteins", t("Protéines")], ["carbs", t("Glucides")], ["fats", t("Lipides")]] as const).map(([key, label]) => (
                <div key={key} data-hue={key}>
                  <span>{label}</span>
                  <strong>{fmtInt(eaten[key])}<small> / {fmtInt(target[key])} g</small></strong>
                  <MacroBar eaten={eaten[key]} toCome={toCome[key]} target={target[key]} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="ep-kcal" style={{ marginBottom: 0 }}><strong>{fmtInt(eaten.calories)}</strong><small>{t("kcal notées")}</small></div>
            <div className="ep-kcal-line"><span>{t("Protéines")} {fmtInt(eaten.proteins)} g</span><span>{t("Glucides")} {fmtInt(eaten.carbs)} g</span><span>{t("Lipides")} {fmtInt(eaten.fats)} g</span></div>
          </>
        )}
        {(dayKind || (nextKind && isToday)) && (
          <p className="ep-tile-sub" style={{ margin: "16px 0 0" }}>
            {dayKind && t(DAY_KIND_LABEL[dayKind.kind])}
            {dayKind && nextKind && nextKind.kind !== dayKind.kind && isToday && `. ${t("Demain")} ${t(DAY_KIND_LABEL[nextKind.kind]).toLowerCase()}, ${fmtInt(nextKind.kcal)} ${t("kcal")}`}
          </p>
        )}
      </section>

      {/* Noter en un geste : le champ ouvre l'ajout pour le repas de l'heure. */}
      {onQuickAdd && !readOnly && (
        <button type="button" onClick={() => onQuickAdd(isToday ? slotAt(hhmm) : "lunch")} className="ep-searchbar order-1 lg:order-none lg:col-span-2 lg:row-start-2">
          <PencilLine size={20} aria-hidden /> <span>{isToday ? t("Qu'est-ce que t'as mangé ?") : t("Ajouter ce que t'as mangé")}</span>
        </button>
      )}

      {/* 4. La liste des repas du jour */}
      <section aria-label={t("Mes repas")} className={`order-4 lg:order-none ${sideCol ? "lg:col-start-2 lg:row-start-3 lg:row-span-2" : "lg:col-span-2 lg:row-start-4"} rounded-[24px] bg-(--ep-s1) overflow-hidden`}>
        <div className="ep-sec-head" style={{ padding: "18px 18px 8px" }}>
          <h2>{t("Mes repas")}</h2>
          {adherence.pct != null && <span>{adherence.pct} %</span>}
        </div>

        {onMarkPast && !readOnly && pastOpen.length > 0 && (
          <button
            type="button"
            disabled={locked}
            onClick={() => onMarkPast(pastOpen)}
            className="mx-3.5 mb-2 w-[calc(100%-1.75rem)] min-h-[44px] rounded-xl border border-(--ep-ok)/35 bg-(--ep-ok)/[0.07] text-(--ep-ok) text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Check size={14} strokeWidth={3} /> {pastOpen.length > 1 ? `${t("J'ai suivi les")} ${pastOpen.length} ${t("repas précédents")}` : t("J'ai suivi le repas précédent")}
          </button>
        )}

        <ul>
          {meals.map((m) => {
            const st = status[m.slot];
            const isFocus = focus?.slot === m.slot;
            const isOpen = open.has(m.slot);
            const late = isToday && !st && m.planned && !isFocus && hhmm >= (SLOT_END[m.slot] ?? "23:59");
            const tag = st
              ? st === "mange"
                ? null
                : { label: t(STATUS_LABEL[st]), color: STATUS_COLOR[st] }
              : isFocus
                ? { label: focus?.when === "late" ? t("Pas coché") : focus?.when === "now" ? t("Maintenant") : t("Prochain"), color: focus?.when === "late" ? "var(--ep-warn)" : "var(--ep-accent-hi2)" }
                : late
                  ? { label: t("Pas coché"), color: "var(--ep-warn)" }
                  : null;
            const empty = m.items.length === 0;
            return (
              <li
                key={m.slot}
                id={`diet-day-${m.slot}`}
                className={`scroll-mt-20 border-t border-(--ep-line)/12 transition-shadow ${isFocus && !isOpen ? "bg-(--ep-accent)/[0.05]" : ""} ${isOpen ? "bg-(--ep-ink)/[0.025]" : ""}`}
                style={flash === m.slot ? { boxShadow: "inset 0 0 0 2px rgba(var(--ep-accent-rgb),0.7)" } : undefined}
              >
                <div className="flex items-stretch">
                  <button type="button" aria-expanded={isOpen} onClick={() => toggleOpen(m.slot)} className="flex-1 min-w-0 flex items-center gap-2 py-3 pl-3.5 text-left min-h-[84px]" style={{ gap: 14 }}>
                    <Pic name={mealPic(m.label, m.time)} size={56} />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-baseline gap-2 min-w-0">
                        <span className={`text-[16px] font-semibold tracking-tight truncate ${st === "saute" ? "text-(--ep-muted) line-through" : "text-(--ep-strong)"}`}>{m.label}</span>
                      </span>
                      {(
                        <span className="block text-[14px] text-(--ep-muted) truncate mt-0.5">
                          {tag ? <span style={{ color: tag.color }}>{tag.label}</span> : m.time}
                          {empty ? `, ${t("rien de noté")}` : `, ${fmtInt(m.macros.calories)} ${t("kcal")}`}
                        </span>
                      )}
                    </span>
                  </button>
                  {m.planned || !empty ? (
                    <button
                      type="button"
                      disabled={locked || (!m.planned && !st)}
                      onClick={() => onToggle(m.slot)}
                      aria-pressed={!!st}
                      aria-label={st ? `${m.label} : ${t(STATUS_LABEL[st])}. ${t("Toucher pour décocher")}` : `${t("Marquer")} ${m.label} ${t("comme mangé")}`}
                      className="w-16 min-h-[56px] flex items-center justify-center flex-shrink-0 disabled:opacity-100"
                    >
                      <StatusDot status={st} size={34} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={locked || !onAdd}
                      onClick={() => onAdd?.(m.slot)}
                      aria-label={`${t("Ajouter un aliment à")} ${m.label}`}
                      className="w-16 min-h-[56px] flex items-center justify-center flex-shrink-0 text-(--ep-muted) disabled:opacity-50"
                    >
                      <span className="w-[40px] h-[40px] rounded-full bg-(--ep-field) text-(--ep-strong) flex items-center justify-center">
                        <Plus size={20} />
                      </span>
                    </button>
                  )}
                </div>

                {isOpen && (
                  <div className="px-4 pb-4">
                    {m.variants && m.variants.length > 1 && onChooseVariant && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {m.variants.map((v) => (
                          <button
                            key={v}
                            type="button"
                            disabled={locked}
                            onClick={() => v !== m.variant && onChooseVariant(m.slot, v)}
                            className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold ${m.variant === v ? "bg-(--ep-accent)/15 border-(--ep-accent)/50 text-(--ep-accent-hi2)" : "border-(--ep-line)/30 text-(--ep-muted)"}`}
                          >
                            {v === 1 ? t("Choix habituel") : `${t("Option")} ${v}`}
                          </button>
                        ))}
                      </div>
                    )}

                    {empty ? (
                      <p className="py-1 text-[12px] text-(--ep-muted)">{m.planned ? t("Rien de prévu pour ce repas.") : t("Ajoute ce que tu as mangé.")}</p>
                    ) : (
                      <ul className="divide-y divide-(--ep-line)/12">
                        {m.items.map((i) => {
                          const eq = simpleEquivalent(i.food, i.grams);
                          const canEdit = !readOnly && !!onEditItem && (m.editable ? m.editable(i) : false);
                          const body = (
                            <>
                              <span className="flex-1 min-w-0">
                                <span className="block text-[14px] leading-snug text-(--ep-ink)/90 break-words">
                                  {i.food.name}
                                  {i.overridden && <Shuffle size={11} className="inline ml-1.5 -mt-0.5 text-(--ep-accent-hi2)" aria-label={t("remplacé")} />}
                                </span>
                                {/* Allégé (2026-12-15) : plus de kcal ni de macros par aliment, le total du repas est déjà en haut. */}
                                {(eq || (i.adjusted && i.planGrams != null)) && (
                                  <span className="block text-[11px] leading-snug text-(--ep-muted) tabular-nums">
                                    {eq}
                                    {i.adjusted && i.planGrams != null && (
                                      <span className="text-(--ep-warn)">
                                        {eq ? " · " : ""}
                                        {t("ajusté (plan")} {fmtGrams(i.planGrams)})
                                      </span>
                                    )}
                                  </span>
                                )}
                                {i.note && <span className="block text-[11px] leading-snug text-(--ep-muted) italic">{i.note}</span>}
                              </span>
                              <span className="text-[15px] font-semibold text-(--ep-strong) tabular-nums whitespace-nowrap">{fmtGrams(i.grams)}</span>
                            </>
                          );
                          return (
                            <li key={i.key}>
                              {canEdit ? (
                                <button type="button" {...hold({ slot: m.slot, item: i })} onClick={() => onEditItem!(m.slot, i)} className="w-full flex items-center gap-3 py-2 text-left">
                                  {body}
                                </button>
                              ) : (
                                <div className="flex items-center gap-3 py-2">{body}</div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {m.canRestore && onRestore && !st && (
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onRestore(m.slot)}
                        className="mt-2 w-full min-h-[40px] rounded-xl border border-(--ep-line)/35 text-(--ep-ink)/75 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <RotateCcw size={13} /> {t("Remettre le repas du plan")}
                      </button>
                    )}

                    {!readOnly && (
                      <div className="mt-2 flex gap-2">
                        {m.planned && (
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => (st ? onToggle(m.slot) : onSetStatus(m.slot, "mange"))}
                            className={`flex-1 min-h-[44px] rounded-full text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                              st ? "bg-(--ep-field) text-(--ep-ink)" : "bg-(--ep-accent) text-(--ep-on-accent)"
                            }`}
                          >
                            {st ? (
                              <>
                                <RotateCcw size={13} /> {t("Décocher")}
                              </>
                            ) : (
                              <>
                                <Check size={15} strokeWidth={3} /> {t("Mangé")}
                              </>
                            )}
                          </button>
                        )}
                        {m.planned && !empty && (
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => replaceIn(m)}
                            aria-label={t("Remplacer un aliment")}
                            className="min-h-[44px] w-11 rounded-full bg-(--ep-field) text-(--ep-ink)/75 inline-flex items-center justify-center disabled:opacity-50"
                          >
                            <ArrowLeftRight size={16} />
                          </button>
                        )}
                        {onAdd && (
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => onAdd(m.slot)}
                            aria-label={`${t("Ajouter un aliment à")} ${m.label}`}
                            className={`min-h-[44px] rounded-full bg-(--ep-field) text-(--ep-ink)/75 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                              m.planned ? "w-11" : "flex-1 text-[12px] font-semibold uppercase tracking-wider"
                            }`}
                          >
                            <Plus size={16} />
                            {!m.planned && t("Ajouter")}
                          </button>
                        )}
                        {m.planned && (
                          <button
                            type="button"
                            onClick={() => openSheet(m.slot)}
                            aria-label={t("Autres options du repas")}
                            className="min-h-[44px] w-11 rounded-full bg-(--ep-field) text-(--ep-ink)/75 inline-flex items-center justify-center"
                          >
                            <MoreHorizontal size={17} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {onAddSlot && !readOnly && extraSlots.length > 0 && (
          <div className="border-t border-(--ep-line)/12 px-3.5 py-2">
            {!showExtra ? (
              <button type="button" onClick={() => setShowExtra(true)} className="min-h-[48px] inline-flex items-center gap-2 text-[15px] font-medium text-(--ep-muted)">
                <Plus size={14} /> {plannedMeals.length > 0 ? t("Ajouter un repas hors plan") : t("Ajouter un repas")}
              </button>
            ) : (
              <div className="flex flex-wrap gap-1.5 py-1">
                {extraSlots.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => {
                      onAddSlot(s.key);
                      setShowExtra(false);
                      setOpen((prev) => new Set(prev).add(s.key));
                    }}
                    className="px-3 py-1.5 rounded-full bg-(--ep-field) text-[14px] font-medium text-(--ep-ink)"
                  >
                    {t(s.label)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {footer && <div className="order-6 lg:order-none lg:col-span-2 lg:row-start-6">{footer}</div>}

      {/* Panneau d'un repas : cuisine, remplacement, écart, sauté */}
      {sheetMeal && (
        <Sheet title={sheetMeal.label} subtitle={sheetMeal.time} onClose={() => setSheetSlot(null)}>
          {!replacing ? (
            <div className="space-y-2">
              {sheetMeal.items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSheetSlot(null);
                    onCook(sheetMeal.slot);
                  }}
                  className="w-full min-h-[60px] rounded-2xl bg-(--ep-field) px-4 flex items-center gap-3 text-left"
                >
                  <ChefHat size={17} className="text-(--ep-muted) flex-shrink-0" />
                  <span className="flex-1 text-[16px] font-semibold text-(--ep-strong)">{t("Je cuisine")}</span>
                </button>
              )}
              {sheetMeal.items.length > 0 && (
                <button type="button" disabled={busy} onClick={() => setReplacing(true)} className="w-full min-h-[60px] rounded-2xl bg-(--ep-field) px-4 flex items-center gap-3 text-left disabled:opacity-50">
                  <ArrowLeftRight size={16} className="text-(--ep-muted) flex-shrink-0" />
                  <span className="flex-1 text-[16px] font-semibold text-(--ep-strong)">{t("J'ai remplacé un aliment")}</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setSheetSlot(null);
                  onAteOther(sheetMeal.slot);
                }}
                className="w-full min-h-[60px] rounded-2xl bg-(--ep-field) px-4 flex items-center gap-3 text-left disabled:opacity-50"
              >
                <UtensilsCrossed size={16} className="text-(--ep-muted) flex-shrink-0" />
                <span className="flex-1 text-[16px] font-semibold text-(--ep-strong)">{t("J'ai mangé autre chose")}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setSheetSlot(null);
                  onSkip(sheetMeal.slot);
                }}
                className="w-full min-h-[60px] rounded-2xl bg-(--ep-field) px-4 flex items-center gap-3 text-left disabled:opacity-50"
              >
                <SkipForward size={16} className="text-(--ep-muted) flex-shrink-0" />
                <span className="block text-[16px] font-semibold text-(--ep-strong)">{t("Je l'ai sauté")}</span>
              </button>
              {status[sheetMeal.slot] && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onSetStatus(sheetMeal.slot, null);
                    setSheetSlot(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl text-xs font-semibold text-(--ep-muted) inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 size={13} /> {t("Effacer ma réponse")} ({t(STATUS_LABEL[status[sheetMeal.slot]!])})
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-(--ep-ink)/70">{t("Lequel ?")}</p>
              {sheetMeal.items.map((i) => (
                <button
                  key={i.key}
                  type="button"
                  onClick={() => {
                    const slot = sheetMeal.slot;
                    setSheetSlot(null);
                    onReplace(slot, i.key);
                  }}
                  className="w-full min-h-[60px] rounded-2xl bg-(--ep-field) px-4 flex items-center gap-3 text-left"
                >
                  <span className="flex-1 min-w-0 text-[15px] text-(--ep-strong) break-words">{i.food.name}</span>
                  <span className="text-sm font-semibold text-(--ep-ink)/60 tabular-nums whitespace-nowrap">{fmtGrams(i.grams)}</span>
                  <ChevronRight size={16} className="text-(--ep-muted) flex-shrink-0" />
                </button>
              ))}
              <button type="button" onClick={() => setReplacing(false)} className="w-full min-h-[44px] text-xs font-semibold text-(--ep-muted)">
                {t("Retour")}
              </button>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
