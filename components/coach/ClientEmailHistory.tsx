"use client";

import { useState } from "react";
import { ChevronRight, Mail } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import { getClientEmailHistory } from "@/app/dashboard/coach/clients/[id]/emails/actions";
import type { ContactEmail } from "@/lib/contact-email-history";

const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

export default function ClientEmailHistory({ clientId }: { clientId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [emails, setEmails] = useState<ContactEmail[] | null>(null);
  const [brevoOk, setBrevoOk] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function show() {
    setOpen(true);
    if (emails) return;
    setError(null);
    getClientEmailHistory(clientId).then((res) => {
      if (res.error) { setError(res.error); return; }
      setEmails(res.emails ?? []);
      setBrevoOk(res.brevoOk ?? false);
    }).catch(() => setError("Impossible de lire les emails. Réessaie."));
  }

  return (
    <>
      <button type="button" className="ep-group-row" onClick={show}>
        <Mail size={21} strokeWidth={1.8} aria-hidden />
        <span className="ep-group-text"><strong>{t("Emails envoyés")}</strong></span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && (
        <Sheet label={t("Emails envoyés")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52, marginBottom: 16 }}>{t("Emails envoyés")}</h2>
          {error ? <p className="ep-form-hint" role="alert">{t(error)}</p>
            : !emails ? <p className="ep-form-hint">{t("Chargement…")}</p>
            : emails.length === 0 ? <p className="ep-form-hint">{t("Aucun email envoyé.")}</p>
            : (
              <ul className="ep-group" data-inset data-plain>
                {emails.map((e, i) => (
                  <li key={i} className="ep-group-row">
                    <span className="ep-group-text">
                      <strong>{e.subject}</strong>
                      <small>{t(e.status === "echec" ? "Pas arrivé" : e.clicked ? "Cliqué" : e.opened ? "Ouvert" : e.opened === false ? "Pas ouvert" : "Envoyé")}</small>
                    </span>
                    <span className="ep-group-side">{day(e.date)}</span>
                  </li>
                ))}
              </ul>
            )}
          {!brevoOk && <p className="ep-form-hint" style={{ marginTop: 14 }}>{t("Les newsletters ne s'affichent pas pour le moment.")}</p>}
        </Sheet>
      )}
    </>
  );
}
