"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Minus, Plus, X } from "lucide-react";
import AmbiancePicker from "@/components/settings/AmbiancePicker";
import DateField from "@/components/ui/DateField";
import Pic from "@/components/ui/Pic";
import { useT } from "@/components/i18n/I18nProvider";
import { compressImage } from "@/lib/image-compress";
import {
  answered, autoNext, canContinue, many, one, saidFor, toggleOption, visibleFields, visibleQuestions, withDefaults,
  type Answers, type Field, type Question,
} from "@/lib/onboarding-questions";

export type Photos = Record<string, File[]>;

function PhotoField({ field, files, onChange }: { field: Field; files: File[]; onChange: (files: File[]) => void }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const label = field.label ? t(field.label) : t("Ajouter une photo");
  return (
    <>
      <input
        ref={input} type="file" accept="image/*" multiple={field.multi} aria-label={label} hidden
        onChange={async (e) => {
          const picked = await Promise.all(Array.from(e.target.files ?? []).map((f) => compressImage(f)));
          e.target.value = "";
          if (picked.length) onChange(field.multi ? [...files, ...picked].slice(0, 6) : picked.slice(0, 1));
        }}
      />
      {urls.map((u, i) => (
        <button key={u} type="button" className="ep-q-photo" aria-label={t("Retirer la photo")} onClick={() => onChange(files.filter((_, k) => k !== i))}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u} alt={label} />
          <i><X size={14} /></i>
        </button>
      ))}
      {(field.multi || files.length === 0) && (
        <button type="button" className="ep-q-photo" data-empty onClick={() => input.current?.click()}>
          <Plus size={22} strokeWidth={1.6} />{field.label && <span>{label}</span>}
        </button>
      )}
    </>
  );
}

function FieldInput({ field, answers, set, photos, setPhotos }: {
  field: Field;
  answers: Answers;
  set: (id: string, v: string | string[]) => void;
  photos: Photos;
  setPhotos: (id: string, files: File[]) => void;
}) {
  const t = useT();
  const v = one(answers, field.id);
  const picked = many(answers, field.id);
  const name = field.label ? t(field.label) : undefined;
  const pick = (value: string) => set(field.id, field.multi ? toggleOption(field, picked, value) : value);
  if (field.type === "photo") return <PhotoField field={field} files={photos[field.id] ?? []} onChange={(f) => setPhotos(field.id, f)} />;
  if (field.options) {
    return (
      <div className={{ tiles: "ep-q-tiles", list: "ep-q-list", days: "ep-q-days" }[field.type as "tiles"] ?? "ep-q-chips"} role={field.multi ? "group" : "radiogroup"} aria-label={name}>
        {field.options.map((o) => {
          const on = picked.includes(o.value);
          return (
            <button key={o.value} type="button" role={field.multi ? "checkbox" : "radio"} aria-checked={on} onClick={() => pick(o.value)}>
              {o.pic && <Pic name={o.pic} size={field.type === "tiles" ? 64 : 44} />}
              <span>{t(o.label)}</span>
              {field.type === "list" && on && <Check size={18} strokeWidth={2.2} />}
            </button>
          );
        })}
      </div>
    );
  }
  if (field.type === "stepper") {
    const n = Number(v || field.start), step = field.step ?? 1;
    const move = (d: number) => set(field.id, String(Math.min(field.maxValue ?? 99, Math.max(field.min ?? 0, n + d * step))));
    return (
      <div className="ep-q-step" role="group" aria-label={name}>
        <button type="button" onClick={() => move(-1)} aria-label={t("Moins")} disabled={n <= (field.min ?? 0)}><Minus size={18} /></button>
        <output>{String(n).replace(".", ",")}{field.unit && <small> {field.unit}</small>}</output>
        <button type="button" onClick={() => move(1)} aria-label={t("Plus")} disabled={n >= (field.maxValue ?? 99)}><Plus size={18} /></button>
      </div>
    );
  }
  if (field.type === "scale") {
    const n = Number(v || field.start);
    return (
      <div className="ep-q-scale">
        <input type="range" min={1} max={10} value={n} aria-label={name} onChange={(e) => set(field.id, e.target.value)} style={{ ["--at" as string]: `${((n - 1) / 9) * 100}%` }} />
        <p><span>{t(field.ends![0])}</span><b>{n}</b><span>{t(field.ends![1])}</span></p>
      </div>
    );
  }
  if (field.type === "date") return <DateField value={v} onChange={(d) => set(field.id, d)} label={name ?? ""} max={new Date().toISOString().slice(0, 10)} placeholder={t("Choisir")} />;
  if (field.type === "area") return <textarea value={v} rows={3} aria-label={name ?? t("Ta réponse")} placeholder={field.placeholder && t(field.placeholder)} onChange={(e) => set(field.id, e.target.value)} />;
  return (
    <span className="ep-q-input">
      <input
        value={v} aria-label={name} placeholder={field.placeholder && t(field.placeholder)}
        inputMode={field.type === "number" ? "decimal" : undefined} autoComplete="off"
        onChange={(e) => set(field.id, field.type === "number" ? e.target.value.replace(/[^\d.,]/g, "").slice(0, 5) : e.target.value)}
      />
      {field.unit && <small>{t(field.unit)}</small>}
    </span>
  );
}

