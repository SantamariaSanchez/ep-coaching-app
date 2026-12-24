"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Zap, Check, X, Clock } from "lucide-react";
import { scheduleFlashCall, declineFlashCall, type FlashRequest } from "@/app/dashboard/coach/live/actions";
import { safeAction } from "@/lib/safe-action";

// Retour direct 2026-09-09 ("ajoute des choses auxquelles on n'a pas encore
// pensé", section Live) : le point flash promet une "réponse rapide sur une
// décision clé" (voir lib/live-types.ts), mais rien n'indiquait depuis
// combien de temps une demande attendait — impossible de repérer d'un
// coup d'oeil celle qui traîne. waitLabel/urgency calculés côté client
// (pas juste au chargement de la page) pour rester justes même si l'onglet
// reste ouvert un moment sans rafraîchir.
function waitInfo(createdAt: string, now: number): { label: string; urgency: "ok" | "warn" | "late" } {
  const minutes = Math.floor((now - new Date(createdAt).getTime()) / 60000);
  const label = minutes < 1 ? "à l'instant" : minutes < 60 ? `il y a ${minutes} min` : `il y a ${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
  const urgency = minutes < 15 ? "ok" : minutes < 60 ? "warn" : "late";
  return { label, urgency };
}
const URGENCY_COLOR = { ok: "rgba(var(--ep-ink-rgb),0.35)", warn: "var(--ep-yellow)", late: "var(--ep-accent)" } as const;

export default function FlashRequestsPanel({ requests }: { requests: FlashRequest[] }) {
  const t = useT();
  const router = useRouter();
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  // MASTERCLASS.md Axe E : lazy useState(Date.now()) plutôt que Date.now()
  // direct au rendu (impur), rafraîchi ensuite chaque minute pour que
  // l'attente affichée reste juste sans recharger la page.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (requests.length === 0) return null;

  function handleSchedule(requestId: string) {
    if (!date || !time) {
      setError("Choisis une date et une heure.");
      return;
    }
    setError("");
    startTransition(async () => {
      const startsAt = new Date(`${date}T${time}:00`).toISOString();
      const result = await safeAction(() => scheduleFlashCall(requestId, startsAt));
      if (result.error) setError(result.error);
      else {
        setSchedulingId(null);
        router.refresh();
      }
    });
  }

  function handleDecline(requestId: string) {
    startTransition(async () => {
      await safeAction(() => declineFlashCall(requestId));
      router.refresh();
    });
  }

  return (
    <div className="ep-card" style={{ padding: "16px 18px", marginBottom: 16 }}>
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-3 flex items-center gap-1.5">
        <Zap size={12} style={{ color: "var(--ep-accent)" }} />
        {t("Demandes de point flash (")}{requests.length})
      </p>
      <div className="space-y-2.5">
        {requests.map((r) => {
          const wait = waitInfo(r.created_at, now);
          return (
          <div key={r.id} className="bg-(--ep-shade)/20 border border-(--ep-line)/15 rounded-lg p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-(--ep-strong) font-semibold">{r.client_name ?? t("Client")}</p>
              <span
                title={t("Depuis combien de temps cette demande attend une réponse")}
                style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 11, fontWeight: 600, color: URGENCY_COLOR[wait.urgency], flexShrink: 0 }}
              >
                <Clock size={10} />
                {wait.label}
              </span>
            </div>
            <p className="text-xs text-(--ep-muted) mt-1">{r.reason}</p>

            {schedulingId === r.id ? (
              <div className="mt-2.5 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label={t("Date")} className="ep-input" style={{ fontSize: 12 }} />
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label={t("Heure")} className="ep-input" style={{ fontSize: 12 }} />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleSchedule(r.id)} disabled={isPending} className="text-[11px] font-semibold text-(--ep-accent)">
                    {t("Confirmer")}
                  </button>
                  <button onClick={() => setSchedulingId(null)} className="text-[11px] font-semibold text-(--ep-muted)">
                    {t("Annuler")}
                  </button>
                </div>
                {error && <p className="text-red-400 text-[11px]">{t(error)}</p>}
              </div>
            ) : (
              <div className="flex gap-3 mt-2">
                <button
                  onClick={() => { setSchedulingId(r.id); setError(""); }}
                  className="flex items-center gap-1 text-[11px] font-semibold text-green-400"
                >
                  <Check size={12} />{" "}{t("Programmer")}
                </button>
                <button
                  onClick={() => handleDecline(r.id)}
                  disabled={isPending}
                  className="flex items-center gap-1 text-[11px] font-semibold text-(--ep-muted) hover:text-red-400"
                >
                  <X size={12} />{" "}{t("Refuser")}
                </button>
              </div>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}
