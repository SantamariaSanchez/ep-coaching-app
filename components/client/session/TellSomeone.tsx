"use client";

import { useState } from "react";
import { Copy, Share } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import { ensureReferralCode } from "@/app/dashboard/client/profile/actions";
import { safeAction } from "@/lib/safe-action";

/** Juste après un vrai progrès : le message pour quelqu'un qui hésite est déjà écrit, la personne le change et l'envoie. */
export default function TellSomeone({ name, from, to }: { name: string; from: string; to: string }) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [text, setText] = useState("");

  async function show() {
    if (!text) setText(t("{name} : {from} au début, {to} maintenant. Je note tout dans cette appli, essaie si tu veux.").replace("{name}", name).replace("{from}", from).replace("{to}", to).replace(/ (kg|×|reps)/g, "\u00a0$1").replace(/× /g, "×\u00a0"));
    setOpen(true);
    if (code) return;
    // Sans code, le lien d'inscription marche quand même.
    const res = await safeAction(() => ensureReferralCode());
    if (res.code) setCode(res.code);
  }
  const url = () => `${window.location.origin}/auth/client${code ? `?ref=${code}` : ""}`;
  async function copy() {
    await navigator.clipboard.writeText(`${text.trim()} ${url()}`).then(() => toast(t("Message copié")), () => toast(url()));
  }
  async function share() {
    if (!navigator.share) return copy();
    await navigator.share({ text: text.trim(), url: url() }).then(() => setOpen(false), () => {});
  }

  return (
    <>
      <button type="button" className="ep-tile-link" onClick={() => void show()}>{t("Envoyer à quelqu'un qui hésite")}</button>
      {open && (
        <Sheet label={t("Envoyer à quelqu'un qui hésite")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Ton message est prêt")}</h2>
          <textarea className="ep-input ep-autogrow" style={{ width: "100%", margin: "14px 0 18px" }} rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("Ton message")} />
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="ep-btn-primary" style={{ flex: 1 }} disabled={!text.trim()} onClick={() => void share()}><Share size={18} aria-hidden /> {t("Envoyer")}</button>
            <button type="button" className="ep-round-btn" disabled={!text.trim()} aria-label={t("Copier")} onClick={() => void copy()}><Copy size={19} aria-hidden /></button>
          </div>
        </Sheet>
      )}
    </>
  );
}
