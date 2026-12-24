"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { requestFlashCall } from "@/app/dashboard/client/live/actions";
import { safeAction } from "@/lib/safe-action";

export default function FlashRequest() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await safeAction(() => requestFlashCall(text));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    toast(t("Envoyé, tu reçois l'heure de l'appel"));
    router.push("/dashboard/client/live");
  }
  return (
    <form onSubmit={(e) => void send(e)} className="ep-form" style={{ gap: 14 }}>
      <textarea className="ep-input" rows={4} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={t("C'est quoi ta question ?")} aria-label={t("C'est quoi ta question ?")} />
      <button type="submit" className="ep-btn-primary" disabled={busy || text.trim().length < 5}>{t("Envoyer")}</button>
    </form>
  );
}
