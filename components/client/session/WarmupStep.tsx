"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import { warmupPlan, type MovementPrep } from "@/lib/warmup-data";

// Échauffement : 3 lignes à cocher, un cercle qui se remplit en 5 minutes.
// Le bouton reste toujours ouvert : bloquer 5 minutes fait partir, pas chauffer.

const GOAL = 300;
const kg = (n: number) => String(n).replace(".", ",");

export default function WarmupStep({ sessionId, dayLabel, muscleGroups, movementPreps, onValidate, onCancel }: {
  sessionId: string;
  dayLabel: string;
  muscleGroups: string[];
  movementPreps: MovementPrep[];
  onValidate: (seconds: number) => void;
  onCancel: () => void;
}) {
  const t = useT();
  // « départ:lignes cochées », gardé si on change d'onglet.
  const key = `ep-warmup-start-${sessionId}`;
  const [[start, saved]] = useState<[number, string]>(() => {
    if (typeof window === "undefined") return [Date.now(), ""];
    const [at, done] = (localStorage.getItem(key) ?? "").split(":");
    const n = parseInt(at, 10) || Date.now();
    return [n, done ?? ""];
  });
  const [done, setDone] = useState<number[]>(() => saved.split("").map(Number));
  const [now, setNow] = useState(start);

  useEffect(() => { try { localStorage.setItem(key, `${start}:${done.join("")}`); } catch { /* mode privé */ } }, [key, start, done]);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const elapsed = Math.max(0, Math.floor((now - start) / 1000));
  const plan = warmupPlan(dayLabel, muscleGroups);
  const joints = plan.joints.map((j) => t(j)).join(", ");
  const known = movementPreps.filter((m) => m.ramps.length > 0);
  const first = movementPreps[0]?.exerciseName;
  const hot = elapsed >= GOAL;

  const steps = [
    { pic: "soleil" as const, title: t("Fais bouger tes articulations"), sub: `${joints.charAt(0).toUpperCase()}${joints.slice(1)}. ${t("Grands cercles, amplitude complète.")}` },
    { pic: "machine" as const, title: t("Réveille tes muscles"), sub: `${plan.light.map((x, n) => (n ? t(x).toLowerCase() : t(x))).join(", ")}. ${t("Très léger, sans compter.")}` },
    ...(first ? [{ pic: "progres" as const, title: t("Monte vers ta charge du jour"), sub: known.length ? "" : `${first}. ${t("Ajoute un peu à chaque série.")}` }] : []),
  ];

  return (
    <div className="ep-warm page-transition">
      <header>
        <h1>{t("Échauffement")}</h1>
        <button type="button" className="ep-round-btn" onClick={onCancel} aria-label={t("Annuler la séance")}><X size={20} /></button>
      </header>

      <div className="ep-warm-dial" data-hot={hot || undefined} role="timer" aria-label={t("Temps d'échauffement")}>
        <svg viewBox="0 0 120 120" aria-hidden>
          <circle cx="60" cy="60" r="55" />
          <circle cx="60" cy="60" r="55" pathLength={100} strokeDasharray="100" strokeDashoffset={100 - Math.min(100, (elapsed / GOAL) * 100)} />
        </svg>
        <strong>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</strong>
        <span>{hot ? t("C'est chaud") : dayLabel}</span>
      </div>

      <ul>
        {steps.map((s, i) => {
          const on = done.includes(i + 1);
          return (
            <li key={s.title} data-on={on || undefined}>
              <button type="button" aria-pressed={on} onClick={() => setDone(on ? done.filter((d) => d !== i + 1) : [...done.filter(Boolean), i + 1])}>
                <Pic name={s.pic} size={52} />
                <span>
                  <b>{s.title}</b>
                  {s.sub && <small>{s.sub}</small>}
                  {i === 2 && known.map((m) => (
                    <small key={m.exerciseName}>{m.exerciseName}<em>{m.ramps.map((r, n) => `${kg(r.weightKg)}${n ? "" : " kg"} × ${r.reps}`).join("  ·  ")}</em></small>
                  ))}
                </span>
                <i aria-hidden><Check size={17} strokeWidth={2.6} /></i>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="ep-warm-foot">
        <button type="button" className="ep-btn-primary" onClick={() => onValidate(elapsed)}>{t("Commencer la séance")}</button>
      </div>
    </div>
  );
}