/** Une question par écran, plein écran. Un seul choix à faire : toucher suffit. */
export default function QuestionSpace({ questions, answers, onChange, known, photos = {}, onPhotos, onDone, onBack, startAt = 0, onStep }: {
  questions: Question[];
  answers: Answers;
  onChange: (a: Answers) => void;
  known?: ReadonlySet<string>;
  photos?: Photos;
  onPhotos?: (p: Photos) => void;
  onDone: (a: Answers) => void;
  /** Retour depuis la première question (absent : pas de retour). */
  onBack?: () => void;
  startAt?: number;
  onStep?: (i: number) => void;
}) {
  const t = useT();
  const [at, setAt] = useState(startAt);
  const page = useRef<HTMLDivElement>(null);
  const steps = visibleQuestions(questions, answers, known);
  const i = Math.min(at, steps.length - 1);
  const q = steps[i];
  const auto = autoNext(q);
  const ready = canContinue(q, answers);
  const empty = visibleFields(q, answers).every((f) => (f.type === "photo" ? !photos[f.id]?.length : !answered(f, answers)));

  const chapters = [...new Set(steps.map((s) => s.chapter ?? ""))];
  const segments = chapters.length > 1
    ? chapters.map((c) => { const mine = steps.map((s, k) => ({ s, k })).filter(({ s }) => (s.chapter ?? "") === c); return Math.min(1, Math.max(0, (i - mine[0].k + (mine[0].k <= i ? 1 : 0)) / mine.length)); })
    : steps.map((_, k) => (k <= i ? 1 : 0));

  function go(next: number, a: Answers) {
    page.current?.scrollTo({ top: 0 });
    if (next >= visibleQuestions(questions, a, known).length) return onDone(a);
    setAt(next);
    onStep?.(next);
  }
  function set(id: string, v: string | string[]) {
    const a = { ...answers, [id]: v };
    onChange(a);
    if (auto) setTimeout(() => go(i + 1, a), 190);
  }
  function next() {
    const a = withDefaults(q, answers);
    onChange(a);
    go(i + 1, a);
  }

  return (
    <div className="ep-space ep-q" role="dialog" aria-modal="true" aria-label={t(q.title)}>
      <div className="ep-space-bar">
        {i > 0 || onBack
          ? <button type="button" className="ep-round-btn" aria-label={t("Retour")} onClick={() => (i > 0 ? go(i - 1, answers) : onBack!())}><ArrowLeft size={20} /></button>
          : <span className="ep-q-gap" />}
        <div className="ep-q-progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1} aria-label={q.chapter ? t(q.chapter) : t("Avancement")}>
          {segments.map((s, k) => <i key={k} style={{ ["--p" as string]: s }} />)}
        </div>
        {q.optional && empty ? <button type="button" className="ep-q-skip" onClick={() => go(i + 1, answers)}>{t("Passer")}</button> : <span className="ep-q-gap" />}
      </div>
      <div className="ep-space-page" ref={page}>
        <div key={q.id} className="ep-q-body">
          {q.chapter && <p className="ep-q-chapter">{t(q.chapter)}</p>}
          <h1>{t(q.title)}</h1>
          {q.note && <p className="ep-q-note">{t(q.note)}</p>}
          {q.look && <AmbiancePicker />}
          <div className={q.fields[0]?.type === "photo" ? "ep-q-photos" : "ep-q-fields"}>
            {visibleFields(q, answers).map((f) => (
              f.type === "photo"
                ? <FieldInput key={f.id} field={f} answers={answers} set={set} photos={photos} setPhotos={(id, files) => onPhotos?.({ ...photos, [id]: files })} />
                : (
                  <div key={f.id} className="ep-q-field" data-row={["stepper", "number", "date", "text"].includes(f.type) || undefined}>
                    {f.label && <p>{t(f.label)}</p>}
                    <FieldInput field={f} answers={answers} set={set} photos={photos} setPhotos={() => {}} />
                    {saidFor(f, answers) && <p className="ep-q-note" role="status">{t(saidFor(f, answers)!)}</p>}
                  </div>
                )
            ))}
          </div>
        </div>
      </div>
      {(!auto || answered(q.fields[0], answers)) && (
        <div className="ep-q-foot"><button type="button" className="ep-btn-primary" disabled={!ready} onClick={next}>{t("Continuer")}</button></div>
      )}
    </div>
  );
}
