import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { formatKg, type FirstMonth } from "@/lib/first-month";

// « Ton premier mois » : ce qui a déjà changé, en chiffres réels (jour 21 à
// 45). Une victoire de travail, jamais une remarque sur le corps.
export default async function FirstMonthCard({ data }: { data: FirstMonth | null }) {
  if (!data) return null;
  const t = await getT();
  const stats = [
    { n: data.sessionsDone, label: data.sessionsDone > 1 ? t("séances") : t("séance") },
    { n: data.activeWeeks, label: data.activeWeeks > 1 ? t("semaines") : t("semaine") },
    ...(data.bilanDays > 0 ? [{ n: data.bilanDays, label: data.bilanDays > 1 ? t("bilans") : t("bilan") }] : []),
  ];
  return (
    <section className="ep-sec animate-fade-up stagger-3">
      <div className="ep-sec-head">
        <h2>{t("Ton premier mois")}</h2>
        <Link href="/dashboard/client/progress">{t("Détail")}</Link>
      </div>
      <div className="ep-tile">
        <dl className="ep-figures">
          {stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.n}</dd></div>)}
        </dl>
        {data.liftsUp.length > 0 && (
          <ul className="ep-lifts">
            {data.liftsUp.map((l) => (
              <li key={l.name}>
                <span>{l.name}</span>
                <span><s>{formatKg(l.from)}</s> <strong>{formatKg(l.to)}</strong></span>
              </li>
            ))}
          </ul>
        )}
        {/* Moment fort du parcours : c'est là qu'on demande une recommandation (transcripts Hormozi). */}
        <Link href="/dashboard/client/profile#parrainage" className="ep-tile-link">{t("Inviter quelqu'un")}</Link>
      </div>
    </section>
  );
}
