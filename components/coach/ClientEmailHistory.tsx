"use client";

import { useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { getClientEmailHistory } from "@/app/dashboard/coach/clients/[id]/emails/actions";
import type { ContactEmail } from "@/lib/contact-email-history";

function dateFr(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });
}

export default function ClientEmailHistory({ clientId }: { clientId: string }) {
  const t = useT();
  const [emails, setEmails] = useState<ContactEmail[] | null>(null);
  const [brevoOk, setBrevoOk] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function load() {
    start(async () => {
      const res = await getClientEmailHistory(clientId);
      if (res.error) {
        setError(res.error);
        return;
      }
      setError(null);
      setEmails(res.emails ?? []);
      setBrevoOk(res.brevoOk ?? false);
    });
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
          <Mail size={12} /> {t("Emails envoyés")}
        </p>
        {emails === null && (
          <button type="button" onClick={load} disabled={pending} className="text-[11px] font-semibold text-(--ep-accent) disabled:opacity-50">
            {pending ? t("Chargement…") : t("Afficher")}
          </button>
        )}
      </div>
      {error && <p className="text-[11px] text-red-400 mt-2">{error}</p>}
      {emails !== null && (
        <div className="mt-2 space-y-1.5">
          {emails.length === 0 && <p className="text-xs text-(--ep-muted)">{t("Aucun email envoyé à cette personne.")}</p>}
          {emails.map((e, i) => (
            <div key={i} className="flex items-center justify-between gap-3 text-xs">
              <span className="text-(--ep-ink)/70 truncate">{e.subject}</span>
              <span className="text-[11px] text-(--ep-muted) whitespace-nowrap">
                {dateFr(e.date)}
                {e.status === "echec" ? ` · ${t("échec")}` : ""}
                {e.clicked ? ` · ${t("cliqué")}` : e.opened ? ` · ${t("ouvert")}` : e.opened === false ? ` · ${t("pas ouvert")}` : ""}
              </span>
            </div>
          ))}
          {!brevoOk && <p className="text-[11px] text-(--ep-muted)">{t("Campagnes groupées indisponibles pour le moment (Brevo).")}</p>}
        </div>
      )}
    </div>
  );
}
