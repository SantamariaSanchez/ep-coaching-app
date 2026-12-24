"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Copy, Download, MoreHorizontal, Pencil, Plus, Repeat, Search, Target, Trash2, Upload } from "lucide-react";
import Fab from "@/components/ui/Fab";
import Figures from "@/components/ui/Figures";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import BankImportSheet from "@/components/coach/finance/BankImportSheet";
import EntrySheet from "@/components/coach/finance/EntrySheet";
import GoalSheet from "@/components/coach/finance/GoalSheet";
import { categoryBreakdown, monthSeries, monthTotals, recurringToCarry, shiftMonth } from "@/lib/coach-finance-insights";
import { contributionsToSetAside, detectSubscriptions, monthProjection, yearTotals } from "@/lib/finance-pro";
import { eur, eurRound } from "@/lib/finance-format";
import type { FinanceEntry, FinanceSettings } from "@/lib/coach-finance";
import { safeAction } from "@/lib/safe-action";
import { createFinanceEntry, deleteFinanceEntry } from "@/app/dashboard/coach/compta/actions";

const monthName = (month: string, long = true) =>
  new Intl.DateTimeFormat("fr-FR", long ? { month: "long", year: "numeric" } : { month: "short" }).format(new Date(`${month}-15T12:00:00`));
const dayName = (iso: string, year: boolean) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", ...(year ? { year: "2-digit" } : {}) }).format(new Date(`${iso}T12:00:00`));
const byDate = (a: FinanceEntry, b: FinanceEntry) => b.entry_date.localeCompare(a.entry_date);
const csvCell = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Lignes montrées d'un coup : un relevé importé en compte des centaines. */
const PAGE = 60;
/** En dessous, chercher va moins vite que regarder. */
const SEARCH_FROM = 10;

type Tab = "lignes" | "categories" | "abonnements";
type Open = { kind: "entry"; entry: FinanceEntry | null } | { kind: "goal" | "import" | "menu" };

