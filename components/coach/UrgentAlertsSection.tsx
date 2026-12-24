"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { TopAlert } from "@/lib/coach-analytics";

function initials(name: string | null | undefined): string {
  return (name ?? "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

export default function UrgentAlertsSection() {
  const t = useT();
  const [alerts, setAlerts] = useState<TopAlert[]>([]);
  const [loading, setLoading] = useState(true);
  // Repasse "petit détail utile" (2026-09-10) : le `.catch()` d'origine
  // amenait au même `alerts.length === 0` qu'un vrai "rien à signaler" —
  // contredisant le commentaire de l'Idée #13 juste en dessous, écrit
  // pour EXACTEMENT distinguer ces deux cas. Un coach dont la requête
  // échoue (réseau, session expirée...) voyait "Tous tes clients suivis
  // sont à jour" alors que le contrôle n'avait jamais eu lieu.
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetch("/api/coach/urgent-alerts")
      .then((r) => {
        if (!r.ok) throw new Error("bad status");
        return r.json();
      })
      .then((data) => {
        // Une ligne par cliente, la plus grave d'abord.
        const seen = new Set<string>();
        setAlerts(((data.alerts ?? []) as TopAlert[]).filter((a) => !seen.has(a.clientId) && !!seen.add(a.clientId)));
        setLoading(false);
      })
      .catch(() => {
        setLoadError(true);
        setLoading(false);
      });
  }, []);

  // Rien à signaler : rien à l'écran. Un échec, lui, se dit.
  if (loading || (!loadError && alerts.length === 0)) return null;

  return (
    <section className="ep-sec animate-fade-up">
      <div className="ep-sec-head">
        <h2>{t("Clients à voir")}</h2>
        {!loadError && <Link href="/dashboard/coach/prioritaires">{t("Voir tout")}</Link>}
      </div>
      <div className="ep-group" data-pics>
        {loadError ? (
          <p className="ep-group-empty">{t("Impossible de vérifier les alertes pour l'instant. Réessaie en rechargeant la page.")}</p>
        ) : alerts.map((item, i) => (
          <Link key={i} href={`/dashboard/coach/clients/${item.clientId}`} className="ep-group-row">
            <span className="ep-avatar" aria-hidden>{initials(item.clientName)}</span>
            <span className="ep-group-text">
              <strong>{item.clientName ?? t("Client")}</strong>
              <small>{item.alert.label}</small>
            </span>
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}
