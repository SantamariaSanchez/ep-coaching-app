"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Gift } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import type { ClientLine } from "@/lib/client-line";

// Une ligne par client : le nom, une seule information (lib/client-line.ts),
// et la relance quand la fiche n'est pas finie. Tout le reste est dans la fiche.
export function ClientCard({
  name,
  href,
  line,
  ouraEligible = false,
  onRelaunch,
}: {
  name: string;
  href: string;
  line: ClientLine;
  /** Rang Légende atteint : Oura Ring à offrir. */
  ouraEligible?: boolean;
  /** Relance de la fiche en un tap ; absent = pas de bouton. */
  onRelaunch?: () => Promise<{ error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const initials = name.split(" ").filter(Boolean).map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  async function relaunch() {
    if (!onRelaunch || state !== "idle") return;
    setState("sending");
    const res = await onRelaunch().catch(() => ({ error: "Relance impossible, réessaie." }));
    if (res?.error) toast(res.error);
    setState(res?.error ? "idle" : "sent");
  }

  return (
    <li className="ep-client-row">
      <Link href={href} className="ep-group-row">
        <span className="ep-avatar" aria-hidden>{initials}</span>
        <span className="ep-group-text">
          <strong>{name}</strong>
          <small data-urgent={line.urgent || undefined}>{t(line.text)}</small>
        </span>
        {ouraEligible && <Gift size={18} className="ep-group-side" aria-label={t("Rang Légende atteint : Oura Ring à offrir")} />}
        {!onRelaunch && <ChevronRight size={18} className="ep-tile-chev" aria-hidden />}
      </Link>
      {onRelaunch && (
        <button type="button" onClick={relaunch} disabled={state !== "idle"} className="ep-pill-btn" aria-label={`${t("Envoyer une relance pour terminer la fiche")}, ${name}`}>
          {state === "sent" ? <><Check size={15} aria-hidden /> {t("Envoyée")}</> : t("Relancer")}
        </button>
      )}
    </li>
  );
}
