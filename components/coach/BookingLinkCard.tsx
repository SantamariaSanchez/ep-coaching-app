"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, PhoneCall as LinkIcon } from "lucide-react";
import { updateBookingUrl } from "@/app/dashboard/coach/profile/actions";
import { safeAction } from "@/lib/safe-action";

export default function BookingLinkCard({ initialLink }: { initialLink: string | null }) {
  const t = useT();
  const router = useRouter();
  const [url, setUrl] = useState(initialLink ?? "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    setError("");
    setSaved(false);
    startTransition(async () => {
      const result = await safeAction(() => updateBookingUrl(url));
      if (result.error) {
        setError(result.error);
      } else {
        setSaved(true);
        router.refresh();
        setTimeout(() => setSaved(false), 2500);
      }
    });
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-5 mb-4">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-2 flex items-center gap-1.5">
        <LinkIcon size={12} style={{ color: "var(--ep-accent)" }} />
        {t("Mon lien pour réserver un appel")}
      </p>
      <p className="text-sm text-(--ep-muted) mb-4 leading-relaxed">
        {t("Le lien que tes clientes voient pour réserver un appel avec toi (Calendly, formulaire…). Vide : le formulaire EP Coaching.")}
      </p>
      <div className="flex gap-2">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://calendly.com/..." aria-label={t("Mon lien pour réserver un appel")}
          className="ep-input"
          style={{ flex: 1 }}
        />
        <button onClick={handleSave} disabled={isPending} className="ep-btn-primary" style={{ fontSize: 11 }}>
          {saved ? <Check size={14} /> : isPending ? "..." : t("Enregistrer")}
        </button>
      </div>
      {error && <p className="text-red-400 text-xs font-semibold mt-3">{t(error)}</p>}
    </div>
  );
}
