import { formatEuros, type CitedVideo, type CrmRow, type PaymentPlans } from "@/lib/crm-report";

// « Ce qui rapporte » (CRM, 17/12) : par source et par point d'entrée,
// leads → audits → clientes → encaissé, pour mettre son énergie là où
// viennent les clientes, pas seulement là où viennent les leads.
// Chiffres bruts, aucun pourcentage (le KPI unique reste les nouveaux leads).
export default function CrmRevenueReport({ bySource, byEntry, plans, videos = [], t }: { bySource: CrmRow[]; byEntry: CrmRow[]; plans: PaymentPlans; videos?: CitedVideo[]; t: (s: string) => string }) {
  const anyClient = bySource.some((r) => r.clients > 0);
  const topClients = [...bySource].filter((r) => r.key !== "inconnue").sort((a, b) => b.clients - a.clients || b.collected - a.collected)[0];
  const topLeads = [...bySource].filter((r) => r.key !== "inconnue").sort((a, b) => b.leads - a.leads)[0];
  const focus = anyClient && topClients && topLeads && topClients.key !== topLeads.key
    ? `${t("Le plus de leads vient de")} ${topLeads.label}, ${t("mais le plus de clientes vient de")} ${topClients.label}.`
    : null;

  return (
    <section className="ep-card mb-6" style={{ padding: "14px 16px" }} aria-labelledby="ce-qui-rapporte">
      <h2 id="ce-qui-rapporte" className="text-sm font-semibold uppercase tracking-wide mb-1">{t("Ce qui rapporte")}</h2>
      <p className="text-[11.5px] text-(--ep-muted) mb-3">
        {anyClient
          ? t("De la source au paiement, au même endroit. Mets ton énergie là d'où viennent tes clientes.")
          : t("Passe une lead en Converti et note la vente : ce tableau montrera d'où viennent tes clientes et l'argent encaissé.")}
      </p>
      {focus && <p className="mb-3 rounded-lg px-3 py-2 text-[12px] font-semibold" style={{ background: "rgba(var(--ep-accent-rgb),0.1)", color: "var(--ep-ink)" }}>{focus}</p>}

      <Table title={t("Par source")} rows={bySource} t={t} />
      <Table title={t("Par point d'entrée")} rows={byEntry} t={t} />

      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mt-4 mb-1.5">{t("Les vidéos qui les ont fait venir")}</h3>
      {videos.length === 0 ? (
        <p className="text-[12px] text-(--ep-muted)">{t("Leurs réponses à « la vidéo qui t'a donné envie » (page Ton audit) s'afficheront ici.")}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-[12px]">
          {videos.slice(0, 8).map((v, i) => (
            <li key={`${v.email}-${i}`} className="flex gap-2">
              <span className="font-semibold" style={{ color: v.client ? "var(--ep-ok)" : "var(--ep-ink)", opacity: v.client ? 1 : 0.4 }}>{v.client ? t("Cliente") : t("Audit")}</span>
              <span className="text-(--ep-ink)/80">« {v.text} »{v.collected ? ` · ${formatEuros(v.collected)}` : ""}</span>
            </li>
          ))}
        </ul>
      )}

      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mt-4 mb-1.5">{t("Plans de paiement")}</h3>
      {plans.sales === 0 ? (
        <p className="text-[12px] text-(--ep-muted)">{t("Aucune vente notée pour l'instant.")}</p>
      ) : (
        <>
          <p className="text-[12.5px] text-(--ep-ink)">
            {formatEuros(plans.collected)} {t("encaissé sur")} {formatEuros(plans.sold)} {t("vendu")}
            {plans.remaining > 0 && <> · <span style={{ color: "var(--ep-orange)", fontWeight: 600 }}>{formatEuros(plans.remaining)} {t("à venir")}</span></>}
          </p>
          {plans.plans > 0 && (
            <p className="text-[12px] text-(--ep-ink)/60 mt-0.5">
              {plans.plansComplete} {t("plan(s) terminé(s) sur")} {plans.plans} · {plans.installmentsPaid}/{plans.installmentsTotal} {t("échéances payées")}
            </p>
          )}
          {plans.open.length > 0 && (
            <ul className="mt-1.5 flex flex-col gap-0.5 text-[11.5px] text-(--ep-ink)/70">
              {plans.open.slice(0, 6).map((o) => (
                <li key={o.id}>{o.email ?? t("Cliente")} · {o.paid}/{o.total} · {t("reste")} {formatEuros(o.remaining)}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function Table({ title, rows, t }: { title: string; rows: CrmRow[]; t: (s: string) => string }) {
  if (rows.length === 0) return null;
  return (
    <div className="mb-3 overflow-x-auto">
      <table className="w-full text-[12px]" style={{ fontVariantNumeric: "tabular-nums" }}>
        <caption className="text-left text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1">{title}</caption>
        <thead>
          <tr className="text-[11px] uppercase tracking-wider text-(--ep-muted)">
            <th scope="col" className="text-left font-semibold py-1"></th>
            <th scope="col" className="text-right font-semibold py-1 px-1.5">{t("Leads")}</th>
            <th scope="col" className="text-right font-semibold py-1 px-1.5">{t("Audits")}</th>
            <th scope="col" className="text-right font-semibold py-1 px-1.5">{t("Clientes")}</th>
            <th scope="col" className="text-right font-semibold py-1 pl-1.5">{t("Encaissé")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-(--ep-line)/15">
              <th scope="row" className="text-left font-semibold text-(--ep-ink)/80 py-1.5 pr-2">{t(r.label)}</th>
              <td className="text-right px-1.5">{r.leads}</td>
              <td className="text-right px-1.5">{r.audits}</td>
              <td className="text-right px-1.5 font-semibold" style={{ color: r.clients ? "var(--ep-ok)" : undefined }}>{r.clients}</td>
              <td className="text-right pl-1.5 font-semibold">{r.collected ? formatEuros(r.collected) : "·"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
