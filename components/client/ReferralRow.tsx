"use client";

import { useState } from "react";
import { ChevronRight, Copy, Share } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { ensureReferralCode } from "@/app/dashboard/client/profile/actions";
import { safeAction } from "@/lib/safe-action";

/** Inviter quelqu'un : une ligne, le lien se crée tout seul en ouvrant la fiche. */
export default function ReferralRow({ code: initial, friends, months, points }: {
  code: string | null;
  friends: number;
  months: number;
  points: number;
}) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(initial);

  async function show() {
    setOpen(true);
    if (code) return;
    const res = await safeAction(() => ensureReferralCode());
    if (res.error || !res.code) { toast(t(res.error ?? "Le lien n'a pas pu être créé."), { error: true }); setOpen(false); return; }
    setCode(res.code);
  }
  const url = () => `${window.location.origin}/auth/client?ref=${code}`;
  async function copy() {
    await navigator.clipboard.writeText(url()).then(() => toast(t("Lien copié")), () => toast(url()));
  }
  async function share() {
    if (!navigator.share) return copy();
    await navigator.share({ text: t("Je m'entraîne avec cette appli, viens avec moi."), url: url() }).catch(() => {});
  }

  return (
    <>
      <button type="button" className="ep-group-row" onClick={() => void show()}>
        <Pic name="cadeau" size={44} />
        <span className="ep-group-text"><strong>{t("Inviter quelqu'un")}</strong><small>{t("Un mois offert si la personne prend le coaching")}</small></span>
        {friends > 0 && <span className="ep-group-side">{friends}</span>}
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && (
        <Sheet label={t("Inviter quelqu'un")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Inviter quelqu'un")}</h2>
          <ul className="ep-group" data-inset style={{ margin: "14px 0 18px" }}>
            <li className="ep-group-row"><span className="ep-group-text"><strong>{t("À l'inscription")}</strong></span><span className="ep-group-side">+{points} {t("points")}</span></li>
            <li className="ep-group-row"><span className="ep-group-text"><strong>{t("Au premier mois de coaching")}</strong></span><span className="ep-group-side">{t("Un mois offert")}</span></li>
            {months > 0 && <li className="ep-group-row"><span className="ep-group-text"><strong>{t("Déjà gagnés")}</strong></span><span className="ep-group-side">{months} {t("mois")}</span></li>}
          </ul>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="ep-btn-primary" style={{ flex: 1 }} disabled={!code} onClick={() => void share()}><Share size={18} aria-hidden /> {t("Envoyer le lien")}</button>
            <button type="button" className="ep-round-btn" disabled={!code} aria-label={t("Copier le lien")} onClick={() => void copy()}><Copy size={19} aria-hidden /></button>
          </div>
        </Sheet>
      )}
    </>
  );
}
