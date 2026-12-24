import Figures from "@/components/ui/Figures";
import { formatEuros, type CitedVideo, type CrmRow, type PaymentPlans } from "@/lib/crm-report";

// D'où viennent les leads, les clientes et l'argent : une ligne par source,
// sa barre, et ce qu'elle a rapporté. Chiffres bruts, aucun pourcentage.
export default function CrmRevenueReport({ bySource, plans, videos = [], t }: { bySource: CrmRow[]; plans: PaymentPlans; videos?: CitedVideo[]; t: (s: string) => string }) {
  const max = Math.max(1, ...bySource.map((r) => r.leads));
  return (
    <>
      {plans.sales > 0 && (
        <Figures items={[
          { value: formatEuros(plans.collected), label: t("encaissé") },
          { value: formatEuros(plans.remaining), label: t("à venir") },
          { value: String(plans.sales), label: t(plans.sales > 1 ? "ventes" : "vente") },
        ]} />
      )}
      <ul className="ep-bars">
        {[...bySource].sort((a, b) => b.collected - a.collected || b.clients - a.clients || b.leads - a.leads).map((r) => (
          <li key={r.key}>
            <span>{t(r.label)}</span>
            <b>{r.collected ? formatEuros(r.collected) : r.clients ? `${r.clients} ${t(r.clients > 1 ? "clientes" : "cliente")}` : r.leads}</b>
            <i style={{ width: `${(r.leads / max) * 100}%` }} />
          </li>
        ))}
      </ul>
      {videos.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Vidéos citées")}</h2></div>
          <div className="ep-group">
            {videos.slice(0, 8).map((v, i) => (
              <div key={`${v.email}-${i}`} className="ep-group-row"><span className="ep-group-text"><strong>{v.text}</strong></span><span className="ep-group-side" data-tone={v.client ? "good" : undefined}>{t(v.client ? "Cliente" : "Audit")}</span></div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
