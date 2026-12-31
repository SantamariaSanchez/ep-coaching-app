"use client";

import { markFirstWin } from "@/lib/push-moment";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { changedFields, fieldFilled, formatHours, hoursBetween, parseDecimal, parseHours } from "@/lib/bilan-quick";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import TimeField from "@/components/ui/TimeField";
import { useT } from "@/components/i18n/I18nProvider";
import type { BilanField } from "@/lib/tracking-profile";
import type { DailyLog } from "@/utils/daily-logs";
import { frNumber } from "@/lib/fr-number";
import { weighUp, type WeighPoint } from "@/lib/weigh-up";

// Bilan du jour en un seul écran, pensé pour moins de 20 secondes. Seuls les
// champs que le moteur de tracking juge utiles à cette personne sont affichés
// (lib/tracking-profile.ts), le reste sous « Plus de détails ».
//
// 03/11/2026 (retour d'Emmanuel) : plus d'enregistrement à chaque tap. Les
// réponses restent en brouillon, se tapent au clavier (poids, sommeil « 7h30 »)
// ou s'ajustent avec − / +, et partent en un seul envoi avec le bouton
// « Enregistrer le bilan ». La dernière valeur connue n'est plus pré-remplie
// en douce : en gris, elle se reprend d'un tap.

// Replié, le bilan dit ce qu'il reste à noter : l'anneau donne déjà le compte.
const FIELD_NAMES: Record<BilanField, string> = {
  poids: "Poids", seance: "Séance", pas: "Pas", energie: "Énergie", sommeil: "Sommeil", digestion: "Digestion", stress: "Stress", humeur: "Moral", faim: "Faim",
  courbatures: "Courbatures", hydratation: "Eau bue", sommeil_qualite: "Score de sommeil", horaires_sommeil: "Coucher et lever", cardio_repos: "Cœur",
};

export type QuickAction = (
  prev: { error?: string; success?: boolean } | null,
  formData: FormData
) => Promise<{ error?: string; success?: boolean }>;

export interface QuickBilanProps {
  today: string;
  existing: DailyLog | null;
  action: QuickAction;
  /** Champs principaux (niveau de suivi ∩ modules actifs), dans l'ordre. */
  fields: BilanField[];
  /** Champs permis par la personne mais hors niveau : sous « Plus de détails ». */
  extraFields: BilanField[];
  /** Jour de pesée pour cette personne ? Sinon la pesée est repliée. */
  isWeighDay: boolean;
  nextWeighLabel?: string | null;
  lastWeight: number | null;
  /** Pesées des 8 derniers jours. Vide pendant une grossesse : rien n'est dit sur l'eau. */
  weighs?: WeighPoint[];
  lastSleep: number | null;
  autoSteps: number | null;
  /** Nom de la séance du jour (programme), pour cocher « séance faite » en un tap. */
  sessionName?: string | null;
  /** Diète du jour suivie ? Une seule question quand un plan existe. */
  hasPlan?: boolean;
  trackerHref?: string;
  /** Sommeil et FC importés automatiquement : rien à saisir. */
  tone?: "encourageant" | "neutre" | "technique";
  /** Message affiché une fois le bilan complet. */
  doneNote?: string | null;
  /** Accueil : replié sur une ligne, s'ouvre d'un tap. */
  collapsible?: boolean;
  /** Sous les champs une fois ouvert (lien vers le bilan complet). */
  footer?: React.ReactNode;
}