// Ce qui rentre, ce qui sort, ce qu'il reste. Le chiffre du mois en haut, le
// détail dessous, un appui long sur une ligne pour la modifier ou l'enlever.
export default function CoachFinanceTracker({ initialEntries, settings: initialSettings, today }: { initialEntries: FinanceEntry[]; settings: FinanceSettings; today: string }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [entries, setEntries] = useState(initialEntries);
  // useState ne reprend jamais une nouvelle prop : on la suit au rendu.
  const [prevInitial, setPrevInitial] = useState(initialEntries);
  if (prevInitial !== initialEntries) {
    setPrevInitial(initialEntries);
    setEntries(initialEntries);
  }
  const [settings, setSettings] = useState(initialSettings);
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [tab, setTab] = useState<Tab>("lignes");
  const [only, setOnly] = useState<"revenu" | "depense" | null>(null);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<Open | null>(null);
  const [busy, start] = useTransition();

  const totals = useMemo(() => monthTotals(entries, month), [entries, month]);
  const series = useMemo(() => monthSeries(entries, month, 6), [entries, month]);
  const goal = useMemo(() => monthProjection(entries, month, today, settings.monthly_goal, settings.offer_price), [entries, month, today, settings]);
  const spent = useMemo(() => categoryBreakdown(entries, month, "depense"), [entries, month]);
  const subs = useMemo(() => detectSubscriptions(entries, month), [entries, month]);
  const toCarry = useMemo(() => recurringToCarry(entries, month), [entries, month]);
  const year = useMemo(() => yearTotals(entries, month.slice(0, 4)), [entries, month]);
  const aside = contributionsToSetAside(totals.revenue, settings.contribution_rate);
  const max = Math.max(1, ...series.flatMap((x) => [x.revenue, x.expense]));

  // Une recherche regarde tout l'historique (« combien Canva cette année ? »),
  // sans recherche on reste sur le mois affiché.
  const q = query.trim().toLowerCase();
  const lines = useMemo(
    () => entries.filter((e) => (q ? `${e.label} ${e.category}`.toLowerCase().includes(q) : e.entry_date.startsWith(month)) && (!only || e.kind === only)),
    [entries, month, only, q]
  );
  const found = lines.reduce((s, e) => s + (e.kind === "revenu" ? e.amount : -e.amount), 0);

  const [hold, menu] = useHoldMenu((e: FinanceEntry) => ({
    title: e.label,
    actions: [
      { label: t("Modifier"), icon: Pencil, run: () => setOpen({ kind: "entry", entry: e }) },
      { label: t("Copier"), icon: Copy, run: () => { void navigator.clipboard.writeText(`${e.label} · ${eur(e.amount)} · ${dayName(e.entry_date, true)}`).then(() => toast(t("Copié"))); } },
      { label: t("Supprimer"), icon: Trash2, danger: true, run: () => remove(e) },
    ],
  }));

  function goTo(next: string) {
    setMonth(next);
    setShown(PAGE);
  }

  function keep(e: FinanceEntry) {
    setEntries((prev) => [e, ...prev.filter((x) => x.id !== e.id)].sort(byDate));
  }

  async function add(e: FinanceEntry) {
    const r = await safeAction(() => createFinanceEntry({ kind: e.kind, category: e.category, label: e.label, amount: e.amount, entryDate: e.entry_date, note: e.note ?? undefined }));
    if (r.error || !r.id) { toast(t(r.error ?? "Ça n'a pas marché, réessaie."), { error: true }); return false; }
    keep({ ...e, id: r.id });
    return true;
  }

  function remove(e: FinanceEntry) {
    setEntries((prev) => prev.filter((x) => x.id !== e.id));
    start(async () => {
      const r = await safeAction(() => deleteFinanceEntry(e.id));
      if (r.error) { keep(e); toast(t(r.error), { error: true }); return; }
      toast(t("Ligne supprimée"), { actionLabel: t("Annuler"), onAction: () => void add(e) });
    });
  }

  function carry() {
    const items = toCarry;
    start(async () => {
      for (const it of items) {
        if (!(await add({ ...it, id: "", coach_id: "", note: null, created_at: new Date().toISOString(), source: "manual" }))) return;
      }
    });
  }

  function exportCsv() {
    const rows = [["Date", "Type", "Catégorie", "Libellé", "Montant"], ...entries.map((e) => [e.entry_date, e.kind, e.category, e.label, e.amount.toFixed(2).replace(".", ",")])];
    const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(csvCell).join(";")).join("\n")}`], { type: "text/csv;charset=utf-8;" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `compta-${today}.csv` });
    a.click();
    URL.revokeObjectURL(url);
    setOpen(null);
  }

  const missing = goal.missing === 0
    ? t("Objectif atteint")
    : `${t("Il te manque")} ${eurRound(goal.missing ?? 0)}${goal.clientsNeeded ? `, ${t("soit")} ${goal.clientsNeeded} ${t(goal.clientsNeeded > 1 ? "ventes" : "vente")} ${t("à")} ${eur(settings.offer_price ?? 0)}` : ""}`;

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 120px" }}>
      <h1 className="sr-only">{t("Compta")}</h1>
      <div className="ep-fin-month">
        <button type="button" className="ep-round-btn" aria-label={t("Mois précédent")} onClick={() => goTo(shiftMonth(month, -1))}><ChevronLeft size={20} aria-hidden /></button>
        <strong>{monthName(month)}</strong>
        <button type="button" className="ep-round-btn" aria-label={t("Mois suivant")} disabled={month >= thisMonth} onClick={() => goTo(shiftMonth(month, 1))}><ChevronRight size={20} aria-hidden /></button>
        <button type="button" className="ep-round-btn" aria-label={t("Options")} onClick={() => setOpen({ kind: "menu" })}><MoreHorizontal size={20} aria-hidden /></button>
      </div>

      <div className="ep-big">
        <strong>{eurRound(totals.profit)}</strong>
        <span>{t("de bénéfice")}</span>
      </div>
      <Figures items={[
        { value: eurRound(totals.revenue), label: t("rentrés") },
        { value: eurRound(totals.expense), label: t("sortis") },
        ...(aside !== null ? [{ value: eurRound(aside), label: t("à mettre de côté") }] : []),
      ]} />

      {goal.goal !== null ? (
        <button type="button" className="ep-fin-goal" onClick={() => setOpen({ kind: "goal" })}>
          <span className="ep-meter" data-strong><i style={{ width: `${(goal.progress ?? 0) * 100}%` }} /></span>
          <span>{missing}</span>
        </button>
      ) : (
        <button type="button" className="ep-btn-secondary" style={{ alignSelf: "center" }} onClick={() => setOpen({ kind: "goal" })}>{t("Fixer un objectif")}</button>
      )}

      {entries.length === 0 ? (
        <div className="ep-empty">
          <Pic name="portefeuille" size={120} />
          <strong>{t("Rien pour l'instant")}</strong>
          <button type="button" className="ep-btn-primary" onClick={() => setOpen({ kind: "import" })}>{t("Importer un relevé")}</button>
        </div>
      ) : (
        <>
          <div>
            <div className="ep-fin-bars">
              {series.map((x) => (
                <button key={x.month} type="button" aria-pressed={x.month === month} aria-label={`${monthName(x.month)} : ${eurRound(x.revenue)} ${t("rentrés")}, ${eurRound(x.expense)} ${t("sortis")}`} onClick={() => goTo(x.month)}>
                  <span><i style={{ height: `${(x.revenue / max) * 100}%` }} /><i data-out style={{ height: `${(x.expense / max) * 100}%` }} /></span>
                  <small>{monthName(x.month, false).replace(".", "")}</small>
                </button>
              ))}
            </div>
            <p className="ep-fin-year">{month.slice(0, 4)} : {eurRound(year.net)} {t("de bénéfice")}</p>
          </div>

          {toCarry.length > 0 && (
            <div className="ep-group">
              <button type="button" className="ep-group-row" disabled={busy} onClick={carry}>
                <Repeat size={20} className="ep-group-icon" aria-hidden />
                <span className="ep-group-text"><strong>{t("Reporter les dépenses fixes")}</strong><small>{toCarry.map((x) => x.label).slice(0, 3).join(", ")}{toCarry.length > 3 ? "…" : ""}</small></span>
                <span className="ep-group-side">{eur(toCarry.reduce((s, x) => s + x.amount, 0))}</span>
              </button>
            </div>
          )}

          <div className="ep-seg" role="tablist">
            {([["lignes", "Lignes"], ["categories", "Catégories"], ["abonnements", "Abonnements"]] as const).map(([id, name]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{t(name)}</button>
            ))}
          </div>

          {tab === "lignes" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {entries.length >= SEARCH_FROM && (
                <label className="ep-searchbar"><Search size={19} aria-hidden /><input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} placeholder={t("Chercher dans tout")} aria-label={t("Chercher dans tout")} autoComplete="off" /></label>
              )}
              <div className="ep-chips">
                {([["depense", "Dépenses"], ["revenu", "Revenus"]] as const).map(([id, name]) => (
                  <button key={id} type="button" className="ep-chip" aria-pressed={only === id} onClick={() => { setOnly(only === id ? null : id); setShown(PAGE); }}>{t(name)}</button>
                ))}
                {(q || only) && lines.length > 0 && <span className="ep-fin-found">{found >= 0 ? "" : "-"}{eur(Math.abs(found))}</span>}
              </div>
              {lines.length === 0 ? <p className="ep-group ep-group-empty">{t(q ? "Rien trouvé" : "Rien ce mois-ci")}</p> : (
                <div className="ep-group" data-plain>
                  {lines.slice(0, shown).map((e) => (
                    <button key={e.id} type="button" className="ep-group-row" {...hold(e)} onClick={() => setOpen({ kind: "entry", entry: e })}>
                      <span className="ep-group-text"><strong>{e.label}</strong><small>{dayName(e.entry_date, !!q)} · {t(e.category)}</small></span>
                      <span className="ep-group-side" data-tone={e.kind === "revenu" ? "good" : undefined}>{e.kind === "revenu" ? "+" : "-"}{eur(e.amount)}</span>
                    </button>
                  ))}
                </div>
              )}
              {lines.length > shown && <button type="button" className="ep-btn-secondary" style={{ alignSelf: "center" }} onClick={() => setShown(shown + PAGE)}>{t("Voir la suite")}</button>}
            </div>
          )}

          {tab === "categories" && (spent.length === 0 ? <p className="ep-group ep-group-empty">{t("Aucune dépense ce mois-ci")}</p> : (
            <div className="ep-group" data-plain>
              {spent.map((c) => (
                <div key={c.category} className="ep-group-row">
                  <span className="ep-group-text"><strong>{t(c.category)}</strong><span className="ep-meter" style={{ marginTop: 8 }}><i style={{ width: `${c.share * 100}%` }} /></span></span>
                  <span className="ep-group-side">{eur(c.amount)}</span>
                </div>
              ))}
            </div>
          ))}

          {tab === "abonnements" && (subs.items.length === 0 ? <p className="ep-group ep-group-empty">{t("Une dépense qui revient chaque mois apparaît ici.")}</p> : (
            <>
              <Figures items={[{ value: eur(subs.monthly), label: t("par mois") }, { value: eurRound(subs.monthly * 12), label: t("par an") }]} />
              <div className="ep-group" data-plain>
                {subs.items.map((s) => (
                  <div key={s.label} className="ep-group-row">
                    <span className="ep-group-text"><strong>{s.label}</strong><small>{eurRound(s.amount * 12)} {t("par an")}</small></span>
                    <span className="ep-group-side">{eur(s.amount)}</span>
                  </div>
                ))}
              </div>
            </>
          ))}
        </>
      )}

      <Fab label={t("Nouvelle ligne")} onClick={() => setOpen({ kind: "entry", entry: null })}><Plus size={26} aria-hidden /></Fab>
      {menu}
      {open?.kind === "entry" && <EntrySheet entry={open.entry} today={month === thisMonth ? today : `${month}-01`} onClose={() => setOpen(null)} onSaved={keep} onDelete={remove} />}
      {open?.kind === "goal" && <GoalSheet settings={settings} onClose={() => setOpen(null)} onSaved={setSettings} />}
      {open?.kind === "import" && <BankImportSheet entries={entries} onClose={() => setOpen(null)} onDone={() => router.refresh()} />}
      {open?.kind === "menu" && (
        <Sheet label={t("Options")} onClose={() => setOpen(null)}>
          <div className="ep-group ep-settings" style={{ marginTop: 34 }}>
            <button type="button" className="ep-group-row" onClick={() => setOpen({ kind: "goal" })}><Target size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Objectif et cotisations")}</strong></span></button>
            <button type="button" className="ep-group-row" onClick={() => setOpen({ kind: "import" })}><Upload size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Importer un relevé")}</strong></span></button>
            {entries.length > 0 && <button type="button" className="ep-group-row" onClick={exportCsv}><Download size={20} aria-hidden /><span className="ep-group-text"><strong>{t("Exporter en CSV")}</strong></span></button>}
          </div>
        </Sheet>
      )}
    </div>
  );
}
