import { getT } from "@/lib/i18n-server";
import { ChevronDown } from "lucide-react";

export interface SleepNight {
  date: string;
  hours: number | null;
  bedtime: string | null; // "HH:MM"
  rating: number | null;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  // Une heure de coucher après minuit compte comme « tard », pas comme tôt.
  return (h < 12 ? h + 24 : h) * 60 + m;
};
const fmtMin = (min: number) => {
  const m = Math.round(min) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

// Le sommeil en un coup d'œil (2026-10-08) : pas de saisie ici, les nuits
// viennent du bilan du jour (ou de la bague Oura). Trois chiffres et une
// phrase qui dit ce que ça veut dire et quoi faire.
export default async function SleepSummary({ nights }: { nights: SleepNight[] }) {
  const t = await getT();
  const withHours = nights.filter((n) => n.hours != null && n.hours > 0);
  const last7 = withHours.slice(-7);
  const prev7 = withHours.slice(-14, -7);
  const avg = (xs: SleepNight[]) => (xs.length ? xs.reduce((s, n) => s + (n.hours ?? 0), 0) / xs.length : null);
  const avg7 = avg(last7);
  const avgPrev = avg(prev7);
  const beds = nights.slice(-14).filter((n) => n.bedtime).map((n) => toMin(n.bedtime!));
  const bedAvg = beds.length ? beds.reduce((s, v) => s + v, 0) / beds.length : null;
  const spread = beds.length >= 3 && bedAvg != null ? Math.sqrt(beds.reduce((s, v) => s + (v - bedAvg) ** 2, 0) / beds.length) : null;
  const short = last7.filter((n) => (n.hours ?? 0) < 7).length;

  if (!withHours.length) {
    return (
      <section className="ep-tile" data-hue="sommeil">
        <p className="ep-tile-title">{t("Pas encore de nuit enregistrée")}</p>
        <p className="ep-tile-sub">{t("Ton sommeil se remplit avec ton bilan du matin.")}</p>
      </section>
    );
  }

  // Une phrase : le point le plus utile d'abord, avec un seul geste.
  const fr = (n: number) => n.toFixed(1).replace(".", ",");
  let verdict: string;
  if (avg7 != null && avg7 < 6.5) verdict = t("Sous 7 h, la faim monte et tu récupères moins bien. Couche-toi 30 minutes plus tôt cette semaine.");
  else if (spread != null && spread > 60) verdict = t("Tu dors assez, mais ton heure de coucher change de plus d'une heure d'un soir à l'autre. Garde la même.");
  else if (avg7 != null && avg7 < 7) verdict = t("Presque bon. Encore 20 à 30 minutes par nuit.");
  else if (short >= 3) verdict = t("En moyenne ça va, mais {n} nuits sur {total} sont courtes.", { n: short, total: last7.length });
  else verdict = t("Tu dors assez. Garde ces horaires.");

  const delta = avg7 != null && avgPrev != null ? avg7 - avgPrev : null;
  const bars = nights.slice(-14);

  return (
    <section className="ep-tile ep-sleep" data-hue="sommeil">
      <div className="ep-figures">
        <div>
          <strong>{fr(avg7 ?? 0)} h</strong>
          <span>{delta != null && Math.abs(delta) >= 0.1 ? t("par nuit, {d} h", { d: `${delta > 0 ? "+" : "-"}${fr(Math.abs(delta))}` }) : t("par nuit")}</span>
        </div>
        {bedAvg != null && (
          <div>
            <strong>{fmtMin(bedAvg)}</strong>
            <span>{spread != null ? t("coucher, à {n} min près", { n: Math.round(spread) }) : t("coucher")}</span>
          </div>
        )}
      </div>
      <ol className="ep-sleep-bars" aria-label={t("Tes 14 dernières nuits")}>
        {bars.map((n) => {
          const h = n.hours ?? 0;
          return (
            <li key={n.date} data-short={h > 0 && h < 7 ? "" : undefined} data-none={h ? undefined : ""}>
              <i style={{ height: h ? `${Math.max(12, Math.min(100, ((h - 4) / 6) * 100))}%` : undefined }} />
              <span className="sr-only">{h ? `${fr(h)} h` : t("Pas de nuit notée")}</span>
            </li>
          );
        })}
      </ol>
      <p className="ep-tile-sub">{verdict}{short > 0 && <> {t("En clair : les nuits de moins de 7 h.")}</>}</p>
    </section>
  );
}

// Comprendre son sommeil : l'essentiel, sans jargon.
export async function SleepUnderstand() {
  const t = await getT();
  const items = [
    ["Pourquoi dormir fait du muscle", "La nuit, ton corps répare ce que ta séance a fatigué. Si tu dors mal, tu perds une partie du travail de la salle."],
    ["Une nuit courte donne faim", "Le lendemain, tu as plus faim et tu penses plus au sucré. Ça ne vient pas de ta volonté."],
    ["Garde la même heure, même le week-end", "Tu t'endors plus vite et tu te réveilles avec plus d'énergie."],
    ["Ce qui t'empêche de dormir le soir", "Le café après 14 h, l'écran dans le lit et un gros repas juste avant de te coucher. Laisse 2 à 3 heures après ton dernier repas."],
    ["Ta chambre", "Noire, silencieuse et fraîche, autour de 18 °C. S'il y a du bruit dehors, lance un son au-dessus."],
  ];
  return (
    <section className="ep-sec">
      <div className="ep-sec-head"><h2>{t("Mieux dormir")}</h2></div>
      <div className="ep-group ep-faq">
        {items.map(([title, body]) => (
          <details key={title}>
            <summary className="ep-group-row">
              <span className="ep-group-text"><strong>{t(title)}</strong></span>
              <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
            </summary>
            <p>{t(body)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
