"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import SatinPage from "@/components/public/SatinPage";
import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { NUTRITION_RULES, proteinGPerKgFor, fatGPerKgFor } from "@/lib/coaching-knowledge";
import { EATING_STOP_MESSAGE, EATING_STOP_TITLE } from "@/lib/eating-safety";

// Calculateurs publics, sans compte. Volontairement simples (un multiplicateur
// d'activité au lieu du détail pas, séances et travail demandé dans l'appli) :
// une estimation rapide, pas un plan. Un seul guide utile sous chaque résultat.
const ACTIVITY = [
  { key: "sedentaire", label: "Je bouge peu", value: 1.2 },
  { key: "leger", label: "1 à 3 séances par semaine", value: 1.375 },
  { key: "modere", label: "3 à 5 séances par semaine", value: 1.55 },
  { key: "actif", label: "6 à 7 séances par semaine", value: 1.725 },
  { key: "extreme", label: "Du sport intense tous les jours", value: 1.9 },
];

const pct = (n: number) => Math.round(n * 100);

export default function OutilsView() {
  const t = useT();
  const [tab, setTab] = useState<"calories" | "1rm">("calories");
  return (
    <SatinPage back title={t("Tes calories et ta charge max")} line={t("Le calcul est tout de suite sous tes yeux, sans compte.")}>
      <div className="ep-seg" role="tablist" aria-label={t("Calculateur")}>
        <button type="button" role="tab" aria-selected={tab === "calories"} onClick={() => setTab("calories")}>{t("Mes calories")}</button>
        <button type="button" role="tab" aria-selected={tab === "1rm"} onClick={() => setTab("1rm")}>{t("Ma charge max")}</button>
      </div>
      {tab === "calories" ? <Calories /> : <OneRepMax />}
    </SatinPage>
  );
}

function Num({ label, unit, value, onChange, placeholder }: { label: string; unit: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="ep-field">
      <span>{label}</span>
      <span className="ep-unit">
        <input className="ep-input" type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder={placeholder} />
        <i>{unit}</i>
      </span>
    </label>
  );
}

const read = (v: string) => parseFloat(v.replace(",", "."));

function Next({ slug, title }: { slug: string; title: string }) {
  const t = useT();
  return (
    <>
      <Link href="/auth/client" className="ep-btn-primary gd-go">{t("Suivre ça dans l'appli")}</Link>
      <div className="gd-more"><Link href={`/ressources/${slug}`}>{title}</Link></div>
    </>
  );
}

function Calories() {
  const t = useT();
  const [gender, setGender] = useState<"Homme" | "Femme">("Femme");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [age, setAge] = useState("");
  const [activity, setActivity] = useState(ACTIVITY[1].key);
  // Aucun chiffre si la personne signale un trouble alimentaire (lib/eating-safety.ts).
  const [flag, setFlag] = useState(false);

  const result = useMemo(() => {
    const w = read(weight), h = read(height), a = read(age);
    if (flag || !(w > 0) || !(h > 0) || !(a > 0)) return null;
    const bmr = 10 * w + 6.25 * h - 5 * a + (gender === "Homme" ? 5 : -161);
    const tdee = bmr * (ACTIVITY.find((m) => m.key === activity)?.value ?? 1.375);
    const p = proteinGPerKgFor("maintenance") * w;
    const f = fatGPerKgFor("maintenance") * w;
    return { tdee: Math.round(tdee), p: Math.round(p), f: Math.round(f), c: Math.round(Math.max(0, (tdee - p * 4 - f * 9) / 4)) };
  }, [gender, weight, height, age, activity, flag]);

  const { surplusPct, deficitPct, deficitPctDefault } = NUTRITION_RULES;

  return (
    <div className="gd-tool">
      <div className="ep-seg" role="group" aria-label={t("Sexe")}>
        {(["Femme", "Homme"] as const).map((g) => <button key={g} type="button" aria-pressed={gender === g} onClick={() => setGender(g)}>{t(g)}</button>)}
      </div>
      <div className="gd-three">
        <Num label={t("Poids")} unit="kg" value={weight} onChange={setWeight} placeholder="60" />
        <Num label={t("Taille")} unit="cm" value={height} onChange={setHeight} placeholder="165" />
        <Num label={t("Âge")} unit={t("ans")} value={age} onChange={setAge} placeholder="25" />
      </div>
      <div className="ep-field">
        <span>{t("Tu bouges combien ?")}</span>
        <Select className="ep-input" aria-label={t("Tu bouges combien ?")} value={activity} onChange={(e) => setActivity(e.target.value)}>
          {ACTIVITY.map((m) => <option key={m.key} value={m.key}>{t(m.label)}</option>)}
        </Select>
      </div>
      <label className="ep-auth-ok">
        <input type="checkbox" checked={flag} onChange={(e) => setFlag(e.target.checked)} />
        <span>{t("J'ai, ou j'ai déjà eu, un trouble du comportement alimentaire, ou une relation très compliquée à la nourriture.")}</span>
      </label>

      {flag && (
        <div className="gd-text" role="note">
          <h2>{t(EATING_STOP_TITLE)}</h2>
          <p>{t(EATING_STOP_MESSAGE)}</p>
        </div>
      )}

      {result && (
        <div className="gd-sum" role="status">
          <strong>{result.tdee}<small>{t("kcal par jour pour garder ton poids")}</small></strong>
          <dl className="gd-nums">
            <div><dt>{t("Protéines")}</dt><dd>{result.p} g</dd></div>
            <div><dt>{t("Glucides")}</dt><dd>{result.c} g</dd></div>
            <div><dt>{t("Lipides")}</dt><dd>{result.f} g</dd></div>
          </dl>
          <p className="gd-note">
            {t("C'est une estimation. Pour perdre du gras, retire {a} à {b} %. Pour prendre du muscle, ajoute {c} à {d} %. Après 2 semaines, ton poids te dit si c'est juste.")
              .replace("{a}", String(pct(deficitPct.min))).replace("{b}", String(pct(deficitPctDefault)))
              .replace("{c}", String(pct(surplusPct.min))).replace("{d}", String(pct(surplusPct.max)))}
          </p>
          <Next slug="guide-macros" title={t("Le guide des macros")} />
        </div>
      )}
    </div>
  );
}

function OneRepMax() {
  const t = useT();
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const max = useMemo(() => {
    const w = read(weight), r = read(reps);
    if (!(w > 0) || !(r > 0)) return null;
    // Formule d'Epley, fiable jusqu'à 10 à 12 répétitions.
    return Math.round(r === 1 ? w : w * (1 + r / 30));
  }, [weight, reps]);

  return (
    <div className="gd-tool">
      <div className="ep-field-pair">
        <Num label={t("Charge soulevée")} unit="kg" value={weight} onChange={setWeight} placeholder="40" />
        <Num label={t("Répétitions faites")} unit="reps" value={reps} onChange={setReps} placeholder="8" />
      </div>
      {max !== null && (
        <div className="gd-sum" role="status">
          <strong>{max}<small>{t("kg sur une seule répétition, en théorie")}</small></strong>
          <dl className="gd-nums">
            {[95, 90, 85, 80, 75, 70].map((p) => <div key={p}><dt>{p} %</dt><dd>{Math.round((max * p) / 100)} kg</dd></div>)}
          </dl>
          <p className="gd-note">{t("Au-delà de 12 répétitions, le calcul se trompe de plus en plus. Pas besoin de tester ce maximum en vrai.")}</p>
          <Next slug="checklist-bases-avant-ajouter-poids" title={t("Les bases avant d'ajouter du poids")} />
        </div>
      )}
    </div>
  );
}
