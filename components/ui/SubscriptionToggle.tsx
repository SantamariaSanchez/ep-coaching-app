"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState, useTransition } from "react";
import { Crown, CheckCircle2, ChevronDown, ChevronUp, History } from "lucide-react";
import { setClientSubscriptionStatus, getSubscriptionHistory, startCoachingTrial } from "@/app/dashboard/coach/clients/actions";
import { SUBSCRIPTION_PLANS } from "@/lib/subscription-plans";
import { safeAction } from "@/lib/safe-action";

interface HistoryEntry {
  id: string;
  status: string;
  plan: string | null;
  next_billing_date: string | null;
  note: string | null;
  created_at: string;
}

function planLabel(planId: string | null): string {
  if (!planId) return "Plan non renseigné";
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId)?.label ?? planId;
}

export default function SubscriptionToggle({
  clientId,
  currentStatus,
  currentPlan,
  currentNextBillingDate,
}: {
  clientId: string;
  currentStatus: "free" | "active" | "canceled";
  currentPlan?: string | null;
  currentNextBillingDate?: string | null;
}) {
  const t = useT();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [plan, setPlan] = useState(currentPlan ?? "");
  const [nextBillingDate, setNextBillingDate] = useState(currentNextBillingDate ?? "");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);

  // État local plutôt que router.refresh() après chaque bascule : la fiche
  // client charge ~20 sources de données en parallèle sur la page parente,
  // un refresh() les relance toutes juste pour ce simple toggle — visible
  // et lent. Le serveur reste la source de vérité (revalidatePath rafraîchit
  // les autres écrans qui dépendent de ce statut), mais cet écran-ci n'a
  // pas besoin d'attendre un aller-retour complet pour se mettre à jour.
  const [status, setStatus] = useState(currentStatus);
  const [displayPlan, setDisplayPlan] = useState(currentPlan ?? null);
  const [displayBillingDate, setDisplayBillingDate] = useState(currentNextBillingDate ?? null);
  // MASTERCLASS.md Axe E : le commentaire ci-dessus explique pourquoi ce
  // composant n'attend pas de refresh après SA PROPRE bascule (évite de
  // relancer les ~20 sources de la page parente) — mais si un refresh a
  // quand même lieu pour une autre raison (une autre section de la page),
  // ces 3 valeurs doivent rester justes plutôt que rester figées sur le
  // premier rendu.
  useEffect(() => {
    setStatus(currentStatus);
    setDisplayPlan(currentPlan ?? null);
    setDisplayBillingDate(currentNextBillingDate ?? null);
  }, [currentStatus, currentPlan, currentNextBillingDate]);
  // Item 43 : essai coaching limité dans le temps, en plus de l'activation
  // classique ci-dessous.
  const [trialPending, setTrialPending] = useState(false);
  const [trialStarted, setTrialStarted] = useState(false);

  const isActive = status === "active";

  function startTrial(days: number) {
    setError(null);
    setTrialPending(true);
    startTransition(async () => {
      const result = await safeAction(() => startCoachingTrial(clientId, days));
      setTrialPending(false);
      if (result.error) {
        setError(result.error);
        return;
      }
      setStatus("active");
      setTrialStarted(true);
      setHistory(null);
    });
  }

  useEffect(() => {
    if (expanded && history === null) {
      getSubscriptionHistory(clientId).then(setHistory);
    }
  }, [expanded, history, clientId]);

  function toggle() {
    setError(null);
    const nextStatus = isActive ? "free" : "active";
    startTransition(async () => {
      const result = await safeAction(() => setClientSubscriptionStatus(clientId, nextStatus, {
        plan: plan || null,
        nextBillingDate: nextBillingDate || null,
        note: note || null,
      }));
      if (result.error) {
        setError(result.error);
        return;
      }
      setStatus(nextStatus);
      setDisplayPlan(plan || null);
      setDisplayBillingDate(nextBillingDate || null);
      setNote("");
      setHistory(null);
    });
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl px-4 py-3.5">
      <div className="flex items-center gap-3">
        {isActive ? (
          <CheckCircle2 size={18} className="text-green-400 flex-shrink-0" />
        ) : (
          <Crown size={18} className="text-(--ep-accent) flex-shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-(--ep-strong)">
            {isActive ? t("Client coaché (payant)") : t("Membre gratuit")}
          </p>
          <p className="text-[11px] text-(--ep-muted)">
            {isActive
              ? `${planLabel(displayPlan)}${displayBillingDate ? ` · échéance le ${new Date(displayBillingDate).toLocaleDateString("fr-FR")}` : ""}`
              : t("Autonome, accès aux outils gratuits uniquement.")}
          </p>
          {error && <p className="text-[11px] text-red-400 mt-1">{t(error)}</p>}
        </div>
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex-shrink-0 text-(--ep-muted) hover:text-(--ep-ink)/60"
          aria-label={t("Détails")}
          aria-expanded={expanded}
        >
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {expanded && (
        <div className="mt-3.5 pt-3.5 border-t border-(--ep-line)/15 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1">
                {t("Plan")}
              </label>
              <Select aria-label={t("Plan")}
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                className="w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 rounded-lg px-2.5 py-2 text-xs text-(--ep-strong) focus:outline-none focus:border-(--ep-accent)/50"
              >
                <option value="">{t("Non renseigné")}</option>
                {SUBSCRIPTION_PLANS.filter((p) => !p.retired || p.id === plan).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.priceLabel})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1">
                {t("Prochaine échéance")}
              </label>
              <input aria-label={t("Prochaine échéance")}
                type="date"
                value={nextBillingDate}
                onChange={(e) => setNextBillingDate(e.target.value)}
                className="w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 rounded-lg px-2.5 py-2 text-xs text-(--ep-strong) focus:outline-none focus:border-(--ep-accent)/50"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1">
              {t("Note (visible dans l'historique)")}
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("Ex: paiement reçu par virement le...")} aria-label={t("Ex: paiement reçu par virement le...")}
              className="w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 rounded-lg px-2.5 py-2 text-xs text-(--ep-strong) placeholder-(--ep-ink)/20 focus:outline-none focus:border-(--ep-accent)/50"
            />
          </div>

          <button
            onClick={toggle}
            disabled={isPending}
            className={`w-full text-[11px] font-semibold uppercase tracking-widest px-3.5 py-2.5 rounded-lg transition-colors disabled:opacity-50 ${
              isActive
                ? "border border-(--ep-line)/40 text-(--ep-ink)/60 hover:text-(--ep-strong)"
                : "bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent)"
            }`}
          >
            {isPending ? "..." : isActive ? t("Repasser gratuit") : t("Activer le coaching")}
          </button>

          {/* Item 43 : alternative à l'activation définitive ci-dessus —
              accès complet, mais qui repasse en gratuit tout seul à
              l'échéance (cron expire-trials). */}
          {!isActive && !trialStarted && (
            <div className="flex gap-2">
              {[7, 14].map((days) => (
                <button
                  key={days}
                  onClick={() => startTrial(days)}
                  disabled={trialPending || isPending}
                  className="flex-1 border border-(--ep-line)/40 text-(--ep-ink)/60 hover:text-(--ep-strong) text-[11px] font-semibold uppercase tracking-widest px-3 py-2 rounded-lg transition-colors disabled:opacity-50"
                >
                  {trialPending ? "..." : `Essai ${days}j`}
                </button>
              ))}
            </div>
          )}
          {trialStarted && (
            <p className="text-[11px] text-green-400 font-semibold text-center">{t("✓ Essai gratuit démarré")}</p>
          )}

          {history && history.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) flex items-center gap-1 mb-2">
                <History size={10} />
                {t("Historique")}
              </p>
              <div className="space-y-1.5">
                {history.map((h) => (
                  <div key={h.id} className="text-[11px] text-(--ep-muted) flex items-start gap-2">
                    <span className="text-(--ep-muted) flex-shrink-0">
                      {new Date(h.created_at).toLocaleDateString("fr-FR")}
                    </span>
                    <span>
                      {h.status === "active" ? t("Activé") : h.status === "canceled" ? t("Résilié") : t("Repassé gratuit")}
                      {h.plan ? ` · ${planLabel(h.plan)}` : ""}
                      {h.note ? ` · ${h.note}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