function Chips<T extends string | number>({ value, options, onPick, label }: { value: T | null; options: { v: T; label: string; name?: string }[]; onPick: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="ep-bl-chips" data-dots={options.length === 5 || undefined}>
      {options.map((o) => (
        <button key={String(o.v)} type="button" aria-pressed={value === o.v} aria-label={o.name} title={o.name} onClick={() => onPick(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

/**
 * Champ numérique : on tape la valeur au clavier, ou on ajuste avec − / +.
 * Rien ne part au serveur ici. La dernière valeur connue s'affiche en gris,
 * jamais comptée comme saisie sans un tap.
 */
function NumberInput({
  value, onChange, parse, format, editFormat, step, min, max, unit, label, suggestion, inputMode = "decimal", placeholder,
}: {
  value: number | null; onChange: (n: number | null) => void; parse: (raw: string) => number | null;
  format: (n: number) => string; editFormat?: (n: number) => string; step: number; min: number; max: number; unit: string; label: string;
  suggestion?: number | null; inputMode?: "decimal" | "numeric" | "text"; placeholder?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const decimals = String(step).split(".")[1]?.length ?? 0;
  const clamp = (n: number) => Math.min(max, Math.max(min, Number(n.toFixed(decimals))));
  const edit = editFormat ?? format;

  function typed(raw: string) {
    setText(raw);
    if (raw.trim() === "") { setInvalid(false); onChange(null); return; }
    const n = parse(raw);
    const ok = n != null && n >= min && n <= max;
    setInvalid(!ok);
    if (ok) onChange(n);
  }
  function bump(delta: number) {
    const base = value ?? suggestion ?? null;
    if (base == null) return; // rien de connu : on tape la valeur
    const next = clamp(base + delta);
    setText(null);
    setInvalid(false);
    onChange(next);
  }
  const shown = text ?? (value == null ? "" : format(value));
  return (
    <div className="ep-bl-num" data-empty={value == null || undefined} data-bad={invalid || undefined}>
      <button type="button" onClick={() => bump(-step)} aria-label={`${label} −`}><Minus size={16} aria-hidden /></button>
      <label>
        <span className="sr-only">{label}</span>
        <input
          type="text" inputMode={inputMode} enterKeyHint="done" autoComplete="off" data-big
          value={shown}
          placeholder={suggestion != null ? format(suggestion) : placeholder ?? "-"}
          size={Math.max(3, (shown || (suggestion != null ? format(suggestion) : placeholder ?? "")).length)}
          onFocus={(e) => {
            // Dernière valeur connue en gris : la toucher la reprend, puis on la corrige.
            const start = value ?? suggestion ?? null;
            if (value == null && start != null) onChange(start);
            setText(start == null ? "" : edit(start));
            requestAnimationFrame(() => e.target.select());
          }}
          onChange={(e) => typed(e.target.value)}
          onBlur={() => { setText(null); setInvalid(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
          aria-invalid={invalid}
        />
        {unit && <small aria-hidden>{unit}</small>}
      </label>
      <button type="button" onClick={() => bump(step)} aria-label={`${label} +`}><Plus size={16} aria-hidden /></button>
    </div>
  );
}

const TRI = [{ v: "low", label: "Bas" }, { v: "medium", label: "Moyen" }, { v: "high", label: "Haut" }];

export default function QuickBilan(props: QuickBilanProps) {
  const t = useT();
  const { today, existing, action } = props;
  // Ce qui est en base / ce que la personne est en train de remplir
  // (sauvegardé tout seul 1,5 s après la dernière saisie, voir save()).
  const [saved, setSaved] = useState<Partial<DailyLog>>(existing ?? {});
  const [log, setLog] = useState<Partial<DailyLog>>(existing ?? {});
  const [diet, setDiet] = useState<"oui" | "non" | null>(null);
  // Réponse déjà envoyée : elle reste cochée à l'écran, sans repartir deux fois.
  const [dietSent, setDietSent] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [weighAnyway, setWeighAnyway] = useState(false);
  const doneSent = useRef(false);

  const hasClockRow = [...props.fields, ...props.extraFields].includes("horaires_sommeil");
  // Niveau Avancé : une quinzaine de données, les 6 premières à l'écran, le
  // reste sous « Plus de détails » (jamais perdu, jamais obligatoire).
  const MAX_PRIMARY = 7;
  const five = (low: string, high: string) => [1, 2, 3, 4, 5].map((v) => ({ v, label: String(v), name: v === 1 ? `1, ${low}` : v === 5 ? `5, ${high}` : undefined }));
  const shortList = props.fields.slice(0, MAX_PRIMARY);
  const primary = shortList;
  const details = [...props.fields.filter((f) => !shortList.includes(f)), ...props.extraFields];
  if (props.fields.includes("sommeil") && !hasClockRow) details.unshift("horaires_sommeil");

  const needsWeigh = primary.includes("poids") && (props.isWeighDay || weighAnyway || existing?.weight_morning != null);
  const required = primary.filter((f) => (f === "poids" ? needsWeigh : true));
  const doneCount = required.filter((f) => fieldFilled(f, log)).length;
  const complete = required.length > 0 && doneCount === required.length;
  const savedComplete = required.length > 0 && required.every((f) => fieldFilled(f, saved));
  const changes = changedFields(saved as Record<string, unknown>, log as Record<string, unknown>);
  const dirty = Object.keys(changes).length > 0 || (diet === "oui" && !dietSent);

  // Saisie non enregistrée : le navigateur prévient avant de quitter la page.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function put(patch: Partial<DailyLog>) {
    setLog((l) => ({ ...l, ...patch }));
    if (status !== "saving") setStatus("idle");
  }
  // L'horloge (coucher / lever) calcule la durée de sommeil toute seule.
  function putClock(patch: Partial<DailyLog>) {
    setLog((l) => {
      const next = { ...l, ...patch };
      const d = hoursBetween(next.bedtime_actual, next.wake_time_actual);
      return d != null ? { ...next, sleep_hours: d } : next;
    });
    if (status !== "saving") setStatus("idle");
  }

  /** Un seul envoi avec tout ce qui a changé. Bilan complet : points et coach prévenu, une fois.
   *  Optimiste (2026-12-15) : « Enregistré » s'affiche tout de suite, l'envoi
   *  part en arrière-plan, et seule une erreur se voit (le bilan redevient
   *  « non enregistré » avec le message). `auto` : sauvegarde silencieuse en
   *  cours de saisie ; dès que tout est rempli, elle valide le bilan (points, coach prévenu, une fois). */
  async function save(opts?: { auto?: boolean }): Promise<boolean> {
    if (!dirty) return true;
    const fd = new FormData();
    fd.set("log_date", today);
    for (const [k, v] of Object.entries(changes)) fd.set(k, v == null ? "" : String(v));
    if ("weight_morning" in changes && changes.weight_morning != null) fd.set("weight_time", new Date().toTimeString().slice(0, 5));
    const sendDiet = diet === "oui" && !dietSent && !opts?.auto;
    if (sendDiet) fd.set("diet_followed", "oui");
    const finishing = complete && !doneSent.current && !savedComplete;
    if (!finishing) fd.set("autosave", "1");
    const before = saved;
    setSaved(log);
    if (sendDiet) setDietSent(true);
    setStatus("saved");
    setErrorText(null);
    if (finishing) doneSent.current = true;
    try {
      const res = await action(null, fd);
      if (res.error) throw new Error(res.error);
      if (finishing) markFirstWin();
      return true;
    } catch (e) {
      if (finishing) doneSent.current = false;
      setSaved(before);
      if (sendDiet) setDietSent(false);
      setStatus("error");
      setErrorText(e instanceof Error && e.message ? e.message : t("Connexion perdue, réessaie."));
      return false;
    }
  }

  // Sauvegarde auto 1,5 s après la dernière saisie : rien n'est perdu si on
  // quitte la page, sans attendre d'appuyer sur le bouton.
  const autoRef = useRef(save);
  useEffect(() => { autoRef.current = save; });
  const changesKey = JSON.stringify(changes);
  useEffect(() => {
    if (changesKey === "{}") return;
    const id = setTimeout(() => void autoRef.current({ auto: true }), 1500);
    return () => clearTimeout(id);
  }, [changesKey]);

  // Le poids est monté : une phrase, au moment où elle l'écrit.
  const up = weighUp(today, log.weight_morning, props.weighs ?? []);

  const row = (f: BilanField) => {
    switch (f) {
      case "poids":
        if (!needsWeigh) {
          return (
            <Row key={f} label={t("Poids")}>
              <button type="button" className="ep-bl-link" onClick={() => setWeighAnyway(true)}>{props.nextWeighLabel ?? <Plus size={18} aria-label={t("Ajouter")} />}</button>
            </Row>
          );
        }
        return (
          <div key={f}>
          <Row label={t("Poids")}>
            <NumberInput
              label={t("Poids")} value={log.weight_morning ?? null} suggestion={props.lastWeight} step={0.1} min={30} max={300} unit="kg"
              parse={(raw) => { const n = parseDecimal(raw); return n == null ? null : Math.round(n * 10) / 10; }} format={(n) => n.toFixed(1).replace(".", ",")} editFormat={(n) => String(n).replace(".", ",")}
              onChange={(n) => put({ weight_morning: n })}
            />
          </Row>
          <p aria-live="polite" className={up ? "ep-bl-note ep-fade-in" : undefined}>
            {up && t("Le plus souvent, c'est de l'eau.")}
            {/* Page Bilan : la moyenne est déjà juste en dessous. Accueil : on la donne. */}
            {up && !props.collapsible && ` ${t("Regarde ta moyenne.")}`}
            {up?.average != null && props.collapsible && ` ${t("Ta moyenne : {n} kg.", { n: frNumber(up.average) })}`}
          </p>
          </div>
        );
      case "seance":
        return (
          <Row key={f} label={t("Séance")}>
            <Chips
              label={t("Séance du jour")}
              value={!log.training_name ? null : log.training_name === "Repos" ? "repos" : "faite"}
              options={[{ v: "faite", label: t("Faite") }, { v: "repos", label: t("Repos") }]}
              onPick={(v) => put({ training_name: v === "repos" ? "Repos" : props.sessionName || "Séance" })}
            />
          </Row>
        );
      case "energie":
        return (
          <Row key={f} label={t("Énergie")}>
            <Chips label={t("Énergie")} value={log.energy ?? null} options={five(t("À plat"), t("Au top"))} onPick={(v) => put({ energy: v })} />
          </Row>
        );
      case "pas":
        return (
          <Row key={f} label={t("Pas")}>
            <NumberInput
              label={t("Pas")} value={log.steps ?? null} suggestion={props.autoSteps} step={500} min={0} max={100000} unit="" inputMode="numeric"
              parse={(raw) => { const n = parseDecimal(raw.replace(/[\s.]/g, "")); return n == null ? null : Math.round(n); }}
              format={(n) => frNumber(n)} editFormat={(n) => String(n)} onChange={(n) => put({ steps: n })}
            />
          </Row>
        );
      case "sommeil":
        return (
          <Row key={f} label={t("Sommeil")}>
            <NumberInput
              label={t("Sommeil")} value={log.sleep_hours ?? null} suggestion={props.lastSleep} step={0.25} min={0} max={16} unit="" inputMode="text"
              parse={parseHours} format={formatHours} editFormat={(n) => formatHours(n).replace(/\s/g, "")} placeholder="7 h 30"
              onChange={(n) => put({ sleep_hours: n })}
            />
          </Row>
        );
      case "digestion":
        return (
          <Row key={f} label={t("Digestion")}>
            <Chips label={t("Digestion")} value={log.digestion ?? null} options={[{ v: "OK", label: t("OK") }, { v: "Ballonné", label: t("Ballonné") }, { v: "Lourd", label: t("Lourd") }]} onPick={(v) => put({ digestion: v })} />
          </Row>
        );
      case "stress":
        return <Row key={f} label={t("Stress")}><Chips label={t("Stress")} value={log.stress ?? null} options={TRI.map((o) => ({ v: o.v, label: t(o.label) }))} onPick={(v) => put({ stress: v as DailyLog["stress"] })} /></Row>;
      case "faim":
        return <Row key={f} label={t("Faim")}><Chips label={t("Faim")} value={log.hunger ?? null} options={TRI.map((o) => ({ v: o.v, label: t(o.label) }))} onPick={(v) => put({ hunger: v as DailyLog["hunger"] })} /></Row>;
      case "humeur":
        return <Row key={f} label={t("Moral")}><Chips label={t("Moral")} value={log.mood ?? null} options={five(t("Bas"), t("Excellent"))} onPick={(v) => put({ mood: v })} /></Row>;
      case "courbatures":
        return <Row key={f} label={t("Courbatures")}><Chips label={t("Courbatures")} value={log.soreness ?? null} options={five(t("Aucune"), t("Très fortes"))} onPick={(v) => put({ soreness: v })} /></Row>;
      case "hydratation":
        return (
          <Row key={f} label={t("Eau bue")}>
            <NumberInput label={t("Eau")} value={log.water_l ?? null} step={0.25} min={0} max={15} unit="L" parse={parseDecimal} format={(n) => String(n).replace(".", ",")} onChange={(n) => put({ water_l: n })} placeholder="2" />
          </Row>
        );
      case "sommeil_qualite":
        return (
          <Row key={f} label={t("Score de sommeil")}>
            <NumberInput
              label={t("Qualité du sommeil")} value={log.sleep_rating ?? null} step={1} min={0} max={100} unit="" inputMode="numeric"
              parse={(raw) => { const n = parseDecimal(raw); return n == null ? null : Math.round(n); }}
              format={(n) => String(n)} placeholder="82"
              onChange={(n) => put({ sleep_rating: n })}
            />
          </Row>
        );
      case "horaires_sommeil":
        return (
          <Row key={f} label={t("Coucher et lever")}>
            <div className="ep-bl-pair">
              <TimeField label={t("Coucher")} value={log.bedtime_actual?.slice(0, 5) ?? ""} onChange={(v) => putClock({ bedtime_actual: v || null })} placeholder={t("Coucher")} optional />
              <TimeField label={t("Lever")} value={log.wake_time_actual?.slice(0, 5) ?? ""} onChange={(v) => putClock({ wake_time_actual: v || null })} placeholder={t("Lever")} optional />
            </div>
          </Row>
        );
      case "cardio_repos":
        return (
          <Row key={f} label={t("Cœur")}>
            <div className="ep-bl-pair">
              <NumField label={t("Au repos")} value={log.resting_hr ?? null} min={25} max={220} onChange={(v) => put({ resting_hr: v })} />
              <NumField label={t("Variabilité")} value={log.hrv ?? null} min={5} max={300} onChange={(v) => put({ hrv: v })} />
            </div>
          </Row>
        );
    }
  };

  const [openHere, setOpenHere] = useState(false);
  const open = !props.collapsible || openHere;
  const message = props.tone === "encourageant" ? t("C'est noté pour aujourd'hui.") : props.doneNote ?? t("Bilan du jour terminé.");

  return (
    <section className={props.collapsible ? "ep-tile ep-bilan" : "ep-bilan"} aria-label={t("Bilan du jour")}>
      {props.collapsible && (
        <BilanRing done={doneCount} total={required.length} complete={complete}
          title={t("Bilan")}
          sub={status === "error" ? t("Non enregistré") : complete ? (status === "saved" ? t("Enregistré") : t("Tout est rempli")) : required.filter((f) => !fieldFilled(f, log)).map((f, i) => (i ? t(FIELD_NAMES[f]).toLowerCase() : t(FIELD_NAMES[f]))).join(", ")}
          warn={status === "error"}
          toggle={{ open: openHere, onToggle: () => setOpenHere((o) => !o) }} />
      )}

      {open && (
      <div className="ep-bilan-body">

      <div className="ep-bl">
        {primary.map(row)}
        {props.hasPlan && (
          <Row label={t("Diète suivie")}>
            <Chips
              label={t("Diète suivie")} value={diet}
              options={[{ v: "oui", label: t("Oui") }, { v: "non", label: t("Non") }]}
              onPick={(v) => setDiet(diet === v ? null : v)}
            />
          </Row>
        )}
        {/* « Non » ne sort plus de la page : le bilan se finit d'abord. */}
        {diet === "non" && <Link href={props.trackerHref ?? "/dashboard/client/nutrition"} className="ep-bl-link ep-fade-in" onClick={() => void save()}>{t("Noter ce que j'ai mangé")}</Link>}
        {details.length > 0 && (
          <details>
            <summary>{t("Plus")}<ChevronDown size={18} aria-hidden /></summary>
            <div className="ep-bl">{details.map(row)}</div>
          </details>
        )}
      </div>

      {savedComplete && !dirty ? (
        <p className="ep-bl-done"><Check size={17} strokeWidth={2.6} aria-hidden /> {message}</p>
      ) : dirty && (
        <button type="button" onClick={() => void save()} className="ep-btn-primary ep-fade-in ep-bl-save">{t("Enregistrer")}</button>
      )}
      <p aria-live="polite" style={{ margin: errorText ? "6px 0 0" : 0, fontSize: 12, fontWeight: 600, color: "var(--ep-bad)", textAlign: "center" }}>
        {status === "error" ? errorText ?? t("Erreur, réessaie") : ""}
      </p>
      {props.footer}
      </div>
      )}
    </section>
  );
}

// Anneau de progression façon Apple Fitness : le chiffre se lit d'un coup d'œil.
function BilanRing({ done, total, complete, title, sub, warn, toggle }: {
  done: number; total: number; complete: boolean; title: string; sub: string; warn: boolean;
  toggle: { open: boolean; onToggle: () => void } | null;
}) {
  const r = 19, c = 2 * Math.PI * r;
  const pct = total ? Math.min(1, done / total) : 0;
  const inner = (
    <>
      <span className="ep-ring" aria-hidden>
        <svg width="44" height="44" viewBox="0 0 44 44">
          <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(var(--ep-ink-rgb),0.12)" strokeWidth="5" />
          {pct > 0 && <circle cx="22" cy="22" r={r} fill="none" stroke={complete ? "var(--ep-ok)" : "var(--ep-accent)"} strokeWidth="5" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: "stroke-dashoffset .5s var(--ep-ease-out), stroke .3s" }} />}
        </svg>
        {complete ? <Check size={18} strokeWidth={3} color="var(--ep-ok)" /> : <b>{done}</b>}
      </span>
      <span className="ep-tile-text">
        <strong>{title}</strong>
        <small data-urgent={warn || undefined}>{sub}</small>
      </span>
      {toggle && <ChevronDown size={20} className="ep-tile-chev" style={{ transform: toggle.open ? "rotate(180deg)" : "none", transition: "transform .25s var(--ep-ease-out)" }} aria-hidden />}
    </>
  );
  return toggle
    ? <button type="button" className="ep-bilan-head" aria-expanded={toggle.open} onClick={toggle.onToggle}>{inner}</button>
    : <div className="ep-bilan-head">{inner}</div>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="ep-bl-row"><p>{label}</p>{children}</div>;
}

function NumField({ label, value, min, max, onChange }: { label: string; value: number | null; min: number; max: number; onChange: (v: number | null) => void }) {
  return (
    <input
      type="number" inputMode="numeric" aria-label={label} placeholder={label} defaultValue={value ?? ""} min={min} max={max}
      onChange={(e) => { const raw = e.target.value; if (!raw) { onChange(null); return; } const n = Number(raw); if (n >= min && n <= max) onChange(n); }}
    />
  );
}
