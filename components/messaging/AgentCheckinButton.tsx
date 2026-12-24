"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useTransition } from "react";
import { Bot, Check } from "lucide-react";
import { triggerAgentCheckin } from "@/app/dashboard/coach/messages/[clientId]/actions";
import { safeAction } from "@/lib/safe-action";

// Bouton "Relance agent IA" (demande directe 2026-08-19 : "les agents IA
// doivent... s'occuper des clients"). Déclenche lib/coach-agent-checkin.ts :
// un agent interne (Camila, onboarding/success par défaut) regarde
// l'activité réelle du client et envoie un message de relance personnalisé
// via le compte du coach — visible immédiatement dans la conversation en
// dessous (realtime déjà en place sur ConversationView).
export default function AgentCheckinButton({ clientId }: { clientId: string }) {
  const t = useT();
  const [isPending, startTransition] = useTransition();
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");

  function handleClick() {
    setState("idle");
    startTransition(async () => {
      const result = await safeAction(() => triggerAgentCheckin(clientId));
      setState(result.error ? "error" : "sent");
      if (!result.error) setTimeout(() => setState("idle"), 4000);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      title={t("Un agent IA regarde l'activité réelle de ce client et envoie une relance personnalisée")}
      className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1.5 rounded-lg border transition-colors flex-shrink-0 ml-auto disabled:opacity-50"
      style={
        state === "sent"
          ? { background: "rgba(var(--ep-ok-rgb),0.12)", borderColor: "rgba(var(--ep-ok-rgb),0.35)", color: "var(--ep-ok)" }
          : { background: "rgba(var(--ep-info-rgb),0.1)", borderColor: "rgba(var(--ep-info-rgb),0.3)", color: "var(--ep-info)" }
      }
    >
      {state === "sent" ? <Check size={12} /> : <Bot size={12} />}
      {isPending ? "…" : state === "sent" ? t("Relance envoyée") : state === "error" ? t("Réessayer") : t("Relance agent IA")}
    </button>
  );
}
