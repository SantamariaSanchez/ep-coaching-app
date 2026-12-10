"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useTransition, useEffect } from "react";
import { Clock3, CheckCircle2 } from "lucide-react";
import { joinWaitlist } from "@/app/dashboard/client/abonnement/actions";
import { safeAction } from "@/lib/safe-action";

// Item 45 : le coach est à capacité — remplace le CTA de réservation par
// une inscription à sa liste d'attente.
export default function WaitlistJoinButton({ alreadyOnWaitlist }: { alreadyOnWaitlist: boolean }) {
  const t = useT();
  const [joined, setJoined] = useState(alreadyOnWaitlist);
  // MASTERCLASS.md Axe E : sans ça, une inscription faite dans un autre
  // onglet restait invisible tant que le composant ne remontait pas.
  useEffect(() => {
    setJoined(alreadyOnWaitlist);
  }, [alreadyOnWaitlist]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await safeAction(() => joinWaitlist(note));
      if (result.error) {
        setError(result.error);
        return;
      }
      setJoined(true);
    });
  }

  if (joined) {
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: 10, justifyContent: "center",
        color: "var(--ep-ok)", fontSize: 13, fontWeight: 700,
      }}>
        <CheckCircle2 size={16} />{" "}{t("Tu es sur la liste d'attente, le coach te contactera.")}
      </div>
    );
  }

  return (
    <div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={t("Un mot sur ta situation (facultatif)")} aria-label={t("Un mot sur ta situation (facultatif)")}
        style={{
          width: "100%", background: "rgba(var(--ep-shade-rgb),0.4)", border: "1px solid rgba(var(--ep-accent-rgb),0.2)",
          borderRadius: "var(--radius-lg)", color: "var(--ep-ink)", padding: "12px 16px", fontSize: 13,
          marginBottom: 12, outline: "none",
        }}
      />
      <button
        type="button"
        onClick={submit}
        disabled={isPending}
        style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          background: "var(--ep-accent)", color: "var(--ep-on-accent)", padding: "14px 28px", borderRadius: "var(--radius-lg)",
          fontWeight: 800, fontSize: 14, letterSpacing: "0.02em", border: "none", cursor: "pointer",
          opacity: isPending ? 0.6 : 1,
        }}
      >
        <Clock3 size={16} />
        {isPending ? "..." : t("Rejoindre la liste d'attente")}
      </button>
      {error && <p style={{ color: "#fb7185", fontSize: 12, marginTop: 8 }}>{t(error)}</p>}
    </div>
  );
}
