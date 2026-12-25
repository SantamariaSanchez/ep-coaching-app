"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import type { PicName } from "@/lib/pics";
import { safeAction } from "@/lib/safe-action";
import { linkPhone, revokeStepsSyncToken } from "@/app/dashboard/client/steps/actions";
import { saveGym, savedGym, whereAmI } from "@/lib/gym";

interface Source { linked: boolean; last: string | null }

const APK = "/ep-coaching.apk";
const INVITE = "/s/ami/auth/client";
const none = () => () => {};

/** Ouvre l'appli Android ; pas installée, Chrome télécharge l'appli. */
const inApp = (host: string) =>
  `intent://${host}#Intent;scheme=epcoaching;package=com.epcoaching.app;S.browser_fallback_url=${encodeURIComponent(window.location.origin + APK)};end`;

function ago(iso: string | null, t: (s: string) => string): string | null {
  if (!iso) return null;
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 2) return t("À l'instant");
  if (min < 60) return `${min} min`;
  if (min < 48 * 60) return `${Math.round(min / 60)} h`;
  return `${Math.round(min / 1440)} ${t("jours")}`;
}

function Row({ pic, title, sub, on, onClick, href, action }: { pic: PicName; title: string; sub: string; on?: boolean; onClick?: () => void; href?: string; action?: string }) {
  const inner = (
    <>
      <Pic name={pic} size={52} />
      <span className="ep-group-text"><strong>{title}</strong><small>{sub}</small></span>
      {on ? <span className="ep-link-dot" aria-hidden /> : action ? <span className="ep-pill-btn">{action}</span> : null}
      {on || !action ? <ChevronRight size={18} className="ep-tile-chev" aria-hidden /> : null}
    </>
  );
  return href ? <Link href={href} className="ep-group-row">{inner}</Link> : <button type="button" onClick={onClick} className="ep-group-row">{inner}</button>;
}

export default function ConnectedApps({ phone, oura, base }: { phone: Source; oura: Source | null; base: string }) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const android = useSyncExternalStore(none, () => /android/i.test(navigator.userAgent), () => false);
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [gym, setGym] = useState(false);

  // L'appli Android ouvre cette page avec sa clé dans le fragment : on la
  // retire aussitôt de l'adresse, et rien n'est relié sans un toucher.
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      setGym(!!savedGym());
      if (!/^eps_[0-9a-f]{64}$/.test(h)) return;
      setKey(h);
      history.replaceState(null, "", window.location.pathname);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  async function link() {
    if (!key) return;
    setBusy(true);
    const res = await safeAction(() => linkPhone(key));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    setKey(null);
    navigator.vibrate?.(8);
    toast(t("Téléphone relié"));
    router.refresh();
  }

  async function phoneTap() {
    if (!phone.linked) { window.location.href = inApp("sante"); return; }
    if (!(await confirm(t("Délier ce téléphone ?"), { confirmLabel: t("Délier") }))) return;
    const res = await safeAction(() => revokeStepsSyncToken());
    if (res.error) toast(t(res.error), { error: true });
    router.refresh();
  }

  async function gymTap() {
    if (gym) {
      const before = savedGym();
      saveGym(null); setGym(false);
      toast(t("Salle retirée"), { actionLabel: t("Annuler"), onAction: () => { saveGym(before); setGym(true); } });
      return;
    }
    try {
      saveGym(await whereAmI());
      setGym(true);
      toast(t("Salle enregistrée"));
    } catch {
      toast(t("Position introuvable. Autorise la localisation dans les réglages du téléphone."), { error: true });
    }
  }

  async function invite() {
    if (android) { window.location.href = inApp("inviter"); return; }
    const url = window.location.origin + INVITE;
    try {
      if (navigator.share) await navigator.share({ url });
      else { await navigator.clipboard.writeText(url); toast(t("Lien copié")); }
    } catch { /* partage annulé */ }
  }

  return (
    <>
      <div className="ep-group" data-pics>
        {android ? (
          <Row pic="telephone" title={t("Téléphone et montre")} sub={phone.linked ? ago(phone.last, t) ?? t("Première synchro en cours") : t("Pas, sommeil, cœur, poids")} on={phone.linked} action={t("Relier")} onClick={phoneTap} />
        ) : (
          <Row pic="telephone" title={t("Téléphone et montre")} sub={phone.linked ? ago(phone.last, t) ?? t("Première synchro en cours") : t("Pas")} on={phone.linked} action={t("Relier")} href={`${base}/steps/synchro`} />
        )}
        {oura && <Row pic="lune" title="Oura" sub={oura.linked ? ago(oura.last, t) ?? t("Première synchro en cours") : t("Sommeil, cœur")} on={oura.linked} action={t("Relier")} href={`${base}/tracking`} />}
        <Row pic="haltere" title={t("Ma salle")} sub={gym ? t("Ta séance t'attend sur place") : t("À toucher une fois sur place")} on={gym} action={t("J'y suis")} onClick={gymTap} />
        <Row pic="personnes" title={t("Inviter quelqu'un")} sub={t("Contacts")} onClick={invite} />
      </div>
      {key && (
        <Sheet label={t("Relier ce téléphone")} onClose={() => setKey(null)} footer={<button type="button" disabled={busy} onClick={link} className="ep-btn-primary w-full">{busy ? t("Un instant…") : t("Relier")}</button>}>
          <div className="ep-empty">
            <Pic name="telephone" size={104} />
            <h2>{t("Relier ce téléphone")}</h2>
            <p>{t("Pas, sommeil, cœur et poids se remplissent tout seuls.")}</p>
          </div>
        </Sheet>
      )}
    </>
  );
}
